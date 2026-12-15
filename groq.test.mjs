import test from 'node:test';
import assert from 'node:assert/strict';
import {visionPayload,readDescription,MODEL} from './groq.mjs';
test('Groq vision payload includes the two images in chronological order',()=>{
 const a='data:image/jpeg;base64,AAAA',b='data:image/jpeg;base64,BBBB';
 const body=visionPayload('Describe the scene',{current:b,previous:a});
 assert.equal(body.model,MODEL);
 assert.deepEqual(body.messages[0].content.filter(x=>x.type==='image_url').map(x=>x.image_url.url),[a,b]);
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
