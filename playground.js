'use strict';
const draft=data.lab;
for(const [key,value] of Object.entries({mode:'Auto',limit:128,k:40,p:1,seed:null,penalty:1,ngram:0})){
 if(draft[key]===undefined)draft[key]=value;
}
draft.model=2;
const hints={
 Auto:'Finish at a sentence or paragraph break after 64 tokens. Maximum 192.',
 Fixed:'Set a token limit from 1 to 4,096. The model may end the text earlier.',
 Continuous:'Keep writing until stopped, end of text or a repetition loop. Older context rolls off.'
};
let running=null,ready=false,counter=0,countTimer;
const online=location.protocol==='http:';
const runButton=$('[data-act=run]');
const result=$('#result');
window.canChat=()=>ready&&!running;
const presetPicker=$('#preset');
const sameSampling=s=>samplingKeys.every(k=>s[k]===draft[k]);
function rememberCustom(){
 data.customSampling=samplingOf(draft);
 draft.preset='Custom';
 presetPicker.value='Custom';
}
presetPicker.onchange=()=>{
 const name=presetPicker.value;
 Object.assign(draft,name==='Default'?data.sampling:name==='Custom'?data.customSampling:presets[name]);
 draft.preset=name;
 if(name==='Custom')toggleParams(true);
 controls();save()
};
$('#setDefault').onclick=()=>{
 for(const input of $$('#params input'))if(!input.reportValidity())return;
 data.sampling=samplingOf(draft);
 Object.assign(data.home,data.sampling);
 draft.preset='Default';
 syncLab();
 if(save())notice('Default saved for new chats and Playground');
};
function syncLab(){
 const busy=!!running;
 presetPicker.disabled=$('#setDefault').disabled=busy;
 const name=draft.preset;
 presetPicker.value=name==='Custom'?'Custom':presets[name]&&sameSampling(presets[name])?name:sameSampling(data.sampling)?'Default':'Custom';
 for(const b of $$('[data-mode]')){
  b.disabled=busy;
  b.setAttribute('aria-pressed',String(b.dataset.mode===draft.mode));
 }
 $('#explain').textContent=hints[draft.mode];
 $('#length').hidden=draft.mode!=='Fixed';
 for(const input of $$('#lab input')){
  input.disabled=busy;
  if(document.activeElement!==input)input.value=draft[input.id]??'';
 }
 passage.readOnly=busy;
 $('#lab .temp').disabled=busy;
 $('#again').disabled=!ready||busy||!!job||draft.undo===null;
 $('[data-act=undo]').disabled=busy||draft.undo===null;
 $('[data-act=reset]').disabled=busy||!draft.text;
 $('#copy').disabled=!draft.text;
 runButton.textContent=busy?(running.cancel?'Stopping…':'Stop'):draft.undo!==null?'Continue':'Generate';
 runButton.disabled=busy?running.cancel:!ready||!!job;
}
window.syncLab=syncLab;
function showCount(context,dropped){
 $('#count').textContent=context+' / 1024 context'+(dropped?' · '+dropped+' outside':'');
}
async function post(path,body,options={}){
 const response=await fetch('/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),...options});
 if(!response.ok)throw Error((await response.json()).error||'Request failed');
 return response;
}
async function consume(task,request,update){
 request.model=loaded;
 const response=await post('generate',request,{signal:task.controller.signal});
 const reader=response.body.pipeThrough(new TextDecoderStream()).getReader();
 let pending='',finished=false;
 for(;;){
  const {value,done}=await reader.read();
  if(done)break;
  const lines=(pending+value).split('\n');pending=lines.pop();
  for(const line of lines)if(line){
   const event=JSON.parse(line);
   if(event.event==='error')throw Error(event.error);
   if(event.event==='start'&&task.cancel)post('stop',{id:task.id}).catch(()=>task.controller.abort());
   update(event);
   if(event.event==='done')finished=true;
  }
 }
 if(!finished)throw Error('Stream interrupted');
}
function resetStats(){
 result.textContent=$('#speed').textContent=$('#usedSeed').textContent=$('#count').textContent='';
 const seq=++counter;
 clearTimeout(countTimer);
 if(!ready){
  if(!online)result.textContent='Open Time Capsule.cmd to start the local model.';
  return;
 }
 countTimer=setTimeout(async()=>{
  try{
   const {count}=await (await post('count',{text:draft.text})).json();
   if(seq===counter)showCount(Math.min(count,1024),Math.max(0,count-1024));
  }catch(e){if(seq===counter)$('#count').textContent='Count unavailable'}
 },300);
}
async function check(){
 const seq=++checking;
 clearTimeout(checkTimer);
 let label='Offline',was=ready;
 try{
  if(!online)throw Error('Open Time Capsule.cmd to start the local model.');
  const status=await (await fetch('/status',{signal:AbortSignal.timeout(5000)})).json();
  if(seq!==checking)return;
  if(status.service!=='time-capsule-3')throw Error('Restart the local service.');
  if(status.state==='Error')throw Error(status.error);
  ready=status.state==='Ready';
  label=ready?'Local CPU':status.busy?'Loading…':'No model';
  applyLibrary(status);
  if(!status.busy&&status.error&&!catalog.open&&!ready)result.textContent=status.error;
  if(!was&&ready)resetStats();
 }catch(e){
  if(seq!==checking)return;
  ready=false;
  $('#libraryStatus').textContent=e.message;
  result.textContent=online?'Start Time Capsule.cmd or check the console. '+e.message:e.message;
 }
 $('#runtime span').textContent=label;
 $('#runtime').classList.toggle('offline',!ready);
 $('#chatState span').textContent=label;
 $('#chatState').classList.toggle('offline',!ready);
 $('#chatState').title=ready?titleFor(loaded)+' · CPU FP32':result.textContent;
 if(was!==ready){controls();chatFooter()}
 if(online)checkTimer=setTimeout(check,changing?500:ready?6000:1500);
}
function stopLab(){
 if(!running||running.cancel)return;
 const task=running;
 task.cancel=true;syncLab();
 post('stop',{id:task.id}).catch(()=>task.controller.abort());
 // A request can still be in transit when Stop is pressed.
 setTimeout(()=>{if(running===task)task.controller.abort()},2500);
}
async function runLab(regenerate=false){
 if(running){stopLab();return}
 if(!ready||job)return;
 for(const input of $$('#lab input')){
  if(input.id==='limit'&&draft.mode!=='Fixed')continue;
  if(!input.checkValidity()){
   if(input.id!=='limit')toggleParams(true);
   input.reportValidity();return;
  }
 }
 const original=regenerate?draft.undo:draft.text;
 const task=running={id:crypto.randomUUID(),controller:new AbortController(),cancel:false};
 const {mode,temp,k,p,limit,seed,penalty,ngram}=draft;
 const request={text:original,mode,temp,k,p,limit,seed,penalty,ngram,id:task.id,inspect:true};
 counter++;clearTimeout(countTimer);
 controls();chatFooter();result.textContent='Reading context…';$('#speed').textContent=$('#usedSeed').textContent='';
 let started=false;
 function update(event){
  record(draft,event,original);
  showCount(event.context,event.dropped);
  if(event.event==='start'){
   $('#usedSeed').textContent='Seed '+event.seed;
   return;
  }
  const {n,seconds}=event;
  $('#speed').textContent=n+' tokens · '+seconds.toFixed(1)+' s · '+(n/Math.max(seconds,.001)).toFixed(2)+' tok/s';
  if(event.event==='done'){
   result.textContent=event.reason+(event.partial_bytes?' · Incomplete UTF-8 character omitted':'');
   return;
  }
  if(!started){
   started=true;draft.undo=original;draft.text=original;
   result.textContent='Generating…';
  }
  const follow=passage.scrollHeight-passage.scrollTop-passage.clientHeight<60||n===1;
  draft.text+=event.text;passage.value=draft.text;
  if(n===1)syncLab();
  if(follow)passage.scrollTop=passage.scrollHeight;
  if(n%16===0)save();
 }
 try{
  await consume(task,request,update);
 }catch(e){
  task.controller.abort();
  result.textContent=task.cancel?'Stopped':e.message;
 }finally{
  running=null;save();controls();chatFooter();
 }
}
function toggleParams(open){
 $('#params').hidden=!open;
 $('#tune').setAttribute('aria-expanded',String(open));
}
$('#tune').onclick=()=>toggleParams($('#params').hidden);
$('#again').onclick=()=>runLab(true);
$('#copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(draft.text);notice('Copied')}
 catch{passage.select();notice('Press Ctrl+C to copy')}
};
for(const b of $$('[data-mode]'))b.onclick=()=>{draft.mode=b.dataset.mode;syncLab();save()};
for(const input of $$('#lab input')){
 input.oninput=()=>{
  if(!input.validity.valid)return;
  draft[input.id]=input.value===''?null:input.valueAsNumber;
  if(input.id!=='limit')rememberCustom();
  if(input.id==='temp')controls();
  save();
 };
}
window.addEventListener('pagehide',()=>{
 if(running)post('stop',{id:running.id},{keepalive:true}).catch(()=>{});
});
window.addEventListener('hashchange',()=>{
 const next=location.hash==='#playground';
 if(next!==lab){lab=next;render()}
});
if(location.hash==='#playground'){lab=true;render()}
controls();check();
