'use strict';
const styles=['Dialogue','Playful','IRC','Interview','Q&A','Time Capsule'];
const starters=[
 'Tell me about the one photograph you wish you had never taken.',
 'A radio in 2019 just picked up a broadcast from 2026. What did the announcer say?',
 'Tell me about the strangest passenger on the last train home.',
 'You found a letter in your own handwriting dated tomorrow. Read it to me.',
 'I have five minutes before the world ends. Tell me the funniest story you know.',
 'A bookstore just opened that sells only books nobody has written yet. What did you buy?'
];
function surprise(){
 if(job||!window.canChat?.()||promptBox.value.trim())return;
 const q=starters[Math.floor(Math.random()*starters.length)];
 const c={...defaults(),id:crypto.randomUUID(),title:q.slice(0,55),pin:false,items:[],
          style:'Playful',length:'Detailed',draft:q};
 go(c);sendMessage();
}
const guideText=`<details class="help"><summary>参数说明 · Sampling guide</summary>
<p><b>Temperature</b> 调整概率的集中程度。低于 1 更偏向高分词，高于 1 更分散。温度太低也可能重复。</p>
<p><b>Top-K</b> 只留分数最高的 K 个候选。0 关闭，1 通常只剩最可能的那个。</p>
<p><b>Top-P</b> 在上一步剩余的候选中，从高到低保留到累计概率达到 P。1 关闭。最后重新归一化抽样。</p>
<p><b>Seed</b> 随机数起点。留空每次随机。相同输入、设置和运行环境下，固定它可以重现实验。</p>
<p><b>Repeat penalty</b> 降低本轮最近 192 个 Token 中出现过的词元分数。1 关闭。过高会影响正常用词。</p>
<p><b>No repeat N-gram</b> 禁止在最近 192 个输出中重复相同的 N 个连续 Token。0 关闭。可试 4，太小容易误伤。</p>
<p>Inspector 显示筛选后的抽样概率。Ġ 表示前导空格，Ċ 表示换行。Token 可能只是一个单词的一部分。</p></details>`;
function guide(){
 dialog.innerHTML='<h2>Sampling<button data-act="close" title="Close">'+icon('x')+'</button></h2>'+guideText;
 dialog.querySelector('details').open=true;dialog.showModal();
}
$('#learn').onclick=$('#guide').onclick=guide;
function chatSettings(){
 const c=state();
 dialog.innerHTML='<h2>Chat settings<button data-act="close" title="Close">'+icon('x')+'</button></h2>'+
 '<form id="chatSettings"><label>Use example replies<input name="examples" type="checkbox"></label>'+
 '<label>Reply length<select name="length"><option>Brief</option><option>Balanced</option><option>Detailed</option></select></label>'+
 '<label>Reply mode<select name="mode"><option>Auto</option><option>Fixed</option><option>Continuous</option></select></label>'+
 '<label id="budget">Token limit<input name="limit" type="number" min="1" max="256" required></label>'+
 '<p>Auto looks for a sentence break after 8, 40 or 64 tokens. Detailed encourages longer answers. Speaker changes can still end a turn early. Auto and Continuous cap at 192 tokens.</p></form>';
 const form=$('#chatSettings');
 form.elements.namedItem('length').value=c.length;
 form.elements.examples.checked=c.examples;form.elements.mode.value=c.mode;
 form.elements.limit.value=c.limit;
 form.elements.mode.onchange=()=>{$('#budget').hidden=form.elements.mode.value!=='Fixed'};
 form.elements.mode.onchange();
 for(const field of $$('#params input')){
  const label=field.parentElement.cloneNode(true),input=label.querySelector('input');
  input.name=field.id;input.removeAttribute('id');input.value=c[field.id]??'';
  if(input.name==='temp')input.type='range';
  form.append(label);
  if(input.type==='range'){
   const out=document.createElement('output');label.append(out);
   input.oninput=()=>out.textContent=(+input.value).toFixed(2);input.oninput()
  }
 }
 form.insertAdjacentHTML('beforeend',guideText+'<div class="actions"><button type="button" id="restore">Defaults</button><button>Apply</button></div>');
 $('#restore').onclick=()=>{
  const d=defaults();
  for(const el of form.elements)if(el.name){
   if(el.type==='checkbox')el.checked=d[el.name];else el.value=d[el.name]??'';
  }
  form.elements.temp.oninput();form.elements.mode.onchange();
 };
 form.onsubmit=e=>{
  e.preventDefault();
  for(const el of form.elements)if(el.name){
   c[el.name]=el.type==='checkbox'?el.checked:el.tagName==='SELECT'?el.value:el.value===''?null:+el.value;
  }
  save();controls();dialog.close()
 };
 dialog.showModal()
}
const traces=new WeakMap();
let selectedIndex=-1;
function record(target,event,source){
 if(event.event==='start'){
  traces.set(target,{...event,source:event.source??source,samples:[],n:0,seconds:0});
  if(target===state())selectedIndex=-1;
 }else{
  const t=traces.get(target);
  if(event.event==='done'){
   target.usage??={input:0,output:0};
   target.usage.input+=t.prompt;
   target.usage.output+=event.n;
  }
  Object.assign(t,{n:event.n,seconds:event.seconds,context:event.context,dropped:event.dropped,reason:event.reason});
  if(event.event==='token'){
   t.samples.push(event);
   if(t.samples.length>128)t.samples.shift()
  }
 }
 if(state()===target)drawInspector()
}
const stats=t=>t.n+' tokens · '+t.seconds.toFixed(1)+' s · '+(t.n/Math.max(.001,t.seconds)).toFixed(1)+' tok/s';
function drawInspector(){
 if($('#inspector').hidden)return;
 const t=traces.get(state()),view=$('#readout'),pieces=$('#pieces'),bars=$('#bars');
 const pen=$('canvas').getContext('2d');pen.clearRect(0,0,550,90);
 view.textContent='Generate text to inspect the last 128 tokens of this run.';
 pieces.replaceChildren();bars.replaceChildren();$('#source').textContent='';$('#pick').textContent='';
 if(!t)return;
 view.textContent=t.prompt+' in · '+t.n+' out · '+t.context+' / 1024 context\n'+stats(t)+'\nSeed '+t.seed+(t.omitted?' · '+t.omitted+' turns omitted':'')+(t.dropped?' · '+t.dropped+' outside':'');
 const total=state().usage;
 const model=models.find(m=>m.id===t.model);
 if(model)view.textContent=titleFor(model.id)+' · '+model.params.toLocaleString('en-US')+' params\n'+view.textContent;
 if(total)view.textContent+='\nTotal · '+total.input+' in / '+total.output+' out';
 $('#source').textContent=t.source;
 const points=t.samples.map((s,i)=>i?1/Math.max(.001,s.seconds-t.samples[i-1].seconds):0);
 const max=Math.max(1,...points);
 pen.strokeStyle='#b8a6fb';pen.lineWidth=3;pen.beginPath();
 points.forEach((v,i)=>pen.lineTo(i*550/Math.max(1,points.length-1),86-v*79/max));pen.stroke();
 const selected=t.samples.find(x=>x.n===selectedIndex)||t.samples.at(-1);
 if(!selected)return;
 for(const sample of t.samples){
  const b=document.createElement('button');b.textContent=sample.piece;
  b.title='#'+sample.token+' · '+(100*sample.probability).toFixed(2)+'%';
  b.style.backgroundColor='rgba(180,158,255,'+(.07+.25*sample.probability)+')';
  b.classList.toggle('picked',sample===selected);
  b.onclick=()=>{selectedIndex=selectedIndex===sample.n?-1:sample.n;drawInspector()};pieces.append(b)
 }
 if(selected===t.samples.at(-1))pieces.scrollTop=pieces.scrollHeight;
 $('#pick').textContent='Step '+selected.n+' · '+selected.piece+' · '+(selected.probability*100).toFixed(2)+'%';
 for(const [name,p] of selected.candidates){
  const row=document.createElement('div'),label=document.createElement('span');
  label.textContent=name;row.append(label,(p*100).toFixed(2)+'%');
  row.style.setProperty('--share',p*100+'%');bars.append(row);
 }
}
window.drawInspector=drawInspector;
function toggleInspector(){
 $('#inspector').hidden=!$('#inspector').hidden;
 $('#inspect').setAttribute('aria-expanded',String(!$('#inspector').hidden));selectedIndex=-1;
 drawInspector();resize()
}
$('#inspect').onclick=$('#hideInspector').onclick=toggleInspector;
function chatFooter(){
 $('#replyInfo')?.remove();
 if(!current?.items.length)return;
 const box=document.createElement('div');box.id='replyInfo';
 const t=traces.get(current),busy=job?.target===current;
 const summary=document.createElement('span');
 summary.textContent=busy?(t?stats(t):'Reading context…'):current.status||'';
 box.append(summary);
 if(!busy){
  const b=button('retry','Regenerate');b.disabled=!!job||!window.canChat?.();box.append(b);
  if(current.items.at(-1)&&!(current.preview>=current.items.length)){
   const more=button('continue','Continue');more.disabled=b.disabled;box.append(more);
  }
 }
 $('#messages').append(box)
}
window.chatFooter=chatFooter;
function stopJob(){
 if(!job||job.cancel)return;
 const task=job;task.cancel=true;controls();
 post('stop',{id:task.id}).catch(()=>task.controller.abort());
 setTimeout(()=>{if(job===task)task.controller.abort()},3000)
}
async function sendMessage(retry=false,extend=false){
 if(job){if(job.target===current)stopJob();return}
 if(!window.canChat?.())return;
 const q=promptBox.value.trim();
 if(!retry&&!q)return;
 if(!current){
  data.home.draft='';
  current={...data.home,id:crypto.randomUUID(),title:q.slice(0,55),pin:false,items:[]};
  data.home.draft='';
 }
 const c=current;
 const previous=retry?c.items.at(-1):'';
 const previousAuthor=c.authors?.[c.items.length-1]||'GPT-2 Large';
 if(retry)c.items[c.items.length-1]=extend?previous:'';
 else{c.items.push(q,'');c.draft=''}
 c.authors??={};
 c.authors[c.items.length-1]=extend&&previousAuthor!==titleFor(loaded)?previousAuthor+' → '+titleFor(loaded):titleFor(loaded);
 const task=job={id:crypto.randomUUID(),controller:new AbortController(),target:c,cancel:false};
 const {style,examples,mode,temp,k,p,seed,limit,penalty,ngram}=c;
 const request={messages:c.items.slice(0,-1),continuation:extend?previous:'',length:c.length,style,examples,mode,temp,k,p,seed,limit,penalty,ngram,id:task.id,inspect:true};
 traces.delete(c);c.status='Interrupted';data.chats=[c,...data.chats.filter(x=>x!==c)];
 save();render();promptBox.focus();
 try{
  await consume(task,request,event=>{
   record(c,event);
   if(event.event==='token'){
    c.items[c.items.length-1]=(c.items.at(-1)+event.text).trimStart();
    if(event.n%12===0)save()
   }
   if(event.event==='done'){
    c.items[c.items.length-1]=c.items.at(-1).trimEnd();
    c.status=event.reason+' · '+stats(event);
    if(extend&&c.items.at(-1)===previous)c.status='No continuation. Try another seed.';
    if(!c.items.at(-1))c.status=event.reason+' · No reply. Try a different seed or format.';
   }
   if(c===current&&!lab){
    const t=$('#thread'),follow=t.scrollHeight-t.scrollTop-t.clientHeight<70;
    const last=Array.from($$('#messages .msg')).at(-1);
    if(last)last.textContent=c.items.at(-1);
    chatFooter();if(follow)t.scrollTop=t.scrollHeight
   }
  });
 }catch(e){
  c.status=task.cancel?'Stopped':e.message;
  if(!retry&&!c.items.at(-1)&&!c.draft&&!task.cancel)c.draft=q;
 }finally{
  if(!c.items.at(-1)&&previous)c.items[c.items.length-1]=previous;
  if(retry&&c.items.at(-1)===previous&&previous)c.authors[c.items.length-1]=previousAuthor;
  if(retry&&c.preview===c.items.length&&c.items.at(-1)!==previous)c.preview-=2;
  job=null;save();controls();
  if(current===c&&!lab){promptBox.value=c.draft||'';resize();thread()}else chatFooter();
 }
}
window.addEventListener('pagehide',()=>{if(job)post('stop',{id:job.id},{keepalive:true}).catch(()=>{})});
