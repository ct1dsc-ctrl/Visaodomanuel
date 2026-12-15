export const MODEL='qwen/qwen3.8-27b';
export function visionPayload(instruction,data){
  const content=[{type:'text',text:instruction}];
  content.push({type:'text',text:'Imagem atual:'},{type:'image_url',image_url:{url:data.current}});
  return {model:MODEL,messages:[{role:'user',content}],max_completion_tokens:data.mode==='document'?2400:(!data.mode||data.mode==='scene')?(data.detail==='brief'?80:data.detail==='detailed'?360:160):160,reasoning_effort:'none',temperature:0.2};
}
export function readDescription(result){
  const value=result?.choices?.[0]?.message?.content;
  return typeof value==='string'?value.trim():'';
}
