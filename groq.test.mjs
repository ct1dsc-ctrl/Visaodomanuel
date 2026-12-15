import test from 'node:test';
import assert from 'node:assert/strict';
import {visionPayload,readDescription,MODEL} from './groq.mjs';
test('Groq vision payload sends only the current image, even if previous is provided',()=>{
 const a='data:image/jpeg;base64,AAAA',b='data:image/jpeg;base64,BBBB';
 const body=visionPayload('Describe the scene',{current:b,previous:a});
 assert.equal(body.model,MODEL);
 assert.deepEqual(body.messages[0].content.filter(x=>x.type==='image_url').map(x=>x.image_url.url),[b]);
 assert.equal(body.reasoning_effort,'none');
});
test('first description includes only current image',()=>{
 const body=visionPayload('Describe',{current:'data:image/jpeg;base64,AAAA'});
 assert.equal(body.messages[0].content.filter(x=>x.type==='image_url').length,1);
});
test('reads text output safely',()=>{
 assert.equal(readDescription({choices:[{message:{content:'  Uma cadeira. '}}]}),'Uma cadeira.');
 assert.equal(readDescription({choices:[]}), '');
});

test('document mode permits longer transcription without raising scene limit',()=>{const current='data:image/jpeg;base64,AAAA';assert.equal(visionPayload('scene',{current}).max_completion_tokens,160);assert.equal(visionPayload('document',{current,mode:'document'}).max_completion_tokens,2400);});

test('scene detail changes token budget without changing quick modes',()=>{const current='data:image/jpeg;base64,AAAA';assert.equal(visionPayload('scene',{current,detail:'brief'}).max_completion_tokens,80);assert.equal(visionPayload('scene',{current,detail:'normal'}).max_completion_tokens,160);assert.equal(visionPayload('scene',{current,detail:'detailed'}).max_completion_tokens,360);assert.equal(visionPayload('money',{current,mode:'money',detail:'detailed'}).max_completion_tokens,160);assert.equal(visionPayload('document',{current,mode:'document',detail:'brief'}).max_completion_tokens,2400);});
