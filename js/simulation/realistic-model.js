import {REALISTIC_CONFIG,validateRealisticConfig} from './realistic-config.js';
import {createRandom,centered,stochasticOU} from './random.js';
const DAY=86400, HOUR=3600, TAU=2*Math.PI;
const clamp=(v,[min,max])=>Math.max(min,Math.min(max,v));
const quantize=(v,step)=>Math.round(v/step)*step;
export class RealisticModel{
  constructor({config=REALISTIC_CONFIG,startTimeMs=Date.now(),seed=config.seed}={}){
    validateRealisticConfig(config);
    if(!Number.isFinite(startTimeMs))throw Error('Invalid start time');
    this.config=config;this.seed=seed;this.startTimeMs=startTimeMs;this.elapsedMs=0;
    this.state={...config.initial};this.targetNoise={ph:0,ec:0};this.lastMeasurementNoise=null;this.lastReported=null;
    this.rng={};for(const k of ['ph','ec','temperature'])for(const part of ['state','measurement'])this.rng[`${k}:${part}`]=createRandom(seed,`${k}:${part}`);
    for(const k of ['ph','ec'])this.rng[`${k}:target`]=createRandom(seed,`${k}:target`);
  }
  targetTemperature(elapsedSeconds){
    // Anchor target at the initial temperature to avoid a start-up discontinuity.
    const phase=TAU*((this.startTimeMs/DAY/1000)%1);
    return this.config.initial.temperature+this.config.temperature.dailyAmplitude*(Math.sin(phase+TAU*elapsedSeconds/DAY)-Math.sin(phase));
  }
  target(key,elapsedSeconds){
    const p=this.config[key],days=elapsedSeconds/DAY;
    const boundedBias=p.driftPerDay*p.targetTauDays*(1-Math.exp(-days/p.targetTauDays));
    const trend=p.trendAmplitude*Math.sin(TAU*days/p.trendPeriodDays);
    return this.config.initial[key]+boundedBias+trend+this.targetNoise[key];
  }
  advance(deltaMs){
    if(!Number.isFinite(deltaMs)||deltaMs<0)throw Error('Invalid elapsed time');
    const dt=Math.min(deltaMs,this.config.maxElapsedMs)/1000;
    const nextElapsed=this.elapsedMs+dt*1000;
    for(const key of ['ph','ec']){
      const p=this.config[key];
      const tau=p.targetTauDays*DAY;
      const decay=Math.exp(-dt/tau);
      this.targetNoise[key]=this.targetNoise[key]*decay+stochasticOU(this.rng[`${key}:target`],dt,tau,this.config.targetNoise[key]);
    }
    for(const key of ['ph','ec','temperature']){
      const p=this.config[key],tau=p.responseHours*HOUR,decay=Math.exp(-dt/tau);
      const target=key==='temperature'?this.targetTemperature(nextElapsed/1000):this.target(key,nextElapsed/1000);
      const next=this.state[key]*decay+target*(1-decay)+stochasticOU(this.rng[`${key}:state`],dt,tau,p.processSigma);
      this.state[key]=clamp(next,p.environmentalBounds);
    }
    this.elapsedMs=nextElapsed;
    return {...this.state};
  }
  sample(){
    const out={},noises={};
    for(const key of ['ph','ec','temperature']){
      const p=this.config[key];
      const noise=centered(this.rng[`${key}:measurement`])*p.measurementNoise;
      noises[key]=noise;
      out[key]=Number(quantize(this.state[key]+noise,p.resolution).toFixed(6));
    }
    this.lastMeasurementNoise=noises;this.lastReported={...out};
    return out;
  }
  snapshot(){return {state:{...this.state},targetNoise:{...this.targetNoise},elapsedMs:this.elapsedMs};}
  diagnostics(){return {...this.snapshot(),measurementNoise:this.lastMeasurementNoise?{...this.lastMeasurementNoise}:null,reported:this.lastReported?{...this.lastReported}:null};}
}
