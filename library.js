'use strict';
const catalog=$('#catalog');
let models=[],loaded=null,changing=false,checking=0,checkTimer,linkKey;
const titleFor=id=>'GPT-2 '+(models.find(m=>m.id===id)?.title||'Large');
function modelMenu(b){
 const options=models.filter(m=>m.installed).map(m=>{
  const item=button('loadModel','GPT-2 '+m.title,m.id);
  item.disabled=changing||!!running||!!job||m.id===loaded;
  if(m.id===loaded)item.className='chosen';
  const sub=document.createElement('small');sub.textContent=m.id===loaded?'Loaded':size(m);
  item.append(sub);return item
 });
 options.push(button('library','Model Library…'));showMenu(b,options)
}
const size=m=>(m.size/1e9).toFixed(2)+' GB';
function openLibrary(){
 catalog.showModal();drawLibrary();check()
}
$('#library').onclick=openLibrary;
$('#closeLibrary').onclick=()=>catalog.close();
$('#cancelLink').onclick=()=>$('#linkForm').hidden=true;
$('#linkForm').onsubmit=e=>{
 e.preventDefault();const path=$('#localPath').value.trim();
 if(path)manage('import',linkKey,path);
};
function drawLibrary(){
 if(!catalog.open)return;
 const cards=$('#cards');cards.replaceChildren();
 for(const m of models){
  const row=document.createElement('div');row.className='release';
  const active=m.id===loaded;
  const name=document.createElement('strong');
  name.textContent='GPT-2 '+m.title;
  const info=document.createElement('div'),meta=document.createElement('div');
  meta.className='spec';
  meta.textContent=m.release+' · '+Math.round(m.params/1e6)+'M · '+size(m);
  info.append(name,meta);
  const status=document.createElement('span');status.className='badge';
  status.textContent=active?'Loaded':m.installed?(m.verified?'Verified':'Installed'):'Not installed';
  if(active)status.classList.add('on');name.append(status);
  const details=document.createElement('details'),summary=document.createElement('summary'),path=document.createElement('p');
  summary.textContent=m.layers+' layers · '+m.heads+' heads'+(['gpt2','gpt2-medium'].includes(m.id)?' · Untested':'');
  path.textContent=(m.linked?'Linked · ':'')+m.path;
  details.append(summary,path);info.append(details);row.append(info);
  const actions=document.createElement('div');actions.className='actions';
  if(!active){
   const link=button('link','Import');link.disabled=changing||!!running||!!job;
   link.onclick=()=>{
    linkKey=m.id;$('#linkForm').hidden=false;
    $('#linkForm label').textContent='Link GPT-2 '+m.title+' folder';
    $('#localPath').value='';$('#localPath').placeholder=m.path;$('#localPath').focus()
   };
   const act=button('install',m.installed?'Load':'Download');act.disabled=link.disabled;
   act.dataset.key=m.id;
   act.onclick=()=>{
    if(m.installed)manage('load',m.id);
    else if(confirm('Download GPT-2 '+m.title+' ('+size(m)+') from ModelScope to '+m.path+'?'))manage('download',m.id)
   };
   actions.append(link,act)
  }
  row.append(actions);cards.append(row);
 }
 $('#linkForm button:last-child').disabled=changing;
}
function applyLibrary(s){
 const old=loaded,prior=changing;
 const redraw=JSON.stringify(s.models)!==JSON.stringify(models);
 models=s.models;changing=s.busy;
 if(!changing)loaded=s.model;
 $('#libraryStatus').textContent=s.error||s.detail||(loaded?titleFor(loaded)+' · Local CPU':'Import or download a model to start.');
 for(const b of $$('.model')){
  b.textContent=changing?'Loading…':loaded?titleFor(loaded):'Choose model';
  b.insertAdjacentHTML('beforeend',icon('down'));b.title=s.detail||'Switch local model';
 }
 if(prior!==changing||old!==loaded||redraw)drawLibrary();
 if(!changing&&s.error&&prior)notice(s.error);
 if(!changing&&old!==loaded){
  controls();drawInspector();
  if(loaded&&old)notice(titleFor(loaded)+' ready');
 }
}
async function manage(action,model,path){
 if(changing||running||job){notice('Wait for the current operation to finish');return}
 changing=true;ready=false;checking++;clearTimeout(checkTimer);controls();chatFooter();drawLibrary();
 $('#libraryStatus').textContent='Preparing '+titleFor(model)+'…';
 try{
  await post('models',{action,model,path});
  $('#linkForm').hidden=true;
 }catch(e){notice(e.message)}
 await check()
}
