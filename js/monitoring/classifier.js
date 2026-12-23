export const KEYS=['ph','ec','temperature'];
export const LABELS={ph:['ACIDIC','NORMAL','ALKALINE'],ec:['LOW','NORMAL','HIGH'],temperature:['LOW','NORMAL','HIGH']};
export function rawCondition(key,value,threshold){return value<threshold.low?LABELS[key][0]:value>threshold.high?LABELS[key][2]:'NORMAL'};
export function distanceOutside(value,t){return value<t.low?t.low-value:value>t.high?value-t.high:0}
export function createStability(){return Object.fromEntries(KEYS.map(k=>[k,{current:null,pending:null,count:0}]));}
export function stableClassify(key,value,config,state){
  const t=config.thresholds[key], s=state[key], raw=rawCondition(key,value,t);
  if(s.current===null){s.current=raw;return raw;}
  let target=raw;
  const margin=config.stability.hysteresis[key];
  // A changed classification must clear the boundary by a margin.
  if(raw!==s.current){
    if(raw==='NORMAL' && (value<t.low+margin||value>t.high-margin)) target=s.current;
    if(raw===LABELS[key][0] && value>t.low-margin) target=s.current;
    if(raw===LABELS[key][2] && value<t.high+margin) target=s.current;
  }
  if(target===s.current){s.pending=null;s.count=0;return s.current;}
  const distance=distanceOutside(value,t);
  const urgent=target!=='NORMAL' && distance>=config.severity[key].warning;
  if(urgent){s.current=target;s.pending=null;s.count=0;return s.current;}
  if(s.pending!==target){s.pending=target;s.count=1;}else s.count++;
  const needed=target==='NORMAL'?config.stability.recoveryReadings:config.stability.confirmationReadings;
  if(s.count>=needed){s.current=target;s.pending=null;s.count=0;}
  return s.current;
}
