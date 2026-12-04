(function(){'use strict';var React=window.React,h=React.createElement;
 var TYPES={memory:{name:'추억',icon:'📖',color:'#b5a4c7'},date:{name:'커플 데이트',icon:'♥',color:'#d68f9b'},personal:{name:'개인 일정',icon:'●',color:'#94a9ce'},anniversary:{name:'기념일',icon:'✦',color:'#c6a96b'},travel:{name:'여행',icon:'✈',color:'#86b7ad'},todo:{name:'할 일',icon:'✓',color:'#a6ae7d'},other:{name:'기타',icon:'◇',color:'#b5a4c7'}};
 function date(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
 function parse(v){var p=(v||'').split('-').map(Number);return new Date(p[0],p[1]-1,p[2]);}
 function valid(v){return /^\d{4}-\d{2}-\d{2}$/.test(v||'')&&date(parse(v))===v;}
 function shift(v,n){var d=parse(v);d.setDate(d.getDate()+n);return date(d);}
 function today(){return date(new Date());}
 function occurs(e,day){if(e.cancelled||!valid(e.date)||day<e.date||e.repeatUntil&&day>e.repeatUntil)return false;if(e.date===day)return true;var a=parse(e.date),b=parse(day);if(e.repeat==='daily')return true;if(e.repeat==='weekly')return a.getDay()===b.getDay();if(e.repeat==='monthly')return a.getDate()===b.getDate();if(e.repeat==='yearly')return a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();return false;}
 function memories(d){return (d.memories||[]).map(function(m,i){return Object.assign({},m,{id:'memory-'+(m.id||i),memoryId:m.id,kind:'memory',virtual:true});});}
 function records(d){return (d.dates||[]).filter(function(e){return !e.cancelled;}).concat(memories(d)).sort(function(a,b){return String(a.date||'').localeCompare(String(b.date||''));});}
 function events(d,day){var out=(d.dates||[]).filter(function(e){return occurs(e,day);}).map(function(e){return Object.assign({},e,{occurrence:day});});
  out=out.concat(memories(d).filter(function(m){return m.date===day;}));
  ((d.settings||{}).anniversaries||[]).forEach(function(e,i){if(e.date&&e.date.slice(5)===day.slice(5))out.push({id:'anniversary-'+(e.id||i),date:day,title:e.name,kind:'anniversary',virtual:true});});
  if((d.settings||{}).startDate&&d.settings.startDate.slice(5)===day.slice(5))out.push({id:'anniversary-start',date:day,title:'우리의 시작',kind:'anniversary',virtual:true});return out.sort(function(a,b){return(a.time||'').localeCompare(b.time||'');});}
 function save(d,form,who){if(!valid(form.date)||!String(form.title||'').trim())return false;if(!form.allDay&&form.endTime&&form.time&&form.endTime<form.time)return false;
  if(form.repeatUntil&&(!valid(form.repeatUntil)||form.repeatUntil<form.date))return false;var prev=(d.dates||[]).find(function(e){return e.id===form.id;});var next=Object.assign({},prev||{},form,{id:form.id||window.FutariActivity.id(),owner:prev?prev.owner:who,title:form.title.trim()});
  next.status='accepted';if(prev)d.dates[d.dates.indexOf(prev)]=next;else d.dates.push(next);return next.id;
 }
 function review(d,id,who,form){var e=d.dates.find(function(e){return e.id===id;});if(!e||e.date>today())return false;if(!e.reviews)e.reviews={};e.reviews[who]={memo:String(form.memo||'').slice(0,1500),rating:Math.max(1,Math.min(5,Number(form.rating)||5)),photos:form.photos||[]};e.done=true;
  if(!e.memoryId){e.memoryId=window.FutariActivity.id();d.memories.push({id:e.memoryId,date:e.date,title:e.title,memo:form.memo||'',sourceId:e.id,photos:form.photos||[]});}return true;
 }
 function photo(file){return new Promise(function(resolve,reject){
  if(!/^image\//.test(file.type)||file.size>40*1024*1024)return reject(Error('40MB 이하의 사진을 골라주세요.'));
  var url=URL.createObjectURL(file),img=new Image();
  function finish(){URL.revokeObjectURL(url);}
  img.onerror=function(){finish();reject(Error('사진을 열지 못했어요. JPG, PNG 또는 WebP 사진으로 골라주세요.'));};
  img.onload=function(){try{var c=document.createElement('canvas'),ratio=Math.min(1,1280/Math.max(img.width,img.height)),quality=.8,result;
   c.width=Math.max(1,Math.round(img.width*ratio));c.height=Math.max(1,Math.round(img.height*ratio));
   var ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
   for(var step=0;step<16;step++){result=c.toDataURL('image/jpeg',quality);if(result.length<=Math.floor(200*1024/3)*4+23)break;
    if(quality>.5)quality-=.1;else{var smaller=document.createElement('canvas');smaller.width=Math.max(1,Math.round(c.width*.8));smaller.height=Math.max(1,Math.round(c.height*.8));smaller.getContext('2d').drawImage(c,0,0,smaller.width,smaller.height);c.width=c.height=1;c=smaller;}}
   if(result.length>Math.floor(200*1024/3)*4+23)throw Error('사진 용량을 줄이지 못했어요. 다른 사진을 골라주세요.');
   c.width=c.height=1;finish();resolve(result);
  }catch(e){finish();reject(e);}};img.src=url;
 });}
 // A diary view over existing memories and dates; no destructive migration.
 function pictures(e){return Array.from(new Set([e.photo].concat(e.photos||[]).filter(Boolean)));}
 function journalRecords(d){var used={},out=[];var memories=d.memories||[];
  (d.dates||[]).filter(function(e){return !e.cancelled;}).forEach(function(e){var linked=memories.filter(function(m){return e.memoryId&&m.id===e.memoryId||m.sourceId===e.id;});linked.forEach(function(m){used[m.id]=true;});
   var memos=Array.from(new Set([e.memo].concat(linked.map(function(m){return m.memo;})).filter(Boolean)));
   var reviews=Object.keys(e.reviews||{}).map(function(w){var r=e.reviews[w];return {who:w,memo:r.memo||'',photos:r.photos||[]};});
   out.push(Object.assign({},e,{key:'date-'+e.id,source:'dates',memo:e.journalEdited?e.memo||'':memos.join('\n\n'),photos:e.journalEdited?pictures(e):Array.from(new Set(pictures(e).concat(...linked.map(pictures)))),recollections:reviews}));
  });
  memories.filter(function(m){return !used[m.id];}).forEach(function(m){out.push(Object.assign({},m,{key:'memory-'+m.id,source:'memories',photos:pictures(m),recollections:[]}));});
  return out.filter(function(e){return valid(e.date);}).sort(function(a,b){return b.date.localeCompare(a.date)||String(a.id).localeCompare(String(b.id));});
 }
 function hasContent(form){return !!(String(form.title||'').trim()||String(form.memo||'').trim()||(form.photos||[]).length);}
 function saveEntry(d,form,who){if(!valid(form.date)||!hasContent(form)||['me','you'].indexOf(who)<0)return false;
  var source=form.source==='dates'?'dates':'memories';if(!d[source])d[source]=[];var previous=d[source].find(function(e){return e.id===form.id;});
  if(form.editing&&!previous)return false;
  var next=Object.assign({},previous||{owner:who},{id:form.id||window.FutariActivity.id(),date:form.date,title:(String(form.title||'').trim()||String(form.memo||'').trim().split('\n')[0]||'사진 한 장').slice(0,120),memo:String(form.memo||'').slice(0,10000),photos:Array.from(new Set(form.photos||[])),journalEdited:true});
  // A removed legacy cover must not silently reappear beside the saved photo list.
  if(previous&&previous.photo&&next.photos.indexOf(previous.photo)<0)delete next.photo;
  if(previous)d[source][d[source].indexOf(previous)]=next;else d[source].push(next);return next.id;
 }
 function completeWish(d,bucketId,source,id){var b=(d.buckets||[]).find(function(x){return x.id===bucketId;});if(!b)return false;b.done=true;
  if(source==='dates'){b.calendarId=id;var planned=(d.dates||[]).find(function(e){return e.id===id;});if(planned)planned.done=true;}else b.memoryId=id;return true;
 }
 function deleteEntry(d,source,id){
  if(source!=='dates'&&source!=='memories')return false;
  var entry=(d[source]||[]).find(function(e){return e.id===id;});if(!entry)return false;
  var dates=source==='dates'?[id]:[],memories=source==='memories'?[id]:[];
  if(source==='dates')(d.memories||[]).forEach(function(m){if(m.sourceId===id||m.id===entry.memoryId)memories.push(m.id);});
  d.dates=(d.dates||[]).filter(function(e){return dates.indexOf(e.id)<0;});
  d.memories=(d.memories||[]).filter(function(e){return memories.indexOf(e.id)<0;});
  (d.buckets||[]).forEach(function(b){if(dates.indexOf(b.calendarId)>=0)delete b.calendarId;if(memories.indexOf(b.memoryId)>=0)delete b.memoryId;});
  return true;
 }
 function addVoice(d,source,id,who,text){
  if(['dates','memories'].indexOf(source)<0||['me','you'].indexOf(who)<0||typeof text!=='string'||text.length>300)return false;
  var entry=(d[source]||[]).find(function(e){return e.id===id;});if(!entry)return false;
  if(!entry.voices)entry.voices={};text=text.trim();
  if(text)entry.voices[who]={text:text};else delete entry.voices[who];return true;
 }
 function Voices(props){
  var e=props.entry,who=props.member,voices=e.voices||{},ss=React.useState(null),draft=ss[0],setDraft=ss[1],es=React.useState(''),error=es[0],setError=es[1];
  function submit(ev){ev.preventDefault();if(!(props.data[e.source]||[]).some(function(v){return v.id===e.id;})){setError('이 기록이 삭제되었어요. 다른 기록을 골라주세요.');return;}
   var text=draft;props.update(function(d){addVoice(d,e.source,e.id,who,text);});setDraft(null);setError('');
  }
  return h('section',{className:'journal-voices','aria-label':e.title+' 서로의 기억'},
   ['me','you'].filter(function(w){return voices[w]&&voices[w].text;}).map(function(w){return h('div',{key:w,className:'journal-voice'},h('strong',null,(props.data.settings||{})[w]||w),h('p',null,voices[w].text));}),
   draft===null?h('button',{className:'btn ghost sm',onClick:function(){setDraft((voices[who]||{}).text||'');}},voices[who]?'내 한 줄 수정':'내 기억 한 줄 덧붙이기'):
   h('form',{onSubmit:submit},h('label',null,'내가 기억하는 이날은…',h('textarea',{rows:2,maxLength:300,value:draft,placeholder:'난 네가 이때 했던 말이 아직도 웃겨.',onChange:function(ev){setDraft(ev.target.value);}})),h('small',null,draft.length+' / 300'),h('div',{className:'now-actions'},h('button',{type:'submit',className:'btn sm',disabled:!draft.trim()},'한 줄 남기기'),voices[who]?h('button',{type:'button',className:'btn ghost sm',onClick:function(){props.update(function(d){addVoice(d,e.source,e.id,who,'');});setDraft(null);}},'내 한 줄 지우기'):null,h('button',{type:'button',className:'btn ghost sm',onClick:function(){setDraft(null);setError('');}},'닫기')),error?h('p',{role:'alert'},error):null));
 }
 function Calendar(props){var ss=React.useState(today()),selected=ss[0],setSelected=ss[1],ms=React.useState(today().slice(0,7)),month=ms[0],setMonth=ms[1],qs=React.useState(''),query=qs[0],setQuery=qs[1],fs=React.useState(null),form=fs[0],setForm=fs[1],es=React.useState(''),error=es[0],setError=es[1],bs=React.useState(false),busy=bs[0],setBusy=bs[1],gs=React.useState(null),gallery=gs[0],setGallery=gs[1];
  var dialog=React.useRef(null),lock=React.useRef(false),uploading=React.useRef(false),press=React.useRef(null),touch=React.useRef(null),alive=React.useRef(true);
  var all=journalRecords(props.data),daily=all.filter(function(e){return e.date===selected;}),term=query.trim().toLocaleLowerCase(),results=term?all.filter(function(e){return [e.title,e.memo,e.date,e.place].concat(Object.values(e.voices||{}).map(function(v){return v.text;})).concat(e.recollections.map(function(r){return r.memo;})).join(' ').toLocaleLowerCase().indexOf(term)>=0;}):[];
  React.useEffect(function(){alive.current=true;return function(){alive.current=false;clearTimeout(press.current);};},[]);
  React.useEffect(function(){if(props.target&&props.target.indexOf('capture:')===0){open(today(),null,props.target.slice(8));return;}
   if(props.target&&props.target.indexOf('bucket:')===0){openWish(props.target.slice(7));return;}if(props.target){var e=all.find(function(e){return e.id===props.target||'memory-'+e.id===props.target||e.memoryId===props.target;});if(e){setSelected(e.date);setMonth(e.date.slice(0,7));setQuery('');}}},[props.target]);
  React.useEffect(function(){if(!form&&!gallery)return;var previous=document.activeElement,root=dialog.current;if(root){var first=root.querySelector('input,textarea,button,select');if(first)first.focus();}return function(){if(previous&&previous.focus)previous.focus();};},[!!form,!!gallery]);
  function close(){if(uploading.current)return;setForm(null);setGallery(null);setError('');}
  function trap(e){if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'&&dialog.current){var nodes=dialog.current.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled)'),first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
  function choose(day){setSelected(day);setQuery('');}
  function move(n){var d=parse(month+'-01');d.setMonth(d.getMonth()+n);var value=date(d).slice(0,7);setMonth(value);setSelected(value+'-01');}
  function open(day,e,prompt,extra){if(uploading.current)return;lock.current=false;setError('');setForm(Object.assign({id:e?e.id:window.FutariActivity.id(),source:e?e.source:'memories',editing:!!e,date:day,title:e?e.title||'':'',memo:e?e.memo||'':'',photos:e?e.photos.slice():[],prompt:prompt||'오늘의 한 장면'},extra||{}));}
  // Recording a wish opens its linked plan or memory, or a new memory titled after the wish.
  function openWish(id){var b=(props.data.buckets||[]).find(function(x){return x.id===id;});if(!b)return;
   var linked=all.find(function(e){return e.source==='dates'&&e.id===b.calendarId;})||all.find(function(e){return e.source==='memories'&&e.id===b.memoryId;});
   var day=linked&&linked.date<=today()?linked.date:today();setSelected(day);setMonth(day.slice(0,7));setQuery('');
   if(linked)open(day,linked,'이룬 날의 한 장면',{date:day,memo:linked.memo==='함께 하고 싶은 일'?'':linked.memo||'',bucketId:b.id});
   else open(day,null,'이룬 날의 한 장면',{title:b.text,bucketId:b.id});
  }
  function field(key,value){setForm(function(current){return Object.assign({},current,{[key]:value});});}
  function addPhotos(ev){var files=Array.from(ev.target.files||[]),available=Math.max(0,6-form.photos.length);ev.target.value='';if(!files.length)return;if(files.length>available){setError('사진은 최대 6장까지 추가할 수 있어요.');return;}if(uploading.current)return;uploading.current=true;setBusy(true);setError('');var id=form.id;
   files.reduce(function(chain,file){return chain.then(function(photos){return photo(file).then(function(p){photos.push(p);return photos;});});},Promise.resolve([])).then(function(photos){if(alive.current)setForm(function(current){return current&&current.id===id?Object.assign({},current,{photos:Array.from(new Set(current.photos.concat(photos)))}):current;});}).catch(function(err){if(alive.current)setError(err.message);}).finally(function(){uploading.current=false;if(alive.current)setBusy(false);});
  }
  var start=parse(month+'-01'),count=new Date(start.getFullYear(),start.getMonth()+1,0).getDate(),days=[];for(var i=0;i<start.getDay();i++)days.push(null);for(var k=1;k<=count;k++)days.push(month+'-'+String(k).padStart(2,'0'));
  var weekdays=['일','월','화','수','목','금','토'],monthEntries=all.filter(function(e){return e.date.slice(0,7)===month;});
  function dateLabel(value){var d=parse(value);return (d.getMonth()+1)+'월 '+d.getDate()+'일 '+weekdays[d.getDay()]+'요일';}
  function photoGrid(e){return e.photos.length?h('div',{className:'journal-photos photos-'+Math.min(e.photos.length,3)},e.photos.map(function(src,index){return h('button',{key:src,type:'button','aria-label':e.title+' 사진 '+(index+1)+' 크게 보기',onClick:function(){setGallery({photos:e.photos,index:index,title:e.title});}},h('img',{src:src,alt:e.title+' · 사진 '+(index+1),loading:'lazy'}));})):null;}
  return h('div',{className:'journal-page couple-calendar'},h('header',{className:'journal-header'},h('div',null,h('p',{className:'eyebrow'},'FUTARI · THE DAYS WE KEEP'),h('h1',null,'우리의 날들'),h('p',null,'다시 꺼내 보고 싶은, 너와 나의 하루.')),h('button',{className:'btn sm',onClick:function(){open(selected);}},'+ 기록')),
   h('label',{className:'journal-search'},h('span',{className:'sr-only'},'기록 검색'),h('span',{'aria-hidden':true},'⌕'),h('input',{type:'search',placeholder:'한강, 요트, 김밥… 우리의 기억 찾기',value:query,onChange:function(ev){setQuery(ev.target.value);}})),
   term?h('section',{className:'journal-results','aria-label':'검색 결과'},h('div',{className:'journal-section-heading'},h('h2',null,'기억 찾기'),h('span',{role:'status'},results.length+'개의 기록')),results.length?results.map(function(e){return h('button',{key:e.key,className:'journal-result',onClick:function(){choose(e.date);setMonth(e.date.slice(0,7));}},e.photos[0]?h('img',{src:e.photos[0],alt:'',loading:'lazy'}):h('span',{className:'journal-result-symbol','aria-hidden':true},'✧'),h('span',null,h('small',null,e.date.replace(/-/g,'.')),h('strong',null,e.title),h('span',null,e.memo||'그날의 기록 보기')),h('span',{'aria-hidden':true},'↗'));}):h('p',{className:'journal-empty'},'아직 그 단어가 담긴 기록이 없어요.'),h('button',{className:'btn ghost sm',onClick:function(){setQuery('');}},'달력으로 돌아가기')):
   h('section',{className:'journal-calendar','aria-label':'기록 달력'},h('div',{className:'journal-month-nav'},h('div',null,h('span',{className:'eyebrow'},month.slice(0,4)+' · OUR LITTLE ARCHIVE'),h('h2',null,Number(month.slice(5))+'월',h('small',null,monthEntries.length+'개의 이야기'))),h('div',null,h('button',{'aria-label':'이전 기간',onClick:function(){move(-1);}},'‹'),h('button',{className:'journal-today',onClick:function(){choose(today());setMonth(today().slice(0,7));}},'오늘'),h('button',{'aria-label':'다음 기간',onClick:function(){move(1);}},'›'))),
    h('div',{className:'journal-month-jump'},h('label',null,'다른 달 보기',h('input',{type:'month',value:month,onChange:function(ev){var value=ev.target.value;if(valid(value+'-01')){setMonth(value);choose(value+'-01');}}}))),
    h('div',{className:'calendar-grid journal-grid',onTouchStart:function(ev){touch.current={x:ev.touches[0].clientX,y:ev.touches[0].clientY};},onTouchEnd:function(ev){if(!touch.current)return;var dx=ev.changedTouches[0].clientX-touch.current.x,dy=ev.changedTouches[0].clientY-touch.current.y;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.5)move(dx>0?-1:1);touch.current=null;}},weekdays.map(function(v,i){return h('span',{key:v,className:'journal-weekday'+(i===0?' sunday':i===6?' saturday':'')},v);}),days.map(function(day,index){if(!day)return h('span',{key:'blank-'+index,'aria-hidden':true});var entries=all.filter(function(e){return e.date===day;}),cover=entries.find(function(e){return e.photos.length;}),weekday=parse(day).getDay();return h('button',{key:day,className:'calendar-day journal-day'+(selected===day?' selected':'')+(day===today()?' today':'')+(entries.length?' has-story':'')+(weekday===0?' sunday':weekday===6?' saturday':''),'aria-label':day+' 기록 '+entries.length+'개'+(entries.length?' · '+entries.map(function(e){return e.title;}).join(', '):''),'aria-pressed':selected===day,'aria-current':day===today()?'date':undefined,onClick:function(){choose(day);},onDoubleClick:function(){open(day);},onPointerDown:function(){clearTimeout(press.current);press.current=setTimeout(function(){choose(day);open(day);},550);},onPointerMove:function(){clearTimeout(press.current);},onPointerUp:function(){clearTimeout(press.current);},onPointerLeave:function(){clearTimeout(press.current);},onPointerCancel:function(){clearTimeout(press.current);}},h('span',{className:'journal-day-number'},Number(day.slice(8)),day===today()?h('i',{'aria-hidden':true}):null),cover?h('img',{className:'journal-day-thumb',src:cover.photos[0],alt:'',loading:'lazy'}):null,entries.length?h('span',{className:'journal-day-title'},entries[0].title):null,entries.length>1?h('small',{className:'journal-day-more'},'+'+(entries.length-1)):null);})),h('p',{className:'journal-calendar-hint'},'날짜를 누르면 그날의 이야기가 펼쳐져요.')),
   !term?h('section',{className:'journal-day-stories','aria-label':dateLabel(selected)+' 기록'},h('div',{className:'journal-section-heading'},h('div',null,h('p',{className:'eyebrow'},'A PAGE FROM OUR DAYS'),h('h2',null,dateLabel(selected))),h('span',null,daily.length+'개의 기록')),
    daily.length?daily.map(function(e){return h('article',{key:e.key,className:'journal-entry'},h('div',{className:'journal-entry-top'},h('span',null,e.automatic?'함께 쌓인 기억':e.source==='dates'?'함께 남긴 날':'우리의 기록'),h('button',{className:'journal-edit',onClick:function(){open(e.date,e);},'aria-label':e.title+' 기록 수정'},'수정'),h('button',{className:'journal-edit',onClick:function(){if(confirm('이 기록과 연결된 추억을 삭제할까요?'))props.update(function(d){deleteEntry(d,e.source,e.id);});},'aria-label':e.title+' 기록 삭제'},'삭제')),h('h3',null,e.title),photoGrid(e),e.memo?h('p',{className:'journal-body'},e.memo):h('p',{className:'journal-no-body'},e.photos.length?'사진 한 장이면 충분한 날.':'짧게 남겨도 선명한 하루.'),e.place?h('p',{className:'journal-place'},'⌖ '+e.place):null,e.recollections.length?h('details',{className:'journal-recollections'},h('summary',null,'그날 남겼던 회고'),e.recollections.map(function(r){return h('div',{key:r.who},h('strong',null,(props.data.settings||{})[r.who]||r.who),h('p',{className:'journal-body'},r.memo),r.photos.map(function(src,i){return h('img',{key:i,src:src,alt:'지난 회고 사진',loading:'lazy'});}));})):null,h(Voices,Object.assign({},props,{entry:e})));}) :h('div',{className:'journal-empty-day'},h('span',{'aria-hidden':true},'✎'),h('h3',null,'여기는 아직 빈 페이지예요.'),h('p',null,'아무것도 남기지 않은 날도 우리 시간이에요.'),h('button',{className:'btn',onClick:function(){open(selected);}},'이날 기록하기'))):null,
   form?h('div',{className:'editor-backdrop'},h('form',{className:'editor-sheet journal-editor',ref:dialog,role:'dialog','aria-modal':true,'aria-label':'하루 기록',onKeyDown:trap,onSubmit:function(ev){ev.preventDefault();if(lock.current||uploading.current)return;if(!valid(form.date)||!hasContent(form)){setError('사진 한 장이나 한 줄이면 충분해요. 날짜도 확인해주세요.');return;}if(form.editing&&!(props.data[form.source]||[]).some(function(e){return e.id===form.id;})){setError('이 기록이 변경되었어요. 창을 닫고 다시 열어주세요.');return;}lock.current=true;var entry=Object.assign({},form,{photos:form.photos.slice()});props.update(function(d){var saved=saveEntry(d,entry,props.member);if(saved&&entry.bucketId)completeWish(d,entry.bucketId,entry.source,saved);});setSelected(form.date);setMonth(form.date.slice(0,7));setQuery('');setForm(null);}},h('div',{className:'journal-editor-heading'},h('div',null,h('p',{className:'eyebrow'},'A DAY WORTH KEEPING'),h('h2',null,form.editing?'그날의 기록 수정':'사진 한 장, 한 줄이면 충분해요')),h('button',{type:'button',className:'journal-icon-button',disabled:busy,'aria-label':'기록 창 닫기',onClick:close},'×')),
    !form.editing?h('div',{className:'capture-prompts','aria-label':'가볍게 남길 주제'},['사진 한 장','오늘의 명장면','오늘 가장 웃겼던 말'].map(function(prompt){return h('button',{type:'button',key:prompt,className:form.prompt===prompt?'on':'',disabled:busy,'aria-pressed':form.prompt===prompt,onClick:function(){field('prompt',prompt);}},prompt);})):null,
    h('label',null,form.editing?'우리의 이야기':form.prompt,h('textarea',{rows:3,maxLength:10000,value:form.memo,disabled:busy,placeholder:form.prompt==='오늘 가장 웃겼던 말'?'아직도 생각나서 웃기는 그 말은?':form.prompt==='오늘의 명장면'?'오늘 다시 보고 싶은 딱 한 순간은?':'한 줄만 적어도, 사진만 골라도 좋아요.',onChange:function(ev){field('memo',ev.target.value);}})),
    h('details',{className:'capture-details',open:form.editing||undefined},h('summary',null,'날짜 · 제목 바꾸기 (선택)'),
     h('label',null,'기록할 날짜',h('input',{type:'date',required:true,value:form.date,disabled:busy,onChange:function(ev){field('date',ev.target.value);}})),
     h('label',null,'이날의 제목 (선택)',h('input',{maxLength:120,value:form.title,disabled:busy,placeholder:'비워두면 한 줄이 제목이 돼요',onChange:function(ev){field('title',ev.target.value);}}))),
    h('div',{className:'journal-photo-heading'},h('strong',null,'그날의 사진'),h('small',null,form.photos.length+' / 6')),
    form.photos.length?h('div',{className:'journal-photo-previews'},form.photos.map(function(src,i){return h('div',{key:src},h('img',{src:src,alt:'첨부 사진 '+(i+1)}),h('button',{type:'button',disabled:busy,'aria-label':'사진 '+(i+1)+' 첨부 취소',onClick:function(){field('photos',form.photos.filter(function(_,index){return index!==i;}));}},'×'));})):null,
    h('label',{className:'journal-photo-picker'},busy?'사진을 준비하고 있어요…':'+ 사진 추가',h('input',{type:'file',accept:'image/*',multiple:true,disabled:busy||form.photos.length>=6,onChange:addPhotos})),h('p',{className:'journal-editor-help'},'사진은 최대 6장, 한 장당 40MB까지. 용량은 자동으로 줄여요. 제목은 없어도 괜찮아요.'),error?h('p',{className:'journal-error',role:'alert'},error):null,
    h('div',{className:'journal-editor-footer'},h('button',{type:'button',className:'btn ghost',disabled:busy,onClick:close},'닫기'),h('button',{type:'submit',className:'btn',disabled:busy||!hasContent(form)},busy?'사진 준비 중…':'기록 저장')))):null,
   gallery?h('div',{className:'editor-backdrop journal-lightbox'},h('section',{ref:dialog,role:'dialog','aria-modal':true,'aria-label':gallery.title+' 사진 보기',className:'journal-lightbox-sheet',onKeyDown:trap},h('div',null,h('span',null,(gallery.index+1)+' / '+gallery.photos.length),h('button',{className:'journal-icon-button','aria-label':'사진 닫기',onClick:close},'×')),h('img',{src:gallery.photos[gallery.index],alt:gallery.title+' 사진 '+(gallery.index+1)}),h('div',{className:'journal-lightbox-nav'},h('button',{disabled:gallery.index===0,'aria-label':'이전 사진',onClick:function(){setGallery(Object.assign({},gallery,{index:gallery.index-1}));}},'‹'),h('p',null,gallery.title),h('button',{disabled:gallery.index===gallery.photos.length-1,'aria-label':'다음 사진',onClick:function(){setGallery(Object.assign({},gallery,{index:gallery.index+1}));}},'›')))):null);
 }
 window.FutariCalendar={Calendar:Calendar,Voices:Voices,addVoice:addVoice,completeWish:completeWish,hasContent:hasContent,deleteEntry:deleteEntry,journalRecords:journalRecords,saveEntry:saveEntry,pictures:pictures,occurs:occurs,events:events,records:records,save:save,review:review,valid:valid,today:today,shift:shift,types:TYPES,photo:photo};
})();
