import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
async function start(t,configured){
 const s=createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const port=s.address().port;await new Promise(r=>s.close(r));
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:String(port),OPENAI_API_KEY:configured?'fake-test-key':'',ACCESS_CODE:configured?'test-access-code':''},stdio:['ignore','pipe','pipe']});
 t.after(()=>child.kill());
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw new Error('Server exited');}),new Promise((_,reject)=>{const timer=setTimeout(()=>reject(new Error('Startup timeout')),5000);timer.unref();})]);
 return 'http://127.0.0.1:'+port;
}
test('unconfigured server never sends requests to AI',async t=>{const base=await start(t,false);const h=await fetch(base+'/health');assert.equal((await h.json()).configured,false);const r=await fetch(base+'/api/describe',{method:'POST'});assert.equal(r.status,503);});
test('protected server rejects absent or wrong code and invalid image',async t=>{const base=await start(t,true);const h=await fetch(base+'/health');assert.equal((await h.json()).configured,true);for(const code of ['', 'wrong']){const r=await fetch(base+'/api/describe',{method:'POST',headers:{'X-Access-Code':code}});assert.equal(r.status,401);}const r=await fetch(base+'/api/describe',{method:'POST',headers:{'X-Access-Code':'test-access-code'},body:JSON.stringify({current:'bad'})});assert.equal(r.status,400);});
test('interface includes repeat button and prevents microphone access',async t=>{const base=await start(t,false);const r=await fetch(base);assert.match(r.headers.get('permissions-policy'),/microphone=\(\)/);assert.match(await r.text(),/Repetir última descrição/);});
test('silence control and quiet module are served',async t=>{const base=await start(t,false);const r=await fetch(base);assert.match(await r.text(),/id="silence" disabled/);const module=await fetch(base+'/quiet.js');assert.equal(module.status,200);assert.match(await module.text(),/createQuietPeriod/);});
