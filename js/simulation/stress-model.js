import {RealisticModel} from './realistic-model.js';
import {REALISTIC_CONFIG} from './realistic-config.js';
import {STRESS_CONFIG,validateStressConfig} from './stress-config.js';
const KEYS=['ph','ec','temperature'];
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export class StressModel{
  constructor({config=REALISTIC_CONFIG,stressConfig=STRESS_CONFIG,startTimeMs=Date.now(),seed=stressConfig.seed,onEvent=()=>{}}={}){
    validateStressConfig(stressConfig);
    this.baseline=new RealisticModel({config,startTimeMs,seed});
    this.config=config;this.stressConfig=stressConfig;this.onEvent=onEvent;
    this.index=0;this.phaseElapsed=0;this.cycle=0;
    this.offsets={ph:0,ec:0,temperature:0};this.from={...this.offsets};
    this.lastReported=null;this.lastNoise=null;this.phaseName='BASELINE';
    this.enter();
  }
  get current(){return this.stressConfig.scenarios[this.index];}
  enter(){
    const s=this.current;this.phaseName=s.category==='ENVIRONMENT'?(s.id.includes('RECOVERY')?'RECOVERY':s.id.includes('HOLD')?'ABNORMAL HOLD':'DISTURBANCE RAMP'):s.category==='COMMUNICATION'?'INTERRUPTION':s.category==='INVALID'?'SENSOR FAILURE':s.category==='OPERATIONAL'?'OPERATIONAL FAULT':'STABLE';this.from={...this.offsets};
    const prefix=s.category==='COMMUNICATION'?'Communication interrupted':s.category==='OPERATIONAL'?s.fault:s.category==='INVALID'?'Sensor test':s.category==='ENVIRONMENT'?'Disturbance introduced':'Stress phase';
    this.onEvent(`${prefix}: ${s.id}`);
  }
  moveNext(){
    const prev=this.current;
    if(prev.category==='COMMUNICATION')this.onEvent('Communication restored (SIMULATED)');
    this.index++;
    if(this.index>=this.stressConfig.scenarios.length){this.index=0;this.cycle++;this.onEvent('Stress scenario cycle restarted');}
    this.phaseElapsed=0;this.enter();
  }
  // Advance physical state in simulated time. Real-time scenario durations are
  // not sped up; this preserves communication freshness tests at 1x and 2x.
  advance(simDeltaMs,realDeltaMs=simDeltaMs){
    if(!Number.isFinite(simDeltaMs)||!Number.isFinite(realDeltaMs)||simDeltaMs<0||realDeltaMs<0)throw Error('Invalid stress elapsed time');
    this.baseline.advance(simDeltaMs);
    let remainingReal=realDeltaMs,remainingSim=simDeltaMs;
    // A bounded number of transitions prevents catch-up storms after long sleeps.
    const maxTransitions=this.stressConfig.scenarios.length*2;
    let transitions=0;
    while((remainingReal>0||remainingSim>0)&&transitions<maxTransitions){
      const s=this.current,available=s.clock==='real'?remainingReal:remainingSim;
      if(available<=0)break;
      const consumed=Math.min(available,s.durationMs-this.phaseElapsed);
      const fraction=available>0?consumed/available:0;
      if(s.clock==='real'){remainingReal-=consumed;remainingSim*=1-fraction;}
      else{remainingSim-=consumed;remainingReal*=1-fraction;}
      this.phaseElapsed+=consumed;
      if(s.offset){
        const blend=smooth(this.phaseElapsed/s.durationMs);
        for(const key of KEYS)this.offsets[key]=this.from[key]+((s.offset[key]??0)-this.from[key])*blend;
      }
      if(this.phaseElapsed>=s.durationMs-1e-7){this.moveNext();transitions++;}
    }
    // If a huge background gap crossed too many scenarios, stop replaying
    // phase events; the baseline has already advanced once, without backfill.
    return this.snapshot();
  }
  sample(){
    const baseline=this.baseline.sample();
    const out={};
    for(const key of KEYS){
      const step=this.config[key].resolution;
      out[key]=Number((Math.round((baseline[key]+this.offsets[key])/step)*step).toFixed(6));
    }
    this.lastReported={...out};this.lastNoise=this.baseline.lastMeasurementNoise;
    return out;
  }
  produce(nextSequence,lastAccepted){
    const s=this.current;
    if(s.category==='COMMUNICATION')return {kind:'INTERRUPTED',scenario:s.id};
    const values=this.sample();
    const m={...values,sequenceId:nextSequence};
    if(s.category==='INVALID'){
      switch(s.failure){
        case 'MISSING_PH':delete m.ph;break;
        case 'INVALID_EC':m.ec=NaN;break;
        case 'NONNUMERIC_TEMP':m.temperature='sensor-error';break;
        case 'DUPLICATE_SEQ':m.sequenceId=lastAccepted?.sequenceId??0;break;
        case 'OUT_OF_ORDER':m.sequenceId=Math.max(0,(lastAccepted?.sequenceId??1)-1);break;
        case 'IMPLAUSIBLE_PH':m.ph=99;break;
      }
    }
    return {kind:'MEASUREMENT',values:m,scenario:s.id};
  }
  snapshot(){return {scenario:this.current.id,phase:this.phaseName,category:this.current.category,phaseElapsed:this.phaseElapsed,
    phaseDuration:this.current.durationMs,phaseClock:this.current.clock,cycle:this.cycle,offsets:{...this.offsets},
    baseline:this.baseline.diagnostics(),reported:this.lastReported?{...this.lastReported}:null,
    measurementNoise:this.lastNoise?{...this.lastNoise}:null,
    elapsedMs:this.baseline.elapsedMs};}
  get elapsedMs(){return this.baseline.elapsedMs;}
  get startTimeMs(){return this.baseline.startTimeMs;}
  diagnostics(){return this.snapshot();}
}
