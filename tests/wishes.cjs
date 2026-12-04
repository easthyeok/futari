const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert/strict');
const React={createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(v=>v!==null&&v!==undefined&&v!==false)}),useState:init=>[typeof init==='function'?init():init,()=>{}],useRef:v=>({current:v}),useEffect:()=>{}};
const context={window:{React},setTimeout,clearTimeout,console,document:{activeElement:null}};
for(const name of ['data','activity','calendar','home'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../'+name+'.js'),'utf8'),context);
const {FutariData:D,FutariHome:H,FutariCalendar:C,FutariActivity:A}=context.window;
assert.deepEqual=(a,b)=>assert.equal(JSON.stringify(a),JSON.stringify(b)); // values come from another vm realm

// D-day: the day you met is D+1; the nearer of the next 100-day mark and anniversary wins.
assert.equal(H.dday('2026-01-01','2026-01-01').days,1);
assert.deepEqual(H.dday('2026-01-01','2026-04-09'),{days:99,next:{label:'100일',left:1}});
assert.deepEqual(H.dday('2026-01-01','2026-04-10').next,{label:'100일',left:0});
assert.deepEqual(H.dday('2025-01-01','2025-12-25').next,{label:'1주년',left:7});
assert.equal(H.dday('','2026-01-01'),null);assert.equal(H.dday('2027-01-01','2026-01-01'),null);

// Today's wish: both-hearted first, done items skipped, "다른 거" cycles.
let d=D.migrate({buckets:[{id:'a',text:'산책',done:false},{id:'b',text:'제주',done:false,hearts:{me:true,you:true}},{id:'c',text:'끝',done:true,hearts:{me:true,you:true}}]});
assert.equal(H.pickWish(d,'2026-12-04',0).wish.id,'b');assert.equal(H.pickWish(d,'2026-12-04',1).wish.id,'a');assert.equal(H.pickWish(d,'2026-12-04',0).count,2);
assert.equal(H.pickWish(D.migrate({}),'2026-12-04',0),null);

// Completing a wish from the journal links the record and marks the plan done.
d=D.migrate({buckets:[{id:'w',text:'요트',done:false},{id:'p',text:'전시',done:false,calendarId:'plan'}],dates:[{id:'plan',date:'2026-12-01',title:'전시',memo:'함께 하고 싶은 일',allDay:true}]});
const id=C.saveEntry(d,{date:'2026-12-04',title:'요트',memo:'바람이 좋았어',photos:[]},'me');assert(C.completeWish(d,'w','memories',id));
assert.equal(d.buckets[0].done,true);assert.equal(d.buckets[0].memoryId,id);
C.saveEntry(d,{id:'plan',source:'dates',editing:true,date:'2026-12-02',title:'전시',memo:'',photos:[]},'you');C.completeWish(d,'p','dates','plan');
assert.equal(d.buckets[1].done,true);assert.equal(d.dates[0].done,true);assert.equal(d.dates[0].date,'2026-12-02');assert.equal(C.completeWish(d,'missing','memories','x'),false);

// Wish notifications open the wishes tab and say who joined in.
const before=D.migrate({buckets:[{id:'w',text:'요트',done:false,hearts:{me:true}}]}),after=D.copy(before);after.buckets[0].hearts.you=true;
const events=A.capture(before,after,'you','batch');assert.equal(events[0].tab,'wishes');assert(events[0].text.includes('나도!'));
console.log('PASS: D-day and next milestone, daily wish pick with hearts, journal completion of wishes and plans, wish notifications');
