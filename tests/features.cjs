const fs = require('fs'), vm = require('vm'), assert = require('assert/strict');
let slots=[], cursor=0;
const React={createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity).filter(x=>x!==null&&x!==false&&x!==undefined)}),useState:init=>{const i=cursor++;if(!(i in slots))slots[i]=init;return [slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];},useEffect:()=>{},useRef:v=>({current:v}),useMemo:f=>f()};
const context={window:{React,ReactDOM:{createRoot:()=>({render(){}})}},document:{getElementById:()=>({})},console,URL,localStorage:{getItem:()=>null},alert:()=>{},confirm:()=>true,setTimeout,clearTimeout,setInterval,clearInterval};
let src=fs.readFileSync(require('path').join(__dirname, '../app.js'),'utf8').replace('  try {\n    ReactDOM.createRoot', '  window.test = {TABS,BucketPage,safeLink,TimelinePage,CoupleCalendar,DateRoulette,freshData,todayStr,memoryPhotos};\n  try {\n    ReactDOM.createRoot');
for(const file of ['data.js','activity.js'])vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../'+file),'utf8'),context);
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname, '../home.js'),'utf8'),context);
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname, '../board-games.js'),'utf8'),context);
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname, '../farm.js'),'utf8'),context);
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname, '../today.js'),'utf8'),context);
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../village.js'),'utf8'),context);
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../calendar.js'),'utf8'),context);
vm.runInNewContext(src,context); const api=context.window.test;
function render(comp,props,reset=false){if(reset)slots=[];cursor=0;return comp(props);}
function all(n,p){if(!n||typeof n!=='object')return [];return (p(n)?[n]:[]).concat(...n.children.map(x=>all(x,p)));}
function text(n){return typeof n==='object'&&n? n.children.map(text).join(''):String(n??'');}
function button(tree,label){const n=all(tree,x=>x.type==='button'&&text(x)===label)[0];assert(n,'button '+label);return n;}
let data=api.freshData();data.memories=[{id:'old',date:'2026-10-14',title:'제주 여행',memo:'바다',photo:'data:old'},{id:'new',date:'2026-09-01',title:'영화',memo:'팝콘'}];
const props={data,update:fn=>fn(data)};
let t=render(api.TimelinePage,props,true); assert.equal(all(t,x=>x.type==='article').length,2);
all(t,x=>x.props.type==='search')[0].props.onChange({target:{value:'바다'}});t=render(api.TimelinePage,props);assert.equal(all(t,x=>x.type==='article').length,1);
button(t,'수정').props.onClick();t=render(api.TimelinePage,props);assert.equal(all(t,x=>x.props.type==='file').length,0);
all(t,x=>x.type==='input'&&x.props.placeholder==='어떤 추억인가요?')[0].props.onChange({target:{value:'제주 여행 수정'}});t=render(api.TimelinePage,props);button(t,'저장').props.onClick();assert.equal(data.memories[0].title,'제주 여행 수정');assert.equal(data.memories[0].photo,'data:old');assert.equal(data.memories.length,2);
t=render(api.TimelinePage,props);button(t,'전체 보기').props.onClick();t=render(api.TimelinePage,props);button(t,'+ 추억 추가').props.onClick();t=render(api.TimelinePage,props);assert.equal(button(t,'저장').props.disabled,true);
all(t,x=>x.type==='input'&&x.props.placeholder==='어떤 추억인가요?')[0].props.onChange({target:{value:'산책'}});t=render(api.TimelinePage,props);button(t,'저장').props.onClick();assert.equal(data.memories.length,3);assert.equal('photo' in data.memories[2],false);
let calendar=context.window.FutariCalendar.Calendar;t=render(calendar,{data,member:'me',update:f=>f(data)},true);assert(all(t,x=>x.props.className==='calendar-grid journal-grid').length);button(t,'+ 기록').props.onClick();t=render(calendar,{data,member:'me',update:f=>f(data)});assert.equal(all(t,x=>x.props.type==='date')[0].props.value,context.window.FutariCalendar.today());all(t,x=>x.type==='input'&&x.props.maxLength===120)[0].props.onChange({target:{value:'우리 기록'}});t=render(calendar,{data,member:'me',update:f=>f(data)});const submit=all(t,x=>x.type==='form')[0].props.onSubmit,beforeSchedules=data.memories.length;submit({preventDefault(){}});submit({preventDefault(){}});assert.equal(data.memories.length,beforeSchedules+1,'double submit creates one diary entry');
slots=['2028-02-01','2028-02',''];t=render(calendar,{data,member:'me',update:f=>f(data)});assert.equal(all(t,x=>x.type==='button'&&String(x.props.className||'').startsWith('calendar-day')).length,29);
slots=['2026-12-01','2026-12',''];t=render(calendar,{data,member:'me',update:f=>f(data)});all(t,x=>x.props['aria-label']==='다음 기간')[0].props.onClick();assert.equal(slots[1],'2027-01');
data.buckets=[{text:'완료',category:'여행',done:true},{text:'카페',category:'먹기',done:false}];t=render(api.DateRoulette,{data},true);button(t,'데이트 뽑기').props.onClick();t=render(api.DateRoulette,{data});assert(text(t).includes('카페'));assert(!text(t).includes('완료'));
t=render(api.DateRoulette,{data:{buckets:[]}},true);assert.equal(button(t,'데이트 뽑기').props.disabled,true);
console.log('PASS: search, edit, legacy photo preservation, text-only creation, calendar selection/leap year/year transition, roulette and empty states');

const appSource=fs.readFileSync(require('path').join(__dirname,'../app.js'),'utf8');const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');assert(!appSource.includes('MapPage'));assert(!html.includes('dapi.kakao'));assert(html.indexOf('src="home.js"')<html.indexOf('src="app.js"'));

vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../creatures.js'),'utf8'),context);
const home=context.window.FutariHome; let shared=api.freshData(); const date='2026-10-14';
home.act(shared,date,'me','choices',0); assert.equal(shared.memories.length,0);
home.act(shared,date,'you','choices',1); assert.equal(shared.memories.length,1);
home.act(shared,date,'you','choices',1); assert.equal(shared.memories.length,1);
home.act(shared,date,'me','moods','😊'); home.act(shared,date,'you','reactions','🫶');
const before=home.growth(shared); home.act(shared,date,'you','reactions','🫶'); assert.equal(home.growth(shared),before);
home.act(shared,date,'me','activity',true); home.act(shared,date,'you','activity',true); home.act(shared,date,'you','activity',true); assert.equal(shared.memories.length,2);
let screen=render(home.HomePage,{data:shared,member:'me',update:f=>f(shared)},true); assert.equal(all(screen,x=>x.type==='textarea'||x.type==='input').length,0);
console.log('PASS: paired choices, automatic memories, idempotent rewards, shared activity, keyboard-free home');

assert.equal(api.TABS.map(t=>t.id).join(),'home,together,wishes,today');assert.equal(api.TABS[1].label,'기록 달력');assert.equal(api.TABS[2].label,'하고 싶은 일');assert(!api.TABS.some(t=>t.id==='games'),'board games moved out of the bottom tabs');
// Wishes: add with my heart, partner heart, timing, memo and a safe link; filters and ordering.
{let wd=api.freshData();wd.settings.me='A';wd.settings.you='B';wd.buckets=[{id:'old',text:'예전 일',category:'먹기',done:false}];const nav=[];let wp={data:wd,member:'me',update:f=>f(wd),navigate:(t,id)=>nav.push([t,id])};
 let t=render(api.BucketPage,wp,true);assert(text(t).includes('먹기'),'legacy categories stay visible');button(t,'+ 추가').props.onClick();t=render(api.BucketPage,wp);
 all(t,x=>x.type==='input'&&x.props.placeholder==='예: 제주도 여행 가기')[0].props.onChange({target:{value:'  제주 요트  '}});t=render(api.BucketPage,wp);all(t,x=>x.type==='button'&&text(x)==='이번 달').at(-1).props.onClick();t=render(api.BucketPage,wp);
 all(t,x=>x.type==='textarea')[0].props.onChange({target:{value:'노을 시간'}});t=render(api.BucketPage,wp);let saveBtn=button(t,'추가');saveBtn.props.onClick();
 const item=wd.buckets.find(b=>b.text==='제주 요트');assert(item);assert.equal(item.owner,'me');assert.equal(JSON.stringify(item.hearts),'{"me":true}');assert.equal(item.when,'month');assert.equal(item.memo,'노을 시간');assert(!('link' in item));
 t=render(api.BucketPage,wp);assert.equal(all(t,x=>x.props.className&&String(x.props.className).includes('wish-item')).map(x=>text(x)).findIndex(s=>s.includes('제주 요트')),0,'hearted near-term wish first');
 wp={...wp,member:'you'};t=render(api.BucketPage,wp);all(t,x=>x.props['aria-label']==='제주 요트 나도!')[0].props.onClick();assert.equal(JSON.stringify(item.hearts),'{"me":true,"you":true}');t=render(api.BucketPage,wp);assert(text(t).includes('💞 둘 다 원해요'));
 button(t,'💞 둘 다').props.onClick();t=render(api.BucketPage,wp);assert(!text(t).includes('예전 일'));assert(text(t).includes('제주 요트'));
 button(t,'이룬 날 기록하기').props.onClick();assert.deepEqual(nav.at(-1),['together','bucket:'+item.id]);}
assert.equal(api.safeLink('javascript:alert(1)'),'');assert.equal(api.safeLink('naver.me/abc'),'https://naver.me/abc');assert.equal(api.safeLink('http://x.com/a'),'http://x.com/a');assert.equal(api.safeLink('notalink'),'');
console.log('PASS: calendar and wishes as main tabs, wish hearts/timing/memo/safe links, filters and record navigation');

// Shop interaction uses the current shared balance and retains purchased furniture.
let shopData=api.freshData();
for(const who of ['me','you']){home.act(shopData,date,who,'moods','😊');home.act(shopData,date,who,'choices',0);home.act(shopData,date,who,'activity',true);}
const shopProps={data:shopData,update:f=>f(shopData)};
let shop=render(home.Decorator,shopProps,true);
let plant=all(shop,x=>x.type==='article'&&text(x).includes('초록 화분'))[0];button(plant,'구매 · 배치').props.onClick();
assert.equal(shopData.house.equipped.plant,'plant');
shop=render(home.Decorator,shopProps);plant=all(shop,x=>x.type==='article'&&text(x).includes('초록 화분'))[0];button(plant,'치우기').props.onClick();assert.equal(shopData.house.equipped.plant,null);
shop=render(home.Decorator,shopProps);button(shop,'보관함').props.onClick();shop=render(home.Decorator,shopProps);assert.equal(all(shop,x=>x.type==='article').length,1);button(shop,'배치하기').props.onClick();assert.equal(shopData.house.equipped.plant,'plant');
const homeView=render(home.HomePage,{...shopProps,member:'me'},true);assert(!text(homeView).includes('오늘의 나는'));const farmView=render(context.window.FutariFarm.FarmPage,{...shopProps,member:'me'},true);assert.equal(all(farmView,x=>x.props['aria-label']==='함께 키우는 농장').length,1);
console.log('PASS: shop purchase/removal, inventory filter, free re-equip, completed mission feedback and room preview');

// Farm navigation, construction and daily cards are usable through their controls.
const farm=context.window.FutariFarm,today=context.window.FutariToday;
let villageData=api.freshData(),nowDay=home.day();
for(const who of ['me','you']){home.act(villageData,nowDay,who,'moods','😊');home.act(villageData,nowDay,who,'travel',1);home.act(villageData,nowDay,who,'food',2);home.act(villageData,nowDay,who,'notes','우리의 하루');}
const villageProps={data:villageData,member:'me',update:f=>f(villageData)};
let village=render(farm.FarmPage,villageProps,true);
all(village,x=>x.type===context.window.FutariVillage.Village)[0].props.onPlot(0);village=render(farm.FarmPage,villageProps);button(village,'작은 텃밭 짓기 · 💛 12').props.onClick();assert.equal(villageData.farm.buildings[0],'garden');
village=render(farm.FarmPage,villageProps);const radish=all(village,x=>x.type==='button'&&text(x).includes('래디시'))[0];assert(radish);radish.props.onClick();assert.equal(villageData.farm.crops[0].id,'radish');
village=render(farm.FarmPage,villageProps);button(village,'물 주기 · 15초 단축').props.onClick();assert(villageData.farm.crops[0].watered.me);
button(village,'🛋 집 안 꾸미기').props.onClick();village=render(farm.FarmPage,villageProps);assert(all(village,x=>x.type===home.Interior).length);
let cardData=api.freshData(),cardProps={data:cardData,member:'me',update:f=>f(cardData),date:nowDay,kind:'travel'};
let card=render(today.ChoiceCard,cardProps,true);all(card,x=>x.type==='button')[0].props.onClick();assert.equal(cardData.together[nowDay].travel.me,0);card=render(today.ChoiceCard,cardProps);assert(text(card).includes('상대도 고르면'));
home.act(cardData,nowDay,'you','travel',1);card=render(today.ChoiceCard,cardProps);assert(text(card).includes('다른 취향'));assert(all(card,x=>x.type==='button').every(x=>x.props.disabled));
let daily=render(today.TodayPage,cardProps,true);let quick=today.quickQuestion(nowDay);button(daily,quick[1]).props.onClick();assert.equal(cardData.together[nowDay].quick.me.choice,quick[1]);assert.equal(cardData.together[nowDay].quick.you,undefined);
home.act(cardData,nowDay,'me','notes','예전 내 답');home.act(cardData,nowDay,'you','notes','상대만의 답');daily=render(today.TodayPage,cardProps);assert(text(daily).includes('상대만의 답'));assert(text(daily).includes('우리의 선택 기록'));
console.log('PASS: farm construction/seed/watering controls, indoor navigation, simple daily choice and historical answers');

// New daily cards use distinct storage keys and keep historical answers intact.
let fresh=api.freshData(),freshProps={data:fresh,member:'me',update:f=>f(fresh),date:nowDay,kind:'moment'};
home.act(fresh,nowDay,'me','travel',3);home.act(fresh,nowDay,'you','travel',2);
let discovery=render(today.ChoiceCard,freshProps,true);all(discovery,x=>x.type==='button')[1].props.onClick();assert.equal(fresh.together[nowDay].moment.me,1);assert.equal(fresh.together[nowDay].travel.me,3);assert.equal(fresh.together[nowDay].moment.you,undefined);
home.act(fresh,nowDay,'you','moment',2);discovery=render(today.ChoiceCard,freshProps);assert(text(discovery).includes(today.options('moment',nowDay)[1]));assert(text(discovery).includes(today.options('moment',nowDay)[2]));assert(all(discovery,x=>x.type==='button').every(x=>x.props.disabled));
const seen=new Set();for(let i=0;i<30;i++){let day=new Date(Date.UTC(2026,9,1+i)).toISOString().slice(0,10);seen.add(today.topic('moment',day)[0]);assert.notEqual(today.topic('moment',day)[0],today.topic('imagine',day)[0]);assert.equal(today.options('moment',day).length,4);}assert.equal(seen.size,30);
let base=context.window.FutariData.copy(fresh),left=context.window.FutariData.copy(base),right=context.window.FutariData.copy(base);home.act(left,nowDay,'me','imagine',0);home.act(right,nowDay,'you','imagine',3);let merged=context.window.FutariData.reconcile(base,left,right);assert.equal(merged.together[nowDay].imagine.me,0);assert.equal(merged.together[nowDay].imagine.you,3);
let qbase=context.window.FutariData.copy(cardData),qleft=context.window.FutariData.copy(qbase),qright=context.window.FutariData.copy(qbase);qleft.together[nowDay].quick.me={prompt:quick[0],choice:quick[2]};qright.together[nowDay].quick.you={prompt:quick[0],choice:quick[1]};let qmerged=context.window.FutariData.reconcile(qbase,qleft,qright);assert.equal(qmerged.together[nowDay].quick.me.choice,quick[2]);assert.equal(qmerged.together[nowDay].quick.you.choice,quick[1]);
let destinations=[],hubProps={data:fresh,member:'me',navigate:(tab,id)=>destinations.push([tab,id])};let hub=render(home.HomePage,hubProps,true);assert(!text(hub).includes('ONE LITTLE IDEA FOR US'));assert(!all(hub,x=>x.props.className==='card now-hero').length);fresh.buckets=[{id:'w1',text:'서점 탐험',done:false},{id:'w2',text:'노래 녹음',done:false},{id:'done',text:'지난 일',done:true}];const preservedWishes=JSON.stringify(fresh.buckets);fresh.memories=[{id:'old',date:'2020-01-01',title:'첫 산책',memo:'기억',photos:['data:image/test']}];hub=render(home.HomePage,hubProps,true);assert(!all(hub,x=>x.props.className==='card now-hero').length);assert.equal(JSON.stringify(fresh.buckets),preservedWishes);button(hub,'그날의 기록 보기').props.onClick();assert.equal(destinations.at(-1)[1],'old');assert(text(hub).includes('첫 산책'));assert(!text(hub).includes('지난 일'));
console.log('PASS: 30 daily topics, paired reveal, old-choice preservation, concurrent new answers, home empty state, removed idea card, retained wishes and memory navigation');
