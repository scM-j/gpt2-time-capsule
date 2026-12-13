'use strict';
const {app,BrowserWindow,Menu,dialog,session,nativeTheme}=require('electron');
const path=require('node:path'),fs=require('node:fs'),crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const title='GPT-2 Time Capsule',origin='http://127.0.0.1:18743';
const home=process.env.CAPSULE_HOME||(
 fs.existsSync('E:\\GPT-2 Time Capsule\\models')?'E:\\GPT-2 Time Capsule':path.join(process.env.LOCALAPPDATA,'Time Capsule Data'));
const profile=path.join(home,'desktop-profile');
for(const folder of [profile,path.join(home,'tmp')])fs.mkdirSync(folder,{recursive:true});
app.setPath('userData',profile);
app.setPath('sessionData',profile);
app.setPath('temp',path.join(home,'tmp'));
app.setAppUserModelId('TimeCapsule.GPT2');
const secret=crypto.randomBytes(32).toString('hex');
let win,backend,quitting=false,failed=false;
function log(s){fs.appendFileSync(path.join(home,'desktop.log'),new Date().toISOString()+' '+s+'\n')}
function fail(error){
 if(quitting||failed)return;
 failed=true;log(String(error));
 dialog.showErrorBox(title,'The local service stopped. Close other desktop copies and reopen the app.\n'+error+'\n\n'+path.join(home,'desktop.log'));
 app.quit()
}
function start(){
 nativeTheme.themeSource='dark';
 Menu.setApplicationMenu(null);
 session.defaultSession.setPermissionRequestHandler((wc,permission,answer)=>answer(false));
 session.defaultSession.webRequest.onBeforeSendHeaders({urls:[origin+'/*']},(d,cb)=>{
  d.requestHeaders['X-Capsule']=secret;
  cb({requestHeaders:d.requestHeaders})
 });
 session.defaultSession.on('will-download',(_,item)=>{
  item.setSaveDialogOptions({title:'Export Time Capsule data',defaultPath:path.join(app.getPath('documents'),item.getFilename())})
 });
 win=new BrowserWindow({width:1350,height:880,minWidth:860,minHeight:580,backgroundColor:'#101012',
  title,icon:path.join(__dirname,'capsule.ico'),show:false,autoHideMenuBar:true,
  titleBarStyle:'hidden',titleBarOverlay:{color:'#101012',symbolColor:'#ceced6',height:34},
  webPreferences:{sandbox:true,nodeIntegration:false,contextIsolation:true,devTools:false,spellcheck:false}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',(event,url)=>{if(new URL(url).origin!==origin)event.preventDefault()});
 win.webContents.on('before-input-event',(event,key)=>{
  if(key.type==='keyDown'&&key.control&&key.key.toLowerCase()==='n'){
   event.preventDefault();win.webContents.sendInputEvent({type:'keyDown',keyCode:'N',modifiers:['alt']})
  }
 });
 win.once('ready-to-show',()=>win.show());
 win.on('closed',()=>app.quit());
 const runtime=process.env.CAPSULE_PYTHON || path.join(process.resourcesPath,'runtime','python.exe');
 backend=spawn(runtime,['-B','-u','-X','faulthandler',path.join(__dirname,'server.py'),'--desktop','--no-browser'],
   {cwd:__dirname,windowsHide:true,stdio:['pipe','pipe','pipe'],env:{...process.env,
    CAPSULE_HOME:home,CAPSULE_SESSION:secret,PYTHONUTF8:'1',PYTHONIOENCODING:'utf-8',
    TMP:path.join(home,'tmp'),TEMP:path.join(home,'tmp')}});
 backend.on('error',fail);
 backend.on('exit',code=>{log('service exited '+code);if(!quitting)fail('Exit '+code)});
 backend.stderr.on('data',b=>log(b.toString().slice(0,1500)));
 const lines=require('node:readline').createInterface({input:backend.stdout});
 const startup=setTimeout(()=>fail('Service startup timeout'),30000);
 lines.on('line',line=>{
  if(line.startsWith(origin+'/')){
   clearTimeout(startup);
   win.loadURL(origin+'/#chat').catch(fail);
  }else log(line);
 });
}
if(!app.requestSingleInstanceLock()){app.quit()}
else{
 app.on('second-instance',()=>{if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.show();win.focus()}});
 app.on('before-quit',()=>{
  quitting=true;
  if(backend&&backend.exitCode===null){
   backend.kill()
  }
 });
 app.whenReady().then(start).catch(fail)
}
