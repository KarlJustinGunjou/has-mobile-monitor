import {ForcedModel,FORCED_MODES} from './forced-model.js';
import {RealisticModel} from './realistic-model.js';
import {StressModel} from './stress-model.js';
import {STRESS_CONFIG} from './stress-config.js';
import {REALISTIC_CONFIG} from './realistic-config.js';
export class SimulationController{
  constructor({processor,config=REALISTIC_CONFIG,stressConfig=STRESS_CONFIG,wallClock=()=>Date.now(),monoClock=()=>performance.now(),
    schedule=(fn,ms)=>setTimeout(fn,ms),cancel=id=>clearTimeout(id),onState=()=>{}}){
    this.processor=processor;this.config=config;this.stressConfig=stressConfig;
    this.wallClock=wallClock;this.monoClock=monoClock;this.schedule=schedule;this.cancel=cancel;this.onState=onState;
    this.mode=null;this.timer=null;this.generation=0;this.sequence=0;this.model=null;
    this.lastWall=0;this.lastMono=0;this.hidden=false;this.speed=1;
    this.latestResult=null;this.generated=0;this.accepted=0;
  }
  notify(reason){this.onState({mode:this.mode,speed:this.speed,reason});}
  log(detail){this.processor.event('SIMULATION','JS_SIMULATION',detail,this.wallClock());this.processor.onChange(this.processor.snapshot());}
  start(options={}){this.selectMode('REALISTIC_DATA_ALGO',options);}
  startStress(options={}){this.selectMode('STRESS_TEST',options);}
  selectMode(mode,{seed=this.config.seed,startTimeMs=this.wallClock()}={}){
    if(!['REALISTIC_DATA_ALGO','STRESS_TEST',...Object.keys(FORCED_MODES)].includes(mode))return false;
    if(this.mode===mode){this.stop();return true;}
    if(this.mode)this.stop('SWITCHED');
    this.generation++;this.mode=mode;this.speed=1;
    this.sequence=this.processor.previous.get('JS_SIMULATION')?.sequenceId||0;
    this.lastWall=this.wallClock();this.lastMono=this.monoClock();
    this.latestResult=null;this.generated=0;this.accepted=0;
    this.model=mode==='STRESS_TEST'
      ?new StressModel({config:this.config,stressConfig:this.stressConfig,startTimeMs,seed,onEvent:detail=>this.log(`STRESS: ${detail}`)})
      :FORCED_MODES[mode]?new ForcedModel({mode,config:this.config,startTimeMs,seed})
      :new RealisticModel({config:this.config,startTimeMs,seed});
    this.log(mode==='STRESS_TEST'?'Stress Test started':FORCED_MODES[mode]?`Forced simulation ${mode} started`:'Realistic simulation started');
    this.notify('STARTED');this.emit();
    if(this.mode&&!this.hidden)this.arm();
    return true;
  }
  stop(reason='STOPPED'){
    if(!this.mode)return;
    const prior=this.mode;this.generation++;
    if(this.timer!==null){this.cancel(this.timer);this.timer=null;}
    this.mode=null;this.speed=1;
    const label=prior==='STRESS_TEST'?'Stress Test':FORCED_MODES[prior]?`Forced simulation ${prior}`:'Realistic simulation';
    this.log(reason==='STOPPED'?`${label} stopped`:`${label} stopped: ${reason}`);
    this.notify(reason);
  }
  toggle(){this.selectMode('REALISTIC_DATA_ALGO');}
  arm(){
    if(!this.mode||this.hidden||this.timer!==null)return;
    const token=this.generation;
    this.timer=this.schedule(()=>{
      this.timer=null;
      if(token!==this.generation||!this.mode||this.hidden)return;
      this.update();
      if(this.mode&&!this.hidden)this.arm();
    },this.config.intervalMs);
  }
  progress(){
    const wall=this.wallClock(),mono=this.monoClock();
    const wallDelta=wall-this.lastWall,monoDelta=mono-this.lastMono;
    if(!Number.isFinite(wallDelta)||!Number.isFinite(monoDelta)||wallDelta<0||monoDelta<0||Math.abs(wallDelta-monoDelta)>this.config.maxClockJumpMs){this.stop('CLOCK_CHANGE');return false;}
    this.lastWall=wall;this.lastMono=mono;
    if(monoDelta>0){
      if(this.mode==='STRESS_TEST')this.model.advance(monoDelta*this.speed,monoDelta);
      else this.model.advance(monoDelta*this.speed);
    }
    return true;
  }
  toggleFastForward(){
    if(!this.mode)return false;
    if(!this.progress())return false;
    this.speed=this.speed===1?2:1;
    this.log(this.speed===2?'Fast Forward ×2 activated':'Fast Forward ×2 deactivated');
    this.notify('SPEED_CHANGED');return true;
  }
  emit(){
    if(!this.mode)return;
    const timestamp=new Date(this.wallClock()).toISOString();
    // A rapid mode switch can occur within the same millisecond. Wait for
    // real time to advance rather than inventing a measurement timestamp.
    if(this.processor.last?.source==='JS_SIMULATION' && Date.parse(timestamp)<=Date.parse(this.processor.last.timestamp)) {
      this.latestResult={outcome:'WAIT_FOR_CLOCK',reason:'Timestamp has not advanced',sequenceId:this.sequence,timestamp};
      return this.latestResult;
    }
    let values,scenario=null;
    if(this.mode==='STRESS_TEST'){
      const output=this.model.produce(this.sequence+1,this.processor.last);
      scenario=output.scenario;
      if(output.kind==='INTERRUPTED'){
        this.latestResult={outcome:'INTERRUPTED',reason:'Simulated communication interruption',sequenceId:this.sequence,timestamp,scenario};
        return this.latestResult;
      }
      values=output.values;
    }else values=this.model.sample();
    this.sequence++;
    const submitted={timestamp,sequenceId:values.sequenceId??this.sequence,source:'JS_SIMULATION',...values,validity:true};
    const result=this.processor.process(submitted);
    this.generated++;if(result.outcome==='VALID')this.accepted++;
    this.latestResult={outcome:result.outcome,reason:result.reason||null,sequenceId:submitted.sequenceId,timestamp,scenario};
    // Rejection is EXPECTED in Stress Test; Step 3 owns rejection and logging.
    if(result.outcome!=='VALID'&&this.mode!=='STRESS_TEST')this.stop(`MEASUREMENT_${result.outcome}`);
    return result;
  }
  update(){if(!this.mode||!this.progress())return;return this.emit();}
  setHidden(hidden){
    hidden=Boolean(hidden);if(hidden===this.hidden)return;
    this.hidden=hidden;
    if(this.hidden){if(this.timer!==null){this.cancel(this.timer);this.timer=null;}}
    else if(this.mode){this.update();if(this.mode)this.arm();}
  }
  getState(){return {mode:this.mode,running:!!this.mode,fastForward:this.speed===2,speed:this.speed,
    timerActive:this.timer!==null,stressRunning:this.mode==='STRESS_TEST',
    scenario:this.mode==='STRESS_TEST'?this.model?.current?.id:null,
    scenarioPhase:this.mode==='STRESS_TEST'?this.model?.phaseName:null,
    scenarioElapsedMs:this.mode==='STRESS_TEST'?this.model?.phaseElapsed:null,
    scenarioDurationMs:this.mode==='STRESS_TEST'?this.model?.current?.durationMs:null,
    overallSeverity:this.processor.severity,sequence:this.sequence,generated:this.generated,accepted:this.accepted,
    latestAcceptedSequenceId:this.processor.last?.sequenceId??null,
    latestMeasurementTimestamp:this.processor.last?.timestamp??null,
    latestReceptionTimestamp:this.processor.receivedAt===null?null:new Date(this.processor.receivedAt).toISOString(),
    simulatedElapsedMs:this.model?.elapsedMs??null,
    simulatedEnvironmentalTime:this.model?new Date(this.model.startTimeMs+this.model.elapsedMs).toISOString():null,
    environment:this.model?.diagnostics()||null,
    latestResult:this.latestResult?{...this.latestResult}:null};}
}
