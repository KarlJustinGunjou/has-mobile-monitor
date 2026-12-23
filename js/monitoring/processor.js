import {AlertManager,renderAlertAction} from './alert-manager.js';
import {TEST_CONFIG,validateConfig} from './config.js';
import {validateMeasurement} from './validator.js';
import {KEYS,createStability,stableClassify} from './classifier.js';
import {evaluateSeverity,actionMessage} from './severity.js';
export class MonitoringProcessor{
  constructor({config=TEST_CONFIG,clock=()=>Date.now(),onChange=()=>{}}={}){
    this.config=validateConfig(config);this.clock=clock;this.onChange=onChange;
    this.previous=new Map();this.last=null;this.receivedAt=null;this.stability=createStability();
    this.conditions=null;this.severity='UNAVAILABLE';this.action=actionMessage('UNAVAILABLE');this.freshness='STALE';
    this.events=[];this.eventId=0;this.lastReject=new Map();this.alertManager=new AlertManager(this.config);this.alerts=[];
  }
  event(type,source,detail,at=this.clock(),severity=this.severity){
    const prev=this.events.at(-1);
    if(prev&&prev.type===type&&prev.source===source&&prev.detail===detail) return;
    this.events.push({id:++this.eventId,timestamp:new Date(at).toISOString(),type,source,detail,severity:['NORMAL','NOTICE','WARNING','CRITICAL','UNAVAILABLE'].includes(severity)?severity:'UNKNOWN'});
    if(this.events.length>this.config.logs.limit)this.events.splice(0,this.events.length-this.config.logs.limit);
  }
  snapshot(){return {measurement:this.last?{...this.last}:null,conditions:this.conditions?{...this.conditions}:null,severity:this.severity,action:this.action,alerts:this.alerts.map(a=>({...a,lines:[...a.lines]})),freshness:this.freshness,receivedAt:this.receivedAt,events:this.events.map(e=>({...e}))};}
  process(measurement){
    const now=this.clock();const checked=validateMeasurement(measurement,this.config,this.previous,now);
    if(checked.outcome!=='VALID'){
      const key=`${checked.outcome}:${checked.reason}`,last=this.lastReject.get(key);
      if(last===undefined||now-last>=this.config.logs.rejectionCooldownMs){this.event('REJECTED',measurement?.source||'UNKNOWN',key,now,'NOTICE');this.lastReject.set(key,now);this.onChange(this.snapshot());}
      return {outcome:checked.outcome,reason:checked.reason,state:this.snapshot()};
    }
    if(this.last && checked.ms<=Date.parse(this.last.timestamp)){
      this.event('REJECTED',measurement.source,'OUT_OF_ORDER: older than displayed measurement',now,'NOTICE');
      this.onChange(this.snapshot());
      return {outcome:'OUT_OF_ORDER',reason:'Older than latest accepted measurement',state:this.snapshot()};
    }
    const oldConditions=this.conditions,oldSeverity=this.severity,oldFreshness=this.freshness;
    this.last={...measurement,validity:true};this.receivedAt=now;
    this.previous.set(measurement.source,{sequenceId:measurement.sequenceId,ms:checked.ms});
    this.conditions=Object.fromEntries(KEYS.map(k=>[k,stableClassify(k,measurement[k],this.config,this.stability)]));
    const evaluated=evaluateSeverity(this.last,this.conditions,this.config);
    const collected=this.alertManager.update(this.last,this.conditions,this.last.timestamp);this.alerts=collected.alerts;
      this.severity=this.alerts[0]?.severity||'NORMAL';this.action=renderAlertAction(this.alerts);
      for(const e of collected.events)this.event(e.type,measurement.source,e.detail,now,e.severity);
      if((oldConditions?Object.values(oldConditions).filter(c=>c!=='NORMAL').length:0)<2&&this.alerts.length>=2)this.event('MULTIPLE_CONDITIONS',measurement.source,`${this.alerts.length} conditions active`,now,this.severity);
    this.freshness=this.getFreshness(now);
    if(this.freshness==='STALE'){this.severity='UNAVAILABLE';this.action=renderAlertAction(this.alerts,{stale:true});}
    if(oldConditions)for(const k of KEYS)if(oldConditions[k]!==this.conditions[k])this.event('PARAMETER',measurement.source,`${k}: ${oldConditions[k]} -> ${this.conditions[k]}`,now);
    if(oldSeverity!==this.severity)this.event('SEVERITY',measurement.source,`${oldSeverity} -> ${this.severity}`,now);
    if(oldFreshness!=='FRESH'&&this.freshness==='FRESH')this.event('RECOVERED',measurement.source,'Current measurement accepted',now);
    this.onChange(this.snapshot());
    return {outcome:'VALID',state:this.snapshot()};
  }
  getFreshness(now=this.clock()){
    if(!this.last)return 'STALE';
    const age=Math.max(0,now-this.receivedAt,now-Date.parse(this.last.timestamp));
    return age<=this.config.freshness.freshMs?'FRESH':age<=this.config.freshness.delayedMs?'DELAYED':'STALE';
  }
  tick(){
    const next=this.getFreshness(),previous=this.freshness;
    if(next===previous)return this.snapshot();
    this.freshness=next;
    if(next==='DELAYED')this.event('FRESHNESS',this.last?.source||'SYSTEM','Updates delayed',this.clock(),'NOTICE');
    if(next==='STALE')this.event('FRESHNESS',this.last?.source||'SYSTEM','Monitoring data stale',this.clock(),'UNAVAILABLE');
    if(next==='STALE'&&this.severity!=='UNAVAILABLE'){
      const before=this.severity;this.severity='UNAVAILABLE';this.action=actionMessage('UNAVAILABLE');
      this.event('SEVERITY','SYSTEM',`${before} -> UNAVAILABLE`);
    }
    this.onChange(this.snapshot());return this.snapshot();
  }
}
