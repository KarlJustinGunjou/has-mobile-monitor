import {KEYS,distanceOutside} from './classifier.js';
import {ORDER} from './severity.js';
const PRIORITY={temperature:0,ph:1,ec:2};
const ACTIONS={temperature:{HIGH:['WATER TOO WARM','CHECK WATER TEMPERATURE'],LOW:['WATER TOO COLD','CHECK WATER TEMPERATURE']},ph:{ACIDIC:['WATER pH TOO LOW','CHECK WATER pH'],ALKALINE:['WATER pH TOO HIGH','CHECK WATER pH']},ec:{HIGH:['WATER CONDUCTIVITY HIGH','CHECK WATER QUALITY'],LOW:['WATER CONDUCTIVITY LOW','CHECK WATER QUALITY']}};
export function conditionSeverity(key,value,condition,config){if(condition==='NORMAL')return 'NORMAL';const d=distanceOutside(value,config.thresholds[key]),r=config.severity[key];return d>=r.critical?'CRITICAL':d>=r.warning?'WARNING':'NOTICE';}
export function renderAlertAction(alerts,{stale=false}={}){if(stale)return ['CURRENT READINGS UNAVAILABLE','CHECK MONITORING CONNECTION',...(alerts.length?['LAST KNOWN CONDITIONS:',...alerts.map(a=>'- '+a.lines[0])]:[])].join('\n');if(!alerts.length)return 'NO ACTIONS NEEDED';if(alerts.length===1)return alerts[0].lines.join('\n');return [`${alerts.length} CONDITIONS NEED ATTENTION`,...alerts.flatMap((a,i)=>[a.lines[0],a.lines[1]])].join('\n');}
export class AlertManager{
 constructor(config){this.config=config;this.active=new Map();this.nextId=0;}
 update(measurement,conditions,at){const events=[];for(const key of KEYS){const classification=conditions[key],old=this.active.get(key);if(classification==='NORMAL'){if(old){events.push({type:'CONDITION_RECOVERED',detail:`${key} ${old.classification} recovered`,severity:'NORMAL'});this.active.delete(key);}continue;}
 const severity=conditionSeverity(key,measurement[key],classification,this.config);const boundary=['LOW','ACIDIC'].includes(classification)?this.config.thresholds[key].low:this.config.thresholds[key].high;
 if(!old||old.classification!==classification){if(old)events.push({type:'CONDITION_RECOVERED',detail:`${key} ${old.classification} replaced`,severity:'NORMAL'});this.active.set(key,{id:++this.nextId,parameter:key,classification,severity,value:measurement[key],threshold:boundary,firstDetected:at,lastUpdated:at,lines:ACTIONS[key][classification],active:true});events.push({type:'CONDITION_CONFIRMED',detail:`${key} ${classification} confirmed`,severity});}
 else{if(old.severity!==severity)events.push({type:'CONDITION_SEVERITY',detail:`${key} ${classification}: ${old.severity} -> ${severity}`,severity});Object.assign(old,{severity,value:measurement[key],lastUpdated:at});}}
 return {alerts:this.list(),events};}
 list(){return [...this.active.values()].sort((a,b)=>ORDER[b.severity]-ORDER[a.severity]||PRIORITY[a.parameter]-PRIORITY[b.parameter]).map(a=>({...a,lines:[...a.lines]}));}
}
