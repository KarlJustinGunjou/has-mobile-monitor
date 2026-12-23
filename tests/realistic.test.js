import test from 'node:test';
import assert from 'node:assert/strict';
import {RealisticModel} from '../js/simulation/realistic-model.js';
import {REALISTIC_CONFIG} from '../js/simulation/realistic-config.js';
import {SimulationController} from '../js/simulation/simulation-controller.js';
import {MonitoringProcessor} from '../js/monitoring/processor.js';
const start=Date.parse('2026-12-22T08:00:00.000Z');
const sequence=[0,5000,5000,5100,4900,60000,300000];
function model(seed='HAS-001'){return new RealisticModel({seed,startTimeMs:start});}
function run(seed='HAS-001'){const m=model(seed);return sequence.map(dt=>{m.advance(dt);return m.sample();});}
function harness(){let wall=start,mono=0,next=1;const timers=new Map();const p=new MonitoringProcessor({clock:()=>wall});const c=new SimulationController({processor:p,wallClock:()=>wall,monoClock:()=>mono,schedule:(fn,ms)=>{const id=next++;timers.set(id,{fn,ms});return id;},cancel:id=>timers.delete(id)});
  return {p,c,timers,advance:ms=>{wall+=ms;mono+=ms;},clockShift:ms=>{wall+=ms;},fire:()=>{const [id,t]=timers.entries().next().value;timers.delete(id);t.fn();}};}
test('identical seed, time and config reproduce exactly',()=>assert.deepEqual(run(),run()));
test('different seeds produce different valid sequences',()=>{assert.notDeepEqual(run('HAS-001'),run('HAS-002'));for(const r of run('HAS-002'))assert.ok(r.ph>=0&&r.ec>0&&r.temperature>0);});
test('fixed seed restart reproduces initial sequence',()=>{const first=run(),second=run();assert.deepEqual(first,second);});
test('initial temperature target equals environmental initial state',()=>{const m=model();assert.equal(m.targetTemperature(0),26);assert.equal(m.snapshot().state.temperature,26);});
test('five-second changes are small and stateful',()=>{const m=model();let last=m.snapshot().state;for(let i=0;i<720;i++){const now=m.advance(5000);assert.ok(Math.abs(now.ph-last.ph)<0.01);assert.ok(Math.abs(now.ec-last.ec)<10);assert.ok(Math.abs(now.temperature-last.temperature)<0.1);last=now;}});
test('environmental drift is bounded over multiple days and can change direction',()=>{const m=model();let last=m.snapshot().state,up=false,down=false;for(let i=0;i<30*24;i++){const now=m.advance(3600000);if(now.ec>last.ec)up=true;if(now.ec<last.ec)down=true;assert.ok(now.ph>=6&&now.ph<=8);assert.ok(now.ec>=400&&now.ec<=2000);last=now;}assert.ok(up&&down);});
test('sensor precision and repeated values',()=>{const m=model();let repeated=0,prev=null;for(let i=0;i<200;i++){m.advance(5000);const r=m.sample();assert.ok(Math.abs(r.ph*100-Math.round(r.ph*100))<1e-6);assert.ok(Math.abs(r.ec*10-Math.round(r.ec*10))<1e-6);assert.ok(Math.abs(r.temperature*10-Math.round(r.temperature*10))<1e-6);if(prev&&prev.ph===r.ph)repeated++;prev=r;}assert.ok(repeated>0);});
test('sampling noise does not modify environmental state',()=>{const m=model(),before=m.snapshot();m.sample();m.sample();assert.deepEqual(m.snapshot(),before);});
test('initial reading, five-second scheduling, one timer, valid pipeline',()=>{const h=harness();h.c.start();assert.equal(h.p.last.source,'JS_SIMULATION');assert.equal(h.c.sequence,1);assert.equal(h.timers.size,1);assert.equal(h.p.severity,'NORMAL');h.advance(5000);h.fire();assert.equal(h.c.sequence,2);assert.equal(h.timers.size,1);assert.equal(h.p.last.sequenceId,2);});
test('stop cancels timer and preserves last reading',()=>{const h=harness();h.c.start();const old=h.p.last;h.c.stop();assert.equal(h.timers.size,0);assert.deepEqual(h.p.last,old);assert.equal(h.c.mode,null);assert.ok(h.p.events.some(e=>e.detail.includes('stopped')));});
test('restart creates a new session and monotonically increasing sequence',()=>{const h=harness();h.c.start();h.c.stop();h.advance(1000);h.c.start();assert.equal(h.c.sequence,2);assert.equal(h.p.last.sequenceId,2);assert.equal(h.timers.size,1);});
test('backgrounding cancels timer and resumes with one current reading',()=>{const h=harness();h.c.start();h.c.setHidden(true);assert.equal(h.timers.size,0);h.advance(3600000);h.c.setHidden(false);assert.equal(h.c.sequence,2);assert.equal(h.timers.size,1);assert.equal(h.p.freshness,'FRESH');});
test('system clock discontinuity stops safely',()=>{const h=harness();h.c.start();h.advance(5000);h.clockShift(-60000);h.fire();assert.equal(h.c.mode,null);assert.equal(h.timers.size,0);assert.equal(h.c.sequence,1);});
test('stopping and waiting results in stale unavailable status',()=>{const h=harness();h.c.start();h.c.stop();h.advance(21000);h.p.tick();assert.equal(h.p.severity,'UNAVAILABLE');});
test('event logging is meaningful, not one entry per reading',()=>{const h=harness();h.c.start();for(let i=0;i<10;i++){h.advance(5000);h.fire();}assert.ok(h.p.events.length<11);assert.ok(h.p.events.some(e=>e.type==='SIMULATION'));});
test('duplicate visibility resume events do not generate extra readings',()=>{const h=harness();h.c.start();h.c.setHidden(true);h.advance(5000);h.c.setHidden(false);h.c.setHidden(false);assert.equal(h.c.sequence,2);assert.equal(h.timers.size,1);});
test('Step 6 forced modes remain reserved in HTML without enabled controls',async()=>{const fs=await import('node:fs/promises');const html=await fs.readFile(new URL('../index.html',import.meta.url),'utf8');assert.match(html,/id="realisticModeButton"/);assert.match(html,/id="stressModeButton"/);for(const id of ['highTempButton','lowTempButton','acidicButton','alkalineButton','ecHighButton','ecLowButton'])assert.ok(html.includes(`id="${id}"`));});
test('fast forward doubles environmental elapsed time without extra readings or timer',()=>{
 const h=harness();h.c.start();h.advance(5000);h.fire();
 const timerId=[...h.timers.keys()][0];h.advance(2500);assert.equal(h.c.toggleFastForward(),true);
 assert.equal(h.c.speed,2);assert.equal(h.c.sequence,2);assert.equal(h.timers.size,1);assert.equal([...h.timers.keys()][0],timerId);
 assert.equal(h.c.model.elapsedMs,7500);h.advance(2500);h.fire();
 assert.equal(h.c.model.elapsedMs,12500);assert.equal(h.c.sequence,3);assert.equal(h.timers.size,1);
 assert.equal(h.p.last.source,'JS_SIMULATION');assert.equal(h.p.freshness,'FRESH');
});
test('fast forward deactivation returns to 1x without state reset',()=>{
 const h=harness();h.c.start();h.advance(5000);h.c.toggleFastForward();
 h.advance(5000);h.fire();const before=h.c.model.elapsedMs;
 h.c.toggleFastForward();assert.equal(h.c.speed,1);h.advance(5000);h.fire();
 assert.equal(h.c.model.elapsedMs,before+5000);assert.equal(h.c.sequence,3);
});
test('speed-change sequence reproducible and different schedules differ',()=>{
 function sequenceFor(speeds){const h=harness();h.c.start({seed:'HAS-001',startTimeMs:start});const readings=[h.p.last];for(let i=0;i<10;i++){
  if(speeds.includes(i))h.c.toggleFastForward();h.advance(5000);h.fire();readings.push({...h.p.last});
 }return {readings,environment:h.c.model.snapshot()};}
 assert.deepEqual(sequenceFor([2,7]),sequenceFor([2,7]));
 assert.notDeepEqual(sequenceFor([2,7]).environment,sequenceFor([1,8]).environment);
});
test('fast forward remains 2x after background resume, no backfill',()=>{
 const h=harness();h.c.start();h.c.toggleFastForward();h.c.setHidden(true);h.advance(60000);h.c.setHidden(false);
 assert.equal(h.c.speed,2);assert.equal(h.c.model.elapsedMs,120000);assert.equal(h.c.sequence,2);assert.equal(h.timers.size,1);
});
test('stop and restart reset speed to 1x',()=>{
 const h=harness();h.c.start();h.c.toggleFastForward();h.c.stop();assert.equal(h.c.speed,1);
 h.advance(1000);h.c.start();assert.equal(h.c.speed,1);assert.equal(h.c.sequence,2);
});
test('diagnostic snapshot exposes time, source measurements and processing result',()=>{
 const h=harness();h.c.start();const d=h.c.getState();assert.equal(d.running,true);assert.equal(d.speed,1);
 assert.equal(d.latestResult.outcome,'VALID');assert.equal(d.latestAcceptedSequenceId,1);
 assert.equal(d.latestMeasurementTimestamp,h.p.last.timestamp);
 assert.ok(d.environment.measurementNoise);assert.ok(d.environment.reported);
 assert.equal(d.environment.reported.ec,h.p.last.ec);
});
