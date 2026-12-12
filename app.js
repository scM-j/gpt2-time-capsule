'use strict';
const $=s=>document.querySelector(s), $$=s=>document.querySelectorAll(s);
if(location.port==='18743'){
 document.body.classList.add('desktop');
 $('#windowBar').hidden=false;
}
const paths={
 layers:'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
 panel:'M3 4h18v16H3z M10 4v16',
 edit:'M11 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-5 M10 11l8-8 3 3-8 8-4 1z',
 terminal:'M4 5l7 7-7 7 M12 19h9',
 settings:'M10 2h4l1 3 3 1 2 0 2 4-2 2 0 2 1 2-3 4-3-1-1 3h-4l-1-3-3 1-3-4 1-3-2-3 2-4 3 0 2-1z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 more:'M5 12h.5M12 12h.5M19 12h.5',down:'M6 9l6 6 6-6',
 up:'M12 20V4m-7 7 7-7 7 7',stop:'M6 6h12v12H6z',
 sliders:'M4 7h5m4 0h7M9 5h4v4H9zM4 17h9m4 0h3m-7-2h4v4h-4z',
 pin:'M14 3l7 7-3 1-5 5-1 4-8-8 4-1 5-5z M8 16l-5 5',x:'M5 5l14 14M5 19L19 5'
};
function icon(name){return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(name==='stop'?'currentColor':'none')+'" stroke="currentColor" stroke-width="'+(name==='more'?3:1.7)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'}
$$('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const letters=['M0 0H82V19H21V67H61V51H43V33H82V86H0Z','M94 0H176V55H115V86H94ZM115 19V36H155V19Z','M188 0H270V20H240V86H218V20H188Z','M282 34H321V53H282Z','M334 0H416V53H355V67H416V86H334V34H395V19H334Z','M428 67H449V86H428Z'];
$('#word').innerHTML=letters.map((d,i)=>'<path d="'+d+'" transform="translate(0 10)" fill="'+(i<3?'#797980':'#7164a2')+'"/><path fill-rule="evenodd" d="'+d+'" fill="'+(i<3?'#e8e7ea':'#bba9ff')+'"/>').join('');
const presets={
 Original:{temp:.8,k:40,p:1,seed:null,penalty:1,ngram:0},
 Balanced:{temp:.82,k:40,p:.92,seed:null,penalty:1.10,ngram:6},
 Creative:{temp:1.05,k:70,p:.97,seed:null,penalty:1.08,ngram:5},
 Storytelling:{temp:.85,k:50,p:.94,seed:null,penalty:1.12,ngram:6},
 'Anti-loop':{temp:.95,k:50,p:.95,seed:null,penalty:1.15,ngram:4}
};
const samplingKeys=Object.keys(presets.Original);
const samplingOf=s=>Object.fromEntries(samplingKeys.map(k=>[k,s[k]===undefined?presets.Balanced[k]:s[k]]));
const defaults=()=>({model:2,...(data?.sampling||presets.Balanced),style:'Dialogue',examples:true,mode:'Auto',limit:128,length:'Balanced'});
const key='time-capsule.preview.1',fresh=()=>({
 chats:[],
 lab:{...defaults(),text:'',undo:null},home:defaults(),motion:true,enter:true,showHints:true
});
let data;
try{data=JSON.parse(localStorage.getItem(key))}catch{}
data??=fresh();
// First launch after upgrading: preserve the saved Playground tuning.
const migrating=!data.sampling;
if(migrating){
 data.sampling=samplingOf(data.lab);
 Object.assign(data.home,data.sampling);
 data.customSampling={...data.sampling};
}
for(const c of [data.home,...data.chats]){
 if(!c.style&&c.items)c.preview=c.items.length;
 Object.assign(c,{...defaults(),...c,model:2});
}

let current=null,lab=false,job=null,alertTimer,anchor,folded=innerWidth<=760;
const popup=$('#popup'),dialog=$('#dialog'),promptBox=$('#prompt'),passage=$('#passage');
function notice(text){$('#notice').textContent=text;clearTimeout(alertTimer);alertTimer=setTimeout(()=>$('#notice').textContent='',2500)}
function save(){try{localStorage.setItem(key,JSON.stringify(data));return true}catch{notice('Storage unavailable · changes kept in this tab only')}}
if(migrating)save();
const state=()=>lab?data.lab:current||data.home;
function button(action,label,id=''){const b=document.createElement('button');b.dataset.act=action;b.dataset.id=id;b.textContent=label;return b}
function historyList(){
 const list=$('#history');list.replaceChildren();
 for(const pin of [true,false]){
  const chats=data.chats.filter(c=>c.pin===pin);
  if(!chats.length)continue;
  const h=document.createElement('h3');h.innerHTML=pin?icon('pin')+'Pinned':'Recent';list.append(h);
  for(const c of chats){
   const row=document.createElement('div');row.className='row'+(!lab&&c===current?' selected':'');
   const b=button('open','',c.id),span=document.createElement('span');span.textContent=c.title;b.title=c.title;b.append(span);
   const more=button('more','',c.id);more.innerHTML=icon('more');more.title='Manage '+c.title;
   row.append(b,more);list.append(row);
  }
 }
}
function controls(){
 $('#lab .temp').innerHTML=icon('sliders')+data.lab.temp.toFixed(2);
 $('#lab .temp').title='Temperature';
 $('#format').textContent=(current||data.home).style;
 $('#format').insertAdjacentHTML('beforeend',icon('down'));
 $('#chat .temp').innerHTML=icon('sliders')+(current||data.home).temp.toFixed(2);
 $('#chat .temp').title='Sampling & reply length';
 const stop=job?.target===current&&!!current;
 const send=$('#send');send.innerHTML=icon(stop?'stop':'up');send.title=stop?'Stop':'Send';
 send.disabled=stop?job.cancel:!!job||!window.canChat?.()||!promptBox.value.trim();
 $('#format').disabled=$('#chat .temp').disabled=stop;
 $('#surprise').disabled=!!job||!window.canChat?.()||!!promptBox.value.trim();
 window.syncLab?.();
}
function resize(){
 promptBox.style.height='auto';promptBox.style.height=promptBox.scrollHeight+'px';
 $('#chat').style.setProperty('--reserve',($('#dock').offsetHeight+16)+'px');
}
function thread(){
 const m=$('#messages');m.replaceChildren();
 current?.items.forEach((text,n)=>{
  if(n%2){let h=document.createElement('div');h.className='author';h.textContent=n<current.preview?'GPT-2 · old demo':(current.authors?.[n]||'GPT-2 Large');m.append(h)}
  let p=document.createElement('div');p.className='msg'+(n%2?'':' user');p.textContent=text;m.append(p);
 });
 window.chatFooter?.();
 $('#thread').scrollTop=$('#thread').scrollHeight;
}
function render(){
 document.body.classList.toggle('fold',folded);
 document.body.classList.toggle('no-motion',!data.motion);
 $('header small').textContent='PyTorch · FP32';
 $('#title').textContent=lab?'Text completion':current?.title||'New chat';
 $('#lab').hidden=!lab;$('#chat').hidden=lab;
 $('#chat').classList.toggle('active',!!current);
 $('[data-act=new]').classList.toggle('selected',!lab&&!current);
 $('[data-act=lab]').classList.toggle('selected',lab);
 $$('.hints').forEach(e=>e.hidden=!data.showHints);
 $('#chat .hints span:last-child kbd').textContent=data.enter?'Enter':'Ctrl Enter';
 promptBox.value=(current||data.home).draft||'';passage.value=data.lab.text;
 historyList();controls();resize();thread();window.drawInspector?.();
}
function go(c,isLab=false){location.hash=isLab?'playground':'chat';current=c;lab=isLab;if(innerWidth<=760)folded=true;render();(lab?passage:promptBox).focus()}
function showMenu(b,items){
 anchor=b;popup.replaceChildren(...items);popup.hidden=false;
 const r=b.getBoundingClientRect(),w=popup.offsetWidth,h=popup.offsetHeight;
 popup.style.left=Math.max(6,Math.min(innerWidth-w-6,r.right-w))+'px';
 popup.style.top=Math.max(4,r.top>h+10?r.top-h-7:Math.min(innerHeight-h-4,r.bottom+7))+'px';
}
function temperature(b){
 const section=document.createElement('section');section.style.position='static';section.className='range';
 section.innerHTML='<div>Temperature <output></output></div><input aria-label="Temperature" type="range" min=".1" max="1.5" step=".01"><div>Focused<span>Creative</span></div>';
 let input=section.querySelector('input'),out=section.querySelector('output');
 out.textContent=input.value=state().temp.toFixed(2);
 input.oninput=()=>{state().temp=+input.value;out.textContent=state().temp.toFixed(2);rememberCustom();save();controls()};
 showMenu(b,[section,button('defaultTemp','Reset to '+data.sampling.temp.toFixed(2))]);input.focus();
}
function modal(kind,c){
 const settings=kind==='settings';
 dialog.innerHTML='<h2>'+(settings?'Settings':kind==='rename'?'Rename chat':'Delete chat?')+'<button data-act="close" title="Close">'+icon('x')+'</button></h2>';
 if(settings){
  for(const [k,t] of [['enter','Send with Enter'],['motion','Interface animations'],['showHints','Keyboard hints']]){
   const l=document.createElement('label');l.textContent=t;const i=document.createElement('input');i.type='checkbox';i.checked=data[k];i.onchange=()=>{data[k]=i.checked;save();render()};l.append(i);dialog.append(l)
  }
  dialog.insertAdjacentHTML('beforeend','<p>GPT-2 Time Capsule · 0.4.0</p><p>Chats, drafts and presets are saved locally. Use a JSON backup to move them between the browser and desktop.</p>');
  transferButtons();
 }else{
  const el=document.createElement(kind==='rename'?'input':'p');if(kind==='rename'){el.type='text';el.maxLength=90;el.value=c.title}else el.textContent='Remove “'+c.title+'” from this browser?';
  const actions=document.createElement('div');actions.className='actions';
  const ok=button('confirm',kind==='rename'?'Save':'Delete');
  ok.onclick=()=>{
   if(kind==='rename'){if(!el.value.trim())return;c.title=el.value.trim()}
   else{if(job?.target===c)stopJob();data.chats=data.chats.filter(x=>x!==c);if(current===c)current=null}
   save();dialog.close();render()
  };
  el.onkeydown=e=>{if(e.key==='Enter')ok.click()};actions.append(button('close','Cancel'),ok);dialog.append(el,actions)
 }
 dialog.showModal();dialog.querySelector('input[type=text]')?.select()
}

function commands(){showMenu(promptBox,[button('format','/format   ·   Conversation style'),button('sampling','/sampling   ·   Reply settings'),button('new','/new   ·   New chat')])}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');
 if(!b&&popup.contains(e.target))return;
 const toggle=!popup.hidden&&anchor===b;
 popup.hidden=true;
 if(!b||toggle)return;
 const {act,id}=b.dataset,c=data.chats.find(x=>x.id===id);
 const trigger=popup.contains(b)?$('#chat .'+act)||promptBox:b;
 switch(act){
 case 'model':modelMenu(b);break;
 case 'loadModel':manage('load',id);break;
 case 'library':openLibrary();break;
 case 'new':go(null);break;
 case 'sidebar':folded=!folded;render();break;
 case 'lab':go(current,true);break;
 case 'open':go(c);break;
 case 'more':showMenu(b,[button('pin',c.pin?'Unpin':'Pin',id),button('rename','Rename',id),button('delete','Delete',id)]);break;
 case 'pin':c.pin=!c.pin;save();historyList();break;
 case 'rename':case 'delete':case 'settings':modal(act,c);break;
 case 'close':dialog.close();break;
 case 'format':showMenu($('#format'),styles.map(name=>{const item=button('style',name,name);if(name===state().style)item.className='chosen';return item}));break;
 case 'style':state().style=id;controls();save();break;
 case 'sampling':chatSettings();break;
 case 'retry':sendMessage(true);break;
 case 'continue':sendMessage(true,true);break;
 case 'surprise':surprise();break;
 case 'temp':temperature(trigger);break;
 case 'defaultTemp':state().temp=data.sampling.temp;rememberCustom();controls();save();break;
 case 'send':sendMessage();break;
 case 'run':runLab();break;
 case 'undo':case 'reset':data.lab.text=act==='reset'?'':data.lab.undo;data.lab.undo=null;save();render();resetStats();break
 }
});
promptBox.oninput=()=>{state().draft=promptBox.value;resize();controls();save()};
passage.oninput=()=>{data.lab.text=passage.value;data.lab.undo=null;controls();save();resetStats()};
document.addEventListener('keydown',e=>{
 if(dialog.open||$('#catalog').open||e.isComposing)return;
 if(e.key==='Escape'){if(!popup.hidden)popup.hidden=true;else if(lab)stopLab();else if(job?.target===state())stopJob();return}
 if(e.altKey&&e.key.toLowerCase()==='n'){e.preventDefault();popup.hidden=true;go(null);return}
 if(e.target===promptBox&&e.key==='/'&&!promptBox.value){e.preventDefault();commands();popup.firstChild.focus();return}
 if(e.key==='Enter'&&!e.shiftKey){
  if(e.target===promptBox&&(data.enter||e.ctrlKey)){e.preventDefault();popup.hidden=true;if(!job)sendMessage()}
  if(e.target===passage&&e.ctrlKey){e.preventDefault();if(!passage.readOnly)runLab()}
 }
});
window.addEventListener('resize',()=>{popup.hidden=true;resize()});
window.addEventListener('pagehide',save);
render();





function transferButtons(){
 const row=document.createElement('div');row.className='actions transfer';
 const backup=button('exportData','Export JSON'),restore=button('importData','Import JSON');
 const file=document.createElement('input');file.type='file';file.accept='.json';file.hidden=true;
 const note=document.createElement('p');note.setAttribute('role','status');
 row.append(backup,restore,file);dialog.append(row,note);
 restore.disabled=!!job||!!running;
 backup.onclick=()=>{
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([JSON.stringify({format:'capsule-1',data})],{type:'application/json'}));
  link.download='Time-Capsule-'+new Date().toISOString().slice(0,10)+'.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 };
 restore.onclick=()=>file.click();
 file.onchange=async()=>{
  try{
   const f=file.files[0];if(!f)return;
   if(f.size>8*1024*1024)throw Error('File too large');
   const {format,data:incoming}=JSON.parse(await f.text());
   const valid=t=>typeof t==='string';
   if(format!=='capsule-1'||!Array.isArray(incoming.chats)||!valid(incoming.lab.text))throw Error('Invalid backup');
   for(const c of [incoming.lab,incoming.home,...incoming.chats,incoming.sampling,incoming.customSampling]){
    for(const k of samplingKeys)if(!(k==='seed'&&c[k]===null)&&!Number.isFinite(c[k]))throw Error('Invalid sampling values')
   }
   if(!incoming.chats.every(c=>valid(c.id)&&valid(c.title)&&Array.isArray(c.items)&&c.items.length%2===0&&c.items.every(valid)))throw Error('Invalid chat data');
   if(!confirm('Restore '+incoming.chats.length+' chats, drafts and settings? Current data will be replaced. Export a backup first if needed.'))return;
   localStorage.setItem(key,JSON.stringify(incoming));data=incoming;location.reload()
  }catch(error){note.textContent='Could not import. '+error.message}
  finally{file.value=''}
 }
}
