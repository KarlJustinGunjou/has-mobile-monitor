import {KEYS,distanceOutside} from './classifier.js';
export const ORDER={NORMAL:0,NOTICE:1,WARNING:2,CRITICAL:3,UNAVAILABLE:4};
export function evaluateSeverity(measurement,conditions,config){
  let worst={severity:'NORMAL',key:null};
  for(const key of KEYS){
    if(conditions[key]==='NORMAL') continue;
    const distance=distanceOutside(measurement[key],config.thresholds[key]);
    const rule=config.severity[key];
    const severity=distance>=rule.critical?'CRITICAL':distance>=rule.warning?'WARNING':'NOTICE';
    if(ORDER[severity]>ORDER[worst.severity]) worst={severity,key};
  }
  return worst;
}
export function actionMessage(severity,key,condition){
  if(severity==='UNAVAILABLE') return 'CHECK MONITORING CONNECTION';
  if(severity==='NORMAL') return 'NO ACTIONS NEEDED';
  if(key==='temperature')return condition==='HIGH'?'WATER TOO WARM\nCHECK WATER TEMPERATURE':condition==='LOW'?'WATER TOO COLD\nCHECK WATER TEMPERATURE':'CHECK WATER TEMPERATURE';
  if(key==='ph')return condition==='ACIDIC'?'WATER pH TOO LOW\nCHECK WATER pH':condition==='ALKALINE'?'WATER pH TOO HIGH\nCHECK WATER pH':'CHECK WATER pH';
  if(key==='ec')return condition==='HIGH'?'WATER CONDUCTIVITY HIGH\nCHECK WATER QUALITY':condition==='LOW'?'WATER CONDUCTIVITY LOW\nCHECK WATER QUALITY':'CHECK WATER CONDUCTIVITY';
  return 'CHECK MONITORING CONDITIONS';
}
