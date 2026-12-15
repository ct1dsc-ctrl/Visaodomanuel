import {difference,shouldRequestScene} from './motion.js';
import {createQuietPeriod} from './quiet.js';
const quiet=createQuietPeriod();
const $=id=>document.getElementById(id), video=$('preview'), start=$('start'), stop=$('stop'), status=$('status'), desc=$('description'), access=$('access'), repeat=$('repeat'), silence=$('silence');
const small=document.createElement('canvas'), full=document.createElement('canvas');small.width=32;small.height=24;const ctx=small.getContext('2d',{willReadFrequently:true}), big=full.getContext('2d');
const quickLabels={photo:'Fotografia assistida',light:'Luminosidade',color:'Identificar cor',money:'Reconhecer notas',document:'Ler documento'};
const quickButtons=Object.fromEntries(Object.keys(quickLabels).filter(mode=>mode!=='photo').map(mode=>[mode,$('quick-'+mode)]));
const photoButton=$('quick-photo'),shutter=$('take-photo'),photoLink=$('photo-download');
let photoMode=false,photoBaseline=null,photoPreparing=false,photoShooting=false,photoObjectUrl=null;
const sceneButton=$('quick-scene'),voiceButton=$('quick-voice'),cancelButton=$('quick-cancel'),Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
let quickJob=null,manualRunning=false,recognition=null,listening=false,manualRevision=0;
function quickControls(enabled){sceneButton.disabled=!enabled;photoButton.disabled=!enabled;shutter.disabled=!enabled||!photoMode||photoPreparing||photoShooting;for(const b of Object.values(quickButtons))b.disabled=!enabled;voiceButton.disabled=!enabled||!Recognition;cancelButton.disabled=!quickJob&&!manualRunning&&!photoMode;}
if(!Recognition)$('voice-help').textContent='O reconhecimento de voz não está disponível neste navegador. Usa os botões das opções rápidas.';
let stream=null, timer=null, generation=0, active=false, previous=null, baseline=null, last=0, lastStarted=null, sceneRefresh=false, pending=null, inFlight=false, code='', lastText='', errors=0;
const setStatus=t=>{if(status.textContent!==t)status.textContent=t;};
const detailSelect=$('scene-detail'),rateSelect=$('voice-rate'),intervalSelect=$('scene-interval'),prefsStatus=$('prefs-status');
const preferencesKey='visao.preferences.v1';
const allowedDetails=['brief','normal','detailed'],allowedRates=[0.8,1,1.25],allowedIntervals=[10,20,30];
let preferences={detail:'normal',rate:1,interval:10},detailRevision=0;
try{const saved=JSON.parse(localStorage.getItem(preferencesKey)||'{}')||{};
 if(allowedDetails.includes(saved.detail))preferences.detail=saved.detail;
 if(allowedRates.includes(saved.rate))preferences.rate=saved.rate;
 if(allowedIntervals.includes(saved.interval))preferences.interval=saved.interval;
 else if([25,40,60].includes(saved.interval))preferences.interval=({25:10,40:20,60:30})[saved.interval];
}catch{}
detailSelect.value=preferences.detail;rateSelect.value=String(preferences.rate);intervalSelect.value=String(preferences.interval);
function savePreferences(){
 try{localStorage.setItem(preferencesKey,JSON.stringify(preferences));prefsStatus.textContent='Preferências guardadas neste navegador.';}
 catch{prefsStatus.textContent='Preferências aplicadas nesta sessão. O navegador não permitiu guardá-las.';}
}
detailSelect.addEventListener('change',()=>{if(!allowedDetails.includes(detailSelect.value))return;preferences.detail=detailSelect.value;detailRevision++;baseline=null;lastText='';savePreferences();});
rateSelect.addEventListener('change',()=>{const rate=Number(rateSelect.value);if(!allowedRates.includes(rate))return;preferences.rate=rate;savePreferences();});
intervalSelect.addEventListener('change',()=>{const interval=Number(intervalSelect.value);if(!allowedIntervals.includes(interval))return;preferences.interval=interval;savePreferences();});


const remember=$('remember-device'),forget=$('forget-device'),accessFields=$('access-fields'),sessionStatus=$('session-status');
let remembered=false,authBusy=true;
function sessionMessage(t){if(sessionStatus.textContent!==t)sessionStatus.textContent=t;}
function showRemembered(value){
 remembered=value;accessFields.hidden=value;forget.hidden=!value;
 if(value){access.value='';remember.checked=false;sessionMessage('Dispositivo autorizado. Basta carregar em Iniciar.');}
 else sessionMessage('Introduz o código de acesso. Podes memorizar este dispositivo.');
}
async function sessionRequest(method='GET',headers={}){
 const res=await fetch('/api/session',{method,headers,credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(12000)});
 const data=await res.json();if(!res.ok)throw new Error(data.error||'Não foi possível verificar a autorização.');return data;
}
async function checkRemembered(){
 try{showRemembered((await sessionRequest()).remembered===true);}
 catch{showRemembered(false);sessionMessage('Não foi possível verificar a autorização. Podes tentar com o código de acesso.');}
 finally{authBusy=false;start.disabled=false;}
}
forget.addEventListener('click',async()=>{
 if(authBusy)return;authBusy=true;start.disabled=true;forget.disabled=true;
 if(active)halt('Parado.',false);
 start.disabled=true;
 try{await sessionRequest('DELETE',{'X-Visao-Session':'1'});showRemembered(false);access.value='';sessionMessage('Dispositivo esquecido. Introduz o código para voltar a entrar.');access.focus();}
 catch(e){sessionMessage('Não foi possível esquecer o dispositivo. '+e.message);}
 finally{authBusy=false;start.disabled=false;forget.disabled=false;}
});
function expiredSession(){if(remembered){showRemembered(false);access.value='';}}
void checkRemembered();
const wakeStatus=$('wake-status');
let screenLock=null,lockPending=false,lockRetryAt=0;
const reportWake=t=>{if(wakeStatus.textContent!==t)wakeStatus.textContent=t;};
function releaseScreenLock(){const held=screenLock;screenLock=null;if(held&&!held.released)held.release().catch(()=>{});reportWake('Ecrã: temporizador normal do telemóvel.');}
async function keepScreenAwake(run){
  if(!active||run!==generation||document.hidden||lockPending||screenLock&&!screenLock.released||performance.now()<lockRetryAt)return;
  if(!navigator.wakeLock?.request){reportWake('Ecrã: o navegador não suporta manter o ecrã ativo.');lockRetryAt=Infinity;return;}
  lockPending=true;
  try{
    const held=await navigator.wakeLock.request('screen');
    if(!active||run!==generation||document.hidden){await held.release();return;}
    screenLock=held;reportWake('Ecrã: manter ativo enquanto a Visão do Manuel funciona.');
    held.addEventListener('release',()=>{if(screenLock!==held)return;screenLock=null;if(active&&run===generation&&!document.hidden){lockRetryAt=performance.now()+10000;reportWake('Ecrã: o sistema suspendeu a proteção. A tentar recuperar.');}},{once:true});
  }catch{if(active&&run===generation){lockRetryAt=performance.now()+30000;reportWake('Ecrã: o sistema não permitiu manter o ecrã ativo.');}}
  finally{lockPending=false;}
}

function speak(text){repeat.disabled=false;if(!('speechSynthesis' in window)){desc.setAttribute('aria-live','polite');desc.textContent=text;return;}desc.textContent=text;const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase()==='pt-pt');const parts=text.match(/[\s\S]{1,180}(?:\s|$)|[^\s]{1,180}/g)||[text];for(const part of parts){const u=new SpeechSynthesisUtterance(part);u.lang='pt-PT';u.rate=preferences.rate;if(voice)u.voice=voice;speechSynthesis.speak(u);}}
function interruptSpeech(force=false){
  if(!active)return;
  const now=performance.now(), synth=window.speechSynthesis;
  const scene=!photoMode&&!photoPreparing&&!photoShooting&&!quickJob&&!manualRunning&&!listening;
  if(!force&&!inFlight&&!synth?.speaking&&!synth?.pending&&!quiet.isQuiet(now)&&!(scene&&sceneRefresh))return;
  if(scene)sceneRefresh=true;
  quiet.interrupt(now,scene?2000:8000);synth?.cancel();if(!synth)desc.setAttribute('aria-live','off');
}
// TalkBack may consume raw touch events; focus and activation provide additional routes.
for(const event of ['pointerdown','touchstart','focusin','keydown','click'])document.addEventListener(event,()=>interruptSpeech(),{capture:true,passive:true});
function halt(message='Parado.',focus=true){generation++;active=false;photoMode=false;photoBaseline=null;photoPreparing=false;photoShooting=false;releaseScreenLock();quickJob=null;manualRunning=false;manualRevision++;listening=false;recognition?.abort();recognition=null;quickControls(false);quiet.reset();sceneRefresh=false;lastStarted=null;silence.disabled=true;if(timer)clearInterval(timer);timer=null;pending?.abort();pending=null;inFlight=false;stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;window.speechSynthesis?.cancel();repeat.disabled=true;desc.textContent='Ainda sem descrição.';previous=baseline=null;lastText='';code='';start.disabled=false;stop.disabled=true;access.disabled=false;remember.disabled=false;setStatus(message);if(focus)start.focus();}
function capture(mode='scene'){const w=video.videoWidth,h=video.videoHeight;let limit=mode==='document'?1600:640;for(let i=0;i<5;i++){const scale=Math.min(1,limit/Math.max(w,h));full.width=Math.max(1,Math.round(w*scale));full.height=Math.max(1,Math.round(h*scale));big.drawImage(video,0,0,full.width,full.height);const frame=full.toDataURL('image/jpeg',mode==='document'?0.78:0.65);if(frame.length<350000)return frame;limit=Math.floor(limit*0.75);}throw new Error('Imagem demasiado grande.');}
function resumeScene(){
 if(!active||video.readyState<2){setStatus('Inicia a câmara primeiro.');return;}
 photoMode=false;photoBaseline=null;photoPreparing=false;photoShooting=false;quickJob=null;manualRevision++;
 if(manualRunning)pending?.abort();
 window.speechSynthesis?.cancel();quiet.reset();sceneRefresh=false;
 baseline=null;previous=null;lastText='';
 quickControls(true);setStatus('Descrição contínua retomada. A observar o ambiente.');
 // Keep the existing request interval and daily quota; never bypass them.
 void tick(generation);
}
sceneButton.addEventListener('click',resumeScene);
function photoSample(){ctx.drawImage(video,0,0,32,24);return ctx.getImageData(0,0,32,24).data;}
function automaticPhotoControls(capabilities){
 const controls={};
 for(const name of ['focusMode','exposureMode','whiteBalanceMode']){
   if(capabilities?.[name]?.includes('continuous'))controls[name]='continuous';
 }
 return controls;
}
function preferredPhotoSize(capabilities,w,h){
 const width=capabilities?.imageWidth?.max,height=capabilities?.imageHeight?.max;
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||!w||!h)return {};
 // Prefer the maximum offered still-image dimensions if they preserve the preview shape.
 const shape=(a,b)=>Math.max(a,b)/Math.min(a,b);
 if(Math.abs(shape(width,height)/shape(w,h)-1)>0.06)return {};
 return {imageWidth:width,imageHeight:height};
}
async function startPhoto(){
 if(!active||video.readyState<2||!video.videoWidth){setStatus('Inicia a câmara primeiro.');return;}
 if(manualRunning||photoPreparing||photoShooting){setStatus('Já existe uma operação em curso. Aguarda a resposta ou cancela a opção.');return;}
 window.speechSynthesis?.cancel();quiet.interrupt(performance.now());
 sceneRefresh=false;photoMode=true;photoBaseline=null;photoPreparing=true;quickJob=null;const revision=++manualRevision,run=generation;quickControls(true);
 setStatus('Fotografia assistida. A preparar a câmara.');
 try{
   const track=stream?.getVideoTracks()[0];
   if(track?.getCapabilities&&track.applyConstraints){
     const controls=automaticPhotoControls(track.getCapabilities());
     for(const [name,value] of Object.entries(controls)){
       if(run!==generation||revision!==manualRevision||!photoMode)break;
       try{const existing=track.getConstraints();await track.applyConstraints({...existing,advanced:[...(existing.advanced||[]),{[name]:value}]});}catch{}
     }
   }
 }catch{}
 finally{if(run===generation&&revision===manualRevision&&photoMode){photoPreparing=false;quickJob={mode:'photo'};quickControls(true);setStatus('Fotografia assistida. Aponta a câmara à pessoa. A aguardar verificação do enquadramento.');void tick(run);}}

}
async function takePhoto(){
 if(!active||!photoMode||video.readyState<2||!video.videoWidth){setStatus('Ativa a fotografia assistida primeiro.');return;}
 if(photoPreparing||photoShooting)return;
 const run=generation,revision=++manualRevision;photoShooting=true;quickJob=null;if(manualRunning)pending?.abort();
 window.speechSynthesis?.cancel();quiet.interrupt(performance.now());quickControls(true);setStatus('A captar a fotografia. Mantém o telemóvel imóvel.');
 const current=()=>run===generation&&revision===manualRevision&&photoMode&&active;
 try{
   // Capture a local backup immediately, in case still capture is unsupported.
   const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;
   canvas.getContext('2d').drawImage(video,0,0);
   const fallback=canvas.toDataURL('image/jpeg',0.98);if(!fallback.startsWith('data:image/jpeg'))throw Error('Captura inválida.');
   let blob=null;
   try{
     const track=stream?.getVideoTracks()[0];
     if(window.ImageCapture&&track?.readyState==='live'){
       const camera=new window.ImageCapture(track);
       let settings={};
       try{settings=preferredPhotoSize(await camera.getPhotoCapabilities(),canvas.width,canvas.height);}catch{}
       if(!current())return;
       try{blob=await camera.takePhoto(settings);}catch{if(Object.keys(settings).length&&current())blob=await camera.takePhoto();}
     }
   }catch{}
   if(!current())return;
   if(photoObjectUrl)URL.revokeObjectURL(photoObjectUrl);
   photoObjectUrl=blob?.size?URL.createObjectURL(blob):null;
   const extension=blob?.size&&blob.type==='image/png'?'png':blob?.size&&blob.type==='image/webp'?'webp':'jpg';
   photoLink.href=photoObjectUrl||fallback;
   photoLink.download='Visao-do-Manuel-'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+extension;photoLink.hidden=false;
   // Browser may require the user to activate the download link after an asynchronous capture.
   try{photoLink.click();}catch{}
   photoMode=false;photoBaseline=null;baseline=null;
   setStatus((photoObjectUrl?'Fotografia captada diretamente pela câmara.':'Fotografia captada com a resolução do vídeo.')+' Se necessário, usa Guardar última fotografia para gravar.');
 }catch{if(current())setStatus('Não foi possível captar a fotografia. Tenta novamente.');}
 finally{if(run===generation&&revision===manualRevision){photoShooting=false;quickControls(true);}}
}
photoButton.addEventListener('click',startPhoto);shutter.addEventListener('click',takePhoto);
function chooseQuick(mode){if(!active||video.readyState<2||!video.videoWidth){setStatus('Inicia a câmara primeiro.');return;}if(manualRunning){setStatus('Já existe uma opção rápida em processamento.');return;}try{const frame=capture(mode);sceneRefresh=false;photoMode=false;photoBaseline=null;photoPreparing=false;photoShooting=false;window.speechSynthesis?.cancel();quiet.interrupt(performance.now());quickJob={mode,frame};manualRevision++;quickControls(true);setStatus(quickLabels[mode]+': imagem captada. A aguardar análise.');tick(generation);}catch(e){setStatus(e.message);}}
async function runQuick(run){const job=quickJob;if(!job||inFlight||manualRunning)return;const remaining=last?25000-(performance.now()-last):0;if(remaining>0){setStatus(job.mode==='photo'?'Fotografia assistida: a aguardar o intervalo para verificar o enquadramento.':quickLabels[job.mode]+': imagem captada. A aguardar o intervalo entre pedidos.');return;}
 if(job.mode==='photo'){if(!photoMode||video.readyState<2||!video.videoWidth)return;try{job.frame=capture('photo');photoBaseline=photoSample();}catch(e){quickJob=null;setStatus(e.message);return;}}
 quickJob=null;manualRunning=true;inFlight=true;const revision=manualRevision,speechRevision=quiet.snapshot();quickControls(true);last=lastStarted=performance.now();const controller=new AbortController();pending=controller;setStatus(quickLabels[job.mode]+': a analisar.');
 try{const response=await fetch('/api/describe',{method:'POST',headers:{'Content-Type':'application/json','X-Access-Code':code},body:JSON.stringify({current:job.frame,mode:job.mode}),signal:controller.signal});const data=await response.json();if(run!==generation||revision!==manualRevision)return;
 if(!response.ok){if(response.status===401||response.status===503||data.quota||data.error?.includes('Limite diário')){if(response.status===401)expiredSession();halt(data.error);return;}if(response.status===429){quickJob=job;setStatus('A aguardar o intervalo entre pedidos.');return;}throw new Error(data.error||'Erro de ligação.');}
 let text=(data.description?.trim()||'Não foi possível identificar informação.')+(data.truncated&&job.mode==='document'?' Atenção: resposta incompleta, fotografa o documento por secções.':'');
 if(job.mode==='photo'&&photoMode&&photoBaseline&&video.readyState>=2&&difference(photoBaseline,photoSample())>0.12){text='O enquadramento parece ter mudado desde a última análise. Aguarda uma nova verificação.';photoBaseline=null;}
lastText=text;repeat.disabled=false;desc.textContent=text;setStatus(quickLabels[job.mode]+': concluído.');if(quiet.snapshot()===speechRevision)speak(text);else setStatus(quickLabels[job.mode]+': concluído. Usa Repetir última resposta para ouvir.');
 }catch(e){if(run===generation&&revision===manualRevision)setStatus('Não foi possível concluir. '+(e.message||'Erro de ligação.'));}
 finally{if(run===generation){pending=null;inFlight=false;manualRunning=false;last=performance.now();quickControls(true);}}
}
for(const [mode,button] of Object.entries(quickButtons))button.addEventListener('click',()=>chooseQuick(mode));
cancelButton.addEventListener('click',()=>{photoMode=false;photoBaseline=null;quickJob=null;manualRevision++;if(manualRunning)pending?.abort();window.speechSynthesis?.cancel();quiet.interrupt(performance.now());quickControls(active);setStatus('Opção rápida cancelada.');});
voiceButton.addEventListener('click',()=>{if(!active||!Recognition||listening)return;window.speechSynthesis?.cancel();quiet.interrupt(performance.now());const run=generation;const r=new Recognition();recognition=r;listening=true;r.lang='pt-PT';r.continuous=false;r.interimResults=false;r.maxAlternatives=1;setStatus('A ouvir. Diz descrição contínua, luminosidade, cor, notas, ler documento, fotografia assistida ou tirar fotografia.');
 r.onresult=e=>{if(run!==generation||recognition!==r)return;const t=e.results[0][0].transcript.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');if(/^(?:tirar|tira|captar|captura)(?:\s+(?:uma|a))?\s+(?:foto|fotografia)[.!]?$/.test(t.trim())){takePhoto();return;}if(/\b(fotografia|foto|fotografar|enquadrar|enquadramento)\b/.test(t)){startPhoto();return;}const mode=/\b(descricao|descrever|observacao|observar|ambiente|continua)\b/.test(t)&&!/\b(documentos?|ler|leitura|manuscrito|texto|notas?|dinheiro|euros?|cores?|cor|tonalidade|luminosidade|luz|iluminacao|escuro|claro)\b/.test(t)?'scene':/\b(documentos?|ler|leitura|manuscrito|texto)\b/.test(t)?'document':/\b(notas?|dinheiro|euros?)\b/.test(t)?'money':/\b(cores?|cor|tonalidade)\b/.test(t)?'color':/\b(luminosidade|luz|iluminacao|escuro|claro)\b/.test(t)?'light':null;if(mode==='scene')resumeScene();else if(mode)chooseQuick(mode);else setStatus('Comando não reconhecido. Tenta novamente ou usa os botões.');};
 r.onerror=()=>{if(run===generation)setStatus('Reconhecimento de voz indisponível. Usa os botões.');};r.onend=()=>{if(recognition===r){recognition=null;listening=false;}};try{r.start();}catch{recognition=null;listening=false;setStatus('Não foi possível ativar o microfone. Usa os botões.');}});

async function tick(run){if(!active||run!==generation)return;void keepScreenAwake(run);if(listening||photoPreparing||photoShooting)return;if(quickJob){await runQuick(run);return;}if(quiet.isQuiet(performance.now())||inFlight||video.readyState<2||!video.videoWidth||window.speechSynthesis?.speaking||window.speechSynthesis?.pending)return;
  if(photoMode){const now=performance.now();if(last&&now-last<25000)return;const current=photoSample();if(!photoBaseline||difference(photoBaseline,current)>=0.025){quickJob={mode:'photo'};await runQuick(run);}return;}
  ctx.drawImage(video,0,0,32,24);const current=ctx.getImageData(0,0,32,24).data;const now=performance.now(),priority=sceneRefresh;if(!shouldRequestScene({priority,now,lastStarted,lastFinished:last,interval:preferences.interval,baseline,current}))return;
  inFlight=true;const speechRevision=quiet.snapshot(),revision=detailRevision,detail=preferences.detail;let frame;try{frame=capture();}catch(e){inFlight=false;setStatus(e.message);return;}last=lastStarted=performance.now();const controller=new AbortController();pending=controller;
  try{const response=await fetch('/api/describe',{method:'POST',headers:{'Content-Type':'application/json','X-Access-Code':code},body:JSON.stringify({current:frame,detail}),signal:controller.signal});const data=await response.json();if(run!==generation)return;
    if(!response.ok){if(response.status===401||response.status===503||data.quota||data.error?.includes('Limite diário')){if(response.status===401)expiredSession();halt(data.error);return;}if(response.status===429){setStatus('A aguardar o intervalo entre pedidos.');return;}throw new Error(data.error||'Erro de ligação.');}
    errors=0;if(photoMode||quickJob||revision!==detailRevision)return;
    // Never let a response started before interruption become the new baseline or satisfy priority refresh.
    if(sceneRefresh&&quiet.snapshot()!==speechRevision)return;
    if(priority)sceneRefresh=false;
    baseline=current;previous=frame;setStatus('A observar.');const text=data.description?.trim();if(text&&(priority||text.toLowerCase()!==lastText.toLowerCase())){lastText=text;repeat.disabled=false;if(quiet.allowsAutomaticSpeech(speechRevision,performance.now()))speak(text);else {desc.setAttribute('aria-live','off');desc.textContent=text;}}
  }catch(e){if(run!==generation)return;errors++;if(errors>=3){halt('Análise interrompida. '+(e.message||'Erro de ligação.'));return;}setStatus('Falha temporária. A tentar novamente.');}
  finally{if(run===generation){pending=null;inFlight=false;last=performance.now();}}
}
start.addEventListener('click',async()=>{if(active||authBusy)return;
 if(!navigator.mediaDevices?.getUserMedia){setStatus('A câmara requer uma página HTTPS num navegador compatível.');return;}
 if(!remembered){
   code=access.value.trim();if(!code){setStatus('Introduz o código de acesso.');access.focus();return;}
   authBusy=true;start.disabled=true;access.disabled=true;remember.disabled=true;
   try{const requested=remember.checked;await sessionRequest('POST',{'X-Visao-Session':'1','X-Access-Code':code,'X-Remember-Device':requested?'1':'0'});
     if(requested){const confirmed=await sessionRequest();if(confirmed.remembered){showRemembered(true);code='';}else sessionMessage('O navegador não guardou a autorização. O código será pedido da próxima vez.');}
   }catch(e){code='';setStatus(e.message);access.focus();return;}
   finally{authBusy=false;start.disabled=false;access.disabled=false;remember.disabled=false;}
 }else{code='';}
 if(document.hidden){code='';setStatus('Abre a página e carrega novamente em Iniciar.');return;}
  const run=++generation;active=true;lockRetryAt=0;void keepScreenAwake(run);quiet.reset();silence.disabled=false;start.disabled=true;stop.disabled=false;access.disabled=true;remember.disabled=true;stop.focus();setStatus('A pedir autorização para a câmara.');
  try{const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1600},height:{ideal:1200}},audio:false});if(run!==generation){acquired.getTracks().forEach(t=>t.stop());return;}stream=acquired;for(const track of stream.getVideoTracks()){track.addEventListener('ended',()=>{if(run===generation&&active)halt('Câmara desligada. Análise interrompida.');},{once:true});}video.srcObject=stream;await video.play();if(run!==generation)return;quickControls(true);errors=0;last=0;lastStarted=null;sceneRefresh=false;setStatus('A aguardar a primeira descrição.');timer=setInterval(()=>tick(run),700);tick(run);}
  catch{if(run===generation)halt('Não foi possível iniciar a câmara. Verifica as permissões.');}
});
silence.addEventListener('click',()=>interruptSpeech(true));
repeat.addEventListener('click',()=>{if(active&&lastText){window.speechSynthesis?.cancel();speak(lastText);if(!('speechSynthesis' in window)){setStatus(lastText);}}});
stop.addEventListener('click',()=>halt());document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)halt('Parado ao sair da página.',false);});window.addEventListener('pagehide',()=>{halt('Parado.',false);if(photoObjectUrl)URL.revokeObjectURL(photoObjectUrl);photoObjectUrl=null;photoLink.hidden=true;photoLink.removeAttribute('href');});
