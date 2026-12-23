import {RealisticModel} from './realistic-model.js';
import {REALISTIC_CONFIG} from './realistic-config.js';
export const FORCED_MODES=Object.freeze({HIGH_TEMP:{key:'temperature',offset:7},LOW_TEMP:{key:'temperature',offset:-7},ACIDIC:{key:'ph',offset:-1.2},ALKALINE:{key:'ph',offset:1.2},EC_HIGH:{key:'ec',offset:1200},EC_LOW:{key:'ec',offset:-700}});
export class ForcedModel{
 constructor({mode,config=REALISTIC_CONFIG,startTimeMs=Date.now(),seed=config.seed}={}){
  if(!FORCED_MODES[mode])throw Error('Unknown forced simulation');
  this.mode=mode;this.spec=FORCED_MODES[mode];this.baseline=new RealisticModel({config,startTimeMs,seed});this.config=config;this.elapsedMs=0;this.startTimeMs=startTimeMs;this.lastReported=null;
 }
 advance(deltaMs){this.baseline.advance(deltaMs);this.elapsedMs=this.baseline.elapsedMs;return this.diagnostics();}
 sample(){const values=this.baseline.sample(),{key,offset}=this.spec;
  const t=this.elapsedMs;const factor=t<=5000?0:t>=20000?1:(t-5000)/15000;
  const ease=factor*factor*(3-2*factor),step=this.config[key].resolution;
  values[key]=Number((Math.round((values[key]+offset*ease)/step)*step).toFixed(6));
  this.lastReported={...values};return values;
 }
 diagnostics(){return {mode:this.mode,phase:this.elapsedMs<5000?'BASELINE':this.elapsedMs<20000?'RAMP':'HOLD',elapsedMs:this.elapsedMs,reported:this.lastReported,baseline:this.baseline.diagnostics()};}
}
