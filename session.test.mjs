import test from 'node:test';
import assert from 'node:assert/strict';
import {createSessions,SESSION_SECONDS} from './session.mjs';
test('persistent signed cookie survives restart with the same credentials',()=>{
  const s=createSessions('key','pass'),token=s.issue();
  assert.ok(createSessions('key','pass').verify(token));
  assert.ok(s.fromCookie('other=x; __Host-visao_session='+token));
  assert.match(s.cookie(token),/Secure; HttpOnly; SameSite=Strict/);
  assert.match(s.clear(),/Max-Age=0/);
  assert.ok(!s.verify(token.slice(0,-1)+(token.endsWith('A')?'B':'A')));
  assert.ok(!createSessions('key','different').verify(token));
  assert.ok(!createSessions('different','pass').verify(token));
});
test('expired, malformed and unconfigured tokens are rejected',()=>{
  let now=1700000000000;
  const s=createSessions('key','pass',()=>now),token=s.issue();
  now+=SESSION_SECONDS*1000;
  assert.equal(s.verify(token),false);
  assert.equal(s.verify('junk'),false);
  assert.equal(createSessions(null,'pass').verify(token),false);
});
