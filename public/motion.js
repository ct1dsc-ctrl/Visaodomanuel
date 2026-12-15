export function difference(a,b){if(!a||!b||a.length!==b.length)return 1;let sum=0;for(let i=0;i<a.length;i+=4){sum+=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;}return sum/(a.length/4*255);}
export function shouldDescribe({baseline,current,elapsed}){return !baseline|| (elapsed>=4000&&(difference(baseline,current)>=0.075||(elapsed>=18000&&difference(baseline,current)>=0.025)));}

// Priority refresh after interruption uses the API's 10-second global minimum, plus a small network margin.
export function shouldRequestScene({priority,now,lastStarted,lastFinished,interval,baseline,current}){
  if(priority)return lastStarted===null||now-lastStarted>=10500;
  if(lastFinished&&now-lastFinished<interval*1000)return false;
  return shouldDescribe({baseline,current,elapsed:now-lastFinished});
}
