import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import worker from '../cloudflare/worker.mjs';
import { archivePhotos } from '../tools/photo-archive.mjs';

const rooms = new Map(), objects = new Map();
const DB = { prepare(sql) { return { bind(...v) { return {
  async first() { const row = rooms.get(v[0]); return row ? { ...row } : null; },
  async run() {
    if (sql.startsWith('INSERT')) {
      if (rooms.has(v[0])) return { meta: { changes: 0 } };
      rooms.set(v[0], { version: v[1], snapshot: v[2], photo_pack: v[3] });
    } else {
      const row = rooms.get(v[3]);
      if (!row || row.version !== v[4]) return { meta: { changes: 0 } };
      rooms.set(v[3], { version: v[0], snapshot: v[1], photo_pack: v[2] });
    }
    return { meta: { changes: 1 } };
  }
}; } }; } };
const PHOTOS = {
  async put(key, payload, options) { objects.set(key, { payload, options }); },
  async get(key) {
    if (!objects.has(key)) return null;
    const { payload, options } = objects.get(key);
    return { body: payload, httpMetadata: options && options.httpMetadata, json: async () => JSON.parse(payload) };
  }
};
const env = { DB, PHOTOS, MIGRATION_KEY: 'secret' };
const API = 'https://example.test';
const rawCode = '우리방123', code = encodeURIComponent(rawCode);
const roomHash = createHash('sha256').update(rawCode).digest('hex');
const photoBytes = new TextEncoder().encode('photo');
const photoId = createHash('sha256').update(photoBytes).digest('hex');
const photo = 'data:image/jpeg;base64,' + btoa('photo');
const photoUrl = `${API}/photo/${photoId}`;
const data = { memories: [{ id: 'm', photo, photos: [photo] }], commits: {} };
async function call(path, method = 'GET', body, extra = {}) {
  const raw = body instanceof Uint8Array;
  return worker.fetch(new Request(API + path, { method, headers: { 'X-Room-Code': code, ...extra }, ...(body ? { body: raw ? body : JSON.stringify(body) } : {}) }), env);
}

// Import and save store each inline photo once and keep only its URL in D1.
assert.equal((await call('/import', 'POST', { data })).status, 401);
let res = await call('/import', 'POST', { data }, { 'X-Migration-Key': 'secret' });
assert.equal(res.status, 200);
let version = (await res.json()).version;
assert.equal((await call('/import', 'POST', { data }, { 'X-Migration-Key': 'secret' })).status, 409);
assert.equal(rooms.get(roomHash).photo_pack, '');
assert(!rooms.get(roomHash).snapshot.includes('base64'), 'room snapshot must not contain inline photos');
res = await call('/room');
assert.deepEqual((await res.json()).data, { memories: [{ id: 'm', photo: photoUrl, photos: [photoUrl] }], commits: {} });
res = await call('/room?version=' + version);
assert.equal((await res.json()).unchanged, true);
assert.equal((await call('/room', 'PUT', { data, version: 'stale' })).status, 409);

// New clients send URLs only.
const edited = { memories: [{ id: 'm', photo: photoUrl, photos: [photoUrl] }], commits: {}, note: 'saved' };
res = await call('/room', 'PUT', { data: edited, version });
assert.equal(res.status, 200);
version = (await res.json()).version;
assert.deepEqual((await (await call('/room')).json()).data, edited);
assert.deepEqual([...objects.keys()], ['photos/' + photoId]);

// Photos are uploaded individually and served publicly by content hash.
const second = new TextEncoder().encode('second photo');
res = await call('/photo', 'PUT', second, { 'Content-Type': 'image/png' });
assert.equal(res.status, 200);
const secondUrl = (await res.json()).url;
assert.equal(secondUrl, `${API}/photo/${createHash('sha256').update(second).digest('hex')}`);
res = await worker.fetch(new Request(secondUrl, { headers: { Origin: 'https://anywhere.example' } }), env);
assert.equal(res.status, 200);
assert.equal(res.headers.get('Content-Type'), 'image/png');
assert.match(res.headers.get('Cache-Control'), /immutable/);
assert.deepEqual(new Uint8Array(await res.arrayBuffer()), second);
assert.equal((await worker.fetch(new Request(`${API}/photo/${'0'.repeat(64)}`), env)).status, 404);
assert.equal((await call('/photo', 'PUT', second, { 'Content-Type': 'text/html' })).status, 400);
assert.equal((await worker.fetch(new Request(API + '/photo', { method: 'PUT', headers: { 'X-Room-Code': encodeURIComponent('없는방코드'), 'Content-Type': 'image/png' }, body: second }), env)).status, 404);

// Rows written in the old single-pack format remain readable, and the next save converts them.
const legacyCode = 'legacy-room', legacyHash = createHash('sha256').update(legacyCode).digest('hex');
const packed = {};
const archive = await archivePhotos(data, async (id, bytes) => { packed[id] = btoa(String.fromCharCode(...bytes)); });
objects.set(`${legacyHash}/pack.json`, { payload: JSON.stringify(packed) });
rooms.set(legacyHash, { version: 'legacy-v1', snapshot: JSON.stringify(archive), photo_pack: `${legacyHash}/pack.json` });
const legacy = (path, method, body) => worker.fetch(new Request(API + path, { method, headers: { 'X-Room-Code': legacyCode }, ...(body ? { body: JSON.stringify(body) } : {}) }), env);
res = await legacy('/room', 'GET');
assert.deepEqual((await res.json()).data, data);
res = await legacy('/room', 'PUT', { data: edited, version: 'legacy-v1' });
assert.equal(res.status, 200);
assert.equal(rooms.get(legacyHash).photo_pack, '');
assert.deepEqual((await (await legacy('/room', 'GET')).json()).data, edited);
assert(objects.has(`${legacyHash}/pack.json`), 'old photo pack is kept as a backup');

assert.equal((await call('/room', 'GET', null, { Origin: 'https://attacker.example' })).status, 403);
console.log('PASS: private import, per-photo storage, public photo URLs, legacy pack reads, version checks, conflict and origin handling');
