import {difference,shouldDescribe} from './motion.js';
import {createQuietPeriod} from './quiet.js';
const quiet=createQuietPeriod();
const $=id=>document.getElementById(id), video=$('preview'), start=$('start'), stop=$('stop'), status=$('status'), desc=$('description'), access=$('access'), repeat=$('repeat'), silence=$('silence');
const small=document.createElement('canvas'), full=document.createElement('canvas');small.width=32;small.height=24;const ctx=small.getContext('2d',{willReadFrequently:true}), big=full.getContext('2d');
let stream=null, timer=null, generation=0, active=false, previous=null, baseline=null, last=0, pending=null, inFlight=false, code='', lastText='', errors=0;
const setStatus=t=>{if(status.textContent!==t)status.textContent=t;};
function speak(text){repeat.disabled=false;if(!('speechSynthesis' in window)){desc.setAttribute('aria-live','polite');desc.textContent=text;return;}desc.textContent=text;const u=new SpeechSynthesisUtterance(text);u.lang='pt-PT';const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase()==='pt-pt');if(voice)u.voice=voice;speechSynthesis.speak(u);}
function interruptSpeech(force=false){
  if(!active)return;
  const now=performance.now(), synth=window.speechSynthesis;
  if(!force&&!inFlight&&!synth?.speaking&&!synth?.pending&&!quiet.isQuiet(now))return;
  quiet.interrupt(now);synth?.cancel();if(!synth)desc.setAttribute('aria-live','off');
}
// TalkBack may consume raw touch events; focus and activation provide additional routes.
for(const event of ['pointerdown','touchstart','focusin','keydown','click'])document.addEventListener(event,()=>interruptSpeech(),{capture:true,passive:true});
function halt(message='Parado.',focus=true){generation++;active=false;quiet.reset();silence.disabled=true;if(timer)clearInterval(timer);timer=null;pending?.abort();pending=null;inFlight=false;stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;window.speechSynthesis?.cancel();repeat.disabled=true;desc.textContent='Ainda sem descrição.';previous=baseline=null;lastText='';code='';start.disabled=false;stop.disabled=true;access.disabled=false;setStatus(message);if(focus)start.focus();}
function capture(){const w=video.videoWidth,h=video.videoHeight;const scale=Math.min(1,640/Math.max(w,h));full.width=Math.round(w*scale);full.height=Math.round(h*scale);big.drawImage(video,0,0,full.width,full.height);return full.toDataURL('image/jpeg',0.65);}
async function tick(run){if(!active||run!==generation||quiet.isQuiet(performance.now())||inFlight||video.readyState<2||!video.videoWidth||window.speechSynthesis?.speaking||window.speechSynthesis?.pending)return;
  ctx.drawImage(video,0,0,32,24);const current=ctx.getImageData(0,0,32,24).data;const now=performance.now();if(last&&now-last<15000)return;if(!shouldDescribe({baseline,current,elapsed:now-last}))return;
  inFlight=true;const speechRevision=quiet.snapshot();last=now;const frame=capture();const controller=new AbortController();pending=controller;
  try{const response=await fetch('/api/describe',{method:'POST',headers:{'Content-Type':'application/json','X-Access-Code':code},body:JSON.stringify({current:frame,previous}),signal:controller.signal});const data=await response.json();if(run!==generation)return;
    if(!response.ok){if(response.status===401||response.status===503||data.quota||data.error?.includes('Limite diário')){halt(data.error);return;}throw new Error(data.error||'Erro de ligação.');}
    errors=0;baseline=current;previous=frame;setStatus('A observar.');const text=data.description?.trim();if(text&&text.toLowerCase()!==lastText.toLowerCase()){lastText=text;repeat.disabled=false;if(quiet.allowsAutomaticSpeech(speechRevision,performance.now()))speak(text);else {desc.setAttribute('aria-live','off');desc.textContent=text;}}
  }catch(e){if(run!==generation)return;errors++;if(errors>=3){halt('Análise interrompida. '+(e.message||'Erro de ligação.'));return;}setStatus('Falha temporária. A tentar novamente.');}
  finally{if(run===generation){pending=null;inFlight=false;last=performance.now();}}
}
start.addEventListener('click',async()=>{if(active)return;code=access.value.trim();if(!code){setStatus('Introduz o código de acesso.');access.focus();return;}if(!navigator.mediaDevices?.getUserMedia){setStatus('A câmara requer uma página HTTPS num navegador compatível.');return;}
  const run=++generation;active=true;quiet.reset();silence.disabled=false;start.disabled=true;stop.disabled=false;access.disabled=true;stop.focus();setStatus('A pedir autorização para a câmara.');
  try{const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:640},height:{ideal:480}},audio:false});if(run!==generation){acquired.getTracks().forEach(t=>t.stop());return;}stream=acquired;for(const track of stream.getVideoTracks()){track.addEventListener('ended',()=>{if(run===generation&&active)halt('Câmara desligada. Análise interrompida.');},{once:true});}video.srcObject=stream;await video.play();if(run!==generation)return;errors=0;last=0;setStatus('A aguardar a primeira descrição.');timer=setInterval(()=>tick(run),700);tick(run);}
  catch{if(run===generation)halt('Não foi possível iniciar a câmara. Verifica as permissões.');}
});
silence.addEventListener('click',()=>interruptSpeech(true));
repeat.addEventListener('click',()=>{if(active&&lastText){window.speechSynthesis?.cancel();speak(lastText);if(!('speechSynthesis' in window)){setStatus(lastText);}}});
stop.addEventListener('click',()=>halt());document.addEventListener('visibilitychange',()=>{if(document.hidden&&active)halt('Parado ao sair da página.',false);});window.addEventListener('pagehide',()=>halt('Parado.',false));
