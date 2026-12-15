import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
export const SESSION_SECONDS=90*24*60*60;
const name='__Host-visao_session';
export function createSessions(key,pass,now=()=>Date.now()){
  const secret=key&&pass?createHmac('sha256',key).update('visao-session-v1\0').update(pass).digest():null;
  const sign=body=>createHmac('sha256',secret).update(body).digest('base64url');
  function issue(){
    if(!secret)throw new Error('Session not configured');
    const expires=Math.floor(now()/1000)+SESSION_SECONDS;
    const body=expires+'.'+randomBytes(24).toString('base64url');
    return body+'.'+sign(body);
  }
  function verify(token){
    if(!secret||typeof token!=='string'||!/^\d{1,12}\.[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(token))return false;
    const [expires,nonce,signature]=token.split('.');
    const t=Math.floor(now()/1000);
    if(Number(expires)<=t||Number(expires)>t+SESSION_SECONDS)return false;
    return timingSafeEqual(Buffer.from(signature),Buffer.from(sign(expires+'.'+nonce)));
  }
  function fromCookie(header){
    const entry=(typeof header==='string'?header:'').split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='));
    return verify(entry?.slice(name.length+1));
  }
  function cookie(token,maxAge=SESSION_SECONDS){return name+'='+token+'; Path=/; Max-Age='+maxAge+'; Secure; HttpOnly; SameSite=Strict';}
  return {issue,verify,fromCookie,cookie,clear:()=>cookie('',0)};
}
