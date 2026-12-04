import { externalizePhotos, restorePhotos } from '../tools/photo-archive.mjs';

const allowed = new Set(['https://easthyeok.github.io', 'http://localhost:8000', 'http://127.0.0.1:8000']);
const encoder = new TextEncoder();
// Photos are stored once each, keyed by their SHA-256, and referenced by URL from the room snapshot.
const PHOTO_PREFIX = 'photos/';
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const imageType = /^image\/[a-z0-9.+-]+$/;
async function hash(value) {
  const digest = await crypto.subtle.digest('SHA-256', typeof value === 'string' ? encoder.encode(value) : value);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}
function response(body, status, origin) {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin' };
  if (allowed.has(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return new Response(JSON.stringify(body), { status, headers });
}
async function storePhoto(bucket, bytes, mime, apiOrigin) {
  const id = await hash(bytes);
  await bucket.put(PHOTO_PREFIX + id, bytes, { httpMetadata: { contentType: mime } });
  return `${apiOrigin}/photo/${id}`;
}
// Older clients still send inline base64 images; store them individually as well.
async function snapshotOf(data, bucket, apiOrigin) {
  const externalized = await externalizePhotos(data, (bytes, mime) => storePhoto(bucket, bytes, mime, apiOrigin));
  const snapshot = JSON.stringify(externalized);
  if (encoder.encode(snapshot).length > 1800000) throw Error('Room metadata exceeds D1 safe limit');
  return snapshot;
}
// Rows written before per-photo storage keep every photo in one pack object.
async function legacyUnpack(row, bucket) {
  const obj = await bucket.get(row.photo_pack);
  if (!obj) throw Error('Photo pack missing');
  const photos = await obj.json();
  return restorePhotos(JSON.parse(row.snapshot), async id => {
    if (typeof photos[id] !== 'string') throw Error('Photo missing');
    return Uint8Array.from(atob(photos[id]), c => c.charCodeAt(0));
  });
}
async function servePhoto(id, env, method) {
  const obj = await env.PHOTOS.get(PHOTO_PREFIX + id);
  if (!obj) return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  const headers = {
    'Content-Type': (obj.httpMetadata && obj.httpMetadata.contentType) || 'application/octet-stream',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Access-Control-Allow-Origin': '*',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  };
  return new Response(method === 'HEAD' ? null : obj.body, { status: 200, headers });
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const photoRoute = /^\/photo\/([a-f0-9]{64})$/.exec(url.pathname);
    if (photoRoute && (request.method === 'GET' || request.method === 'HEAD')) {
      try { return await servePhoto(photoRoute[1], env, request.method); }
      catch (e) { console.error('Photo read failed', e.message); return new Response('Storage operation failed', { status: 500 }); }
    }
    const origin = request.headers.get('Origin') || '';
    if (origin && !allowed.has(origin)) return response({ error: 'Origin denied' }, 403, origin);
    if (request.method === 'OPTIONS') {
      if (!allowed.has(origin)) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, PUT, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, X-Room-Code, X-Migration-Key', 'Access-Control-Max-Age': '600', Vary: 'Origin' } });
    }
    try {
      const code = decodeURIComponent(request.headers.get('X-Room-Code') || '');
      if (code.length < 4 || code.length > 100) return response({ error: 'Invalid room code' }, 400, origin);
      const roomHash = await hash(code);
      const path = url.pathname;
      if (path === '/photo' && request.method === 'PUT') {
        const room = await env.DB.prepare('SELECT version FROM rooms WHERE room_hash = ?').bind(roomHash).first();
        if (!room) return response({ error: 'Room not found' }, 404, origin);
        const mime = (request.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
        if (!imageType.test(mime)) return response({ error: 'Invalid photo type' }, 400, origin);
        const bytes = new Uint8Array(await request.arrayBuffer());
        if (!bytes.length || bytes.length > MAX_PHOTO_BYTES) return response({ error: 'Invalid photo size' }, 413, origin);
        return response({ url: await storePhoto(env.PHOTOS, bytes, mime, url.origin) }, 200, origin);
      }
      if (path === '/room' && request.method === 'GET') {
        const row = await env.DB.prepare('SELECT version, snapshot, photo_pack FROM rooms WHERE room_hash = ?').bind(roomHash).first();
        if (!row) return response({ error: 'Room not found' }, 404, origin);
        if (url.searchParams.get('version') === row.version) return response({ version: row.version, unchanged: true }, 200, origin);
        const data = row.photo_pack ? await legacyUnpack(row, env.PHOTOS) : JSON.parse(row.snapshot);
        return response({ version: row.version, data }, 200, origin);
      }
      if ((path === '/room' && request.method === 'PUT') || (path === '/import' && request.method === 'POST')) {
        const importing = path === '/import';
        if (importing && (!env.MIGRATION_KEY || request.headers.get('X-Migration-Key') !== env.MIGRATION_KEY)) return response({ error: 'Unauthorized' }, 401, origin);
        const body = await request.json();
        if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data) || (!importing && typeof body.version !== 'string')) return response({ error: 'Invalid snapshot' }, 400, origin);
        const previous = await env.DB.prepare('SELECT version FROM rooms WHERE room_hash = ?').bind(roomHash).first();
        if (importing && previous) return response({ error: 'Room already exists' }, 409, origin);
        if (!importing && (!previous || previous.version !== body.version)) return response({ conflict: true }, 409, origin);
        const snapshot = await snapshotOf(body.data, env.PHOTOS, url.origin);
        const version = crypto.randomUUID();
        // photo_pack is NOT NULL in the schema; an empty value marks the per-photo format.
        const result = importing
          ? await env.DB.prepare('INSERT OR IGNORE INTO rooms (room_hash,version,snapshot,photo_pack) VALUES (?,?,?,?)').bind(roomHash, version, snapshot, '').run()
          : await env.DB.prepare('UPDATE rooms SET version=?,snapshot=?,photo_pack=? WHERE room_hash=? AND version=?').bind(version, snapshot, '', roomHash, body.version).run();
        if (!result.meta.changes) return response({ conflict: true }, 409, origin);
        return response({ version }, 200, origin);
      }
      return response({ error: 'Not found' }, 404, origin);
    } catch (e) {
      console.error('Room request failed', e.message);
      return response({ error: 'Storage operation failed' }, 500, origin);
    }
  }
};
