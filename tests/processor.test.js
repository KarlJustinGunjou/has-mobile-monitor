import test from 'node:test';
import assert from 'node:assert/strict';
import {MonitoringProcessor} from '../js/monitoring/processor.js';
import {TEST_CONFIG,validateConfig} from '../js/monitoring/config.js';
const start=Date.parse('2026-12-22T08:00:00.000Z');
function setup(){let now=start;const p=new MonitoringProcessor({clock:()=>now});let seq=0;return {p,advance:ms=>now+=ms,make:(changes={})=>({timestamp:new Date(now).toISOString(),sequenceId:++seq,source:'TEST',ph:7,ec:1200,temperature:26,validity:true,...changes})};}
const cases=[
 ['normal',{},'NORMAL','NORMAL'],
 ['acidic',{ph:5.8},'ACIDIC','WARNING'],
 ['alkaline',{ph:8.1},'ALKALINE','WARNING'],
 ['high temperature',{temperature:33},'HIGH','WARNING'],
 ['low temperature',{temperature:19},'LOW','WARNING'],
 ['high EC',{ec:2100},'HIGH','WARNING'],
 ['low EC',{ec:500},'LOW','WARNING']
];
for(const [name,values,condition,severity] of cases)test(`valid ${name}`,()=>{const s=setup();const r=s.p.process(s.make(values));assert.equal(r.outcome,'VALID');const key=Object.hasOwn(values,'ph')?'ph':Object.hasOwn(values,'ec')?'ec':'temperature';assert.equal(r.state.conditions[key],condition);assert.equal(r.state.severity,severity);});
test('missing field and non-numeric values rejected',()=>{const s=setup();const missing=s.make();delete missing.ph;assert.equal(s.p.process(missing).outcome,'INVALID');assert.equal(s.p.process(s.make({ec:'1200'})).outcome,'INVALID');assert.equal(s.p.snapshot().measurement,null);});
test('duplicate and out-of-order rejected without overwriting',()=>{const s=setup(),first=s.make();assert.equal(s.p.process(first).outcome,'VALID');assert.equal(s.p.process(first).outcome,'DUPLICATE');s.advance(1000);assert.equal(s.p.process(s.make({sequenceId:0})).outcome,'OUT_OF_ORDER');assert.equal(s.p.snapshot().measurement.sequenceId,first.sequenceId);});
test('hysteresis blocks small fluctuations and confirmed crossing transitions',()=>{const s=setup();s.p.process(s.make());for(const ph of [6.49,6.51,6.48,6.52]){s.advance(1000);assert.equal(s.p.process(s.make({ph})).state.conditions.ph,'NORMAL');}s.advance(1000);assert.equal(s.p.process(s.make({ph:6.3})).state.conditions.ph,'NORMAL');s.advance(1000);assert.equal(s.p.process(s.make({ph:6.3})).state.conditions.ph,'ACIDIC');s.advance(1000);assert.equal(s.p.process(s.make({ph:7})).state.conditions.ph,'ACIDIC');s.advance(1000);assert.equal(s.p.process(s.make({ph:7})).state.conditions.ph,'NORMAL');});
test('delayed, stale and recovery without fabricated readings',()=>{const s=setup();s.p.process(s.make());s.advance(11000);assert.equal(s.p.tick().freshness,'DELAYED');assert.equal(s.p.snapshot().measurement.ph,7);s.advance(10000);assert.equal(s.p.tick().severity,'UNAVAILABLE');assert.equal(s.p.snapshot().freshness,'STALE');s.advance(1000);const recovered=s.p.process(s.make());assert.equal(recovered.outcome,'VALID');assert.equal(recovered.state.freshness,'FRESH');assert.equal(recovered.state.severity,'NORMAL');});
test('stale at arrival cannot appear current',()=>{const s=setup();const r=s.p.process(s.make({timestamp:new Date(start-30000).toISOString()}));assert.equal(r.outcome,'VALID');assert.equal(r.state.freshness,'STALE');assert.equal(r.state.severity,'UNAVAILABLE');});
test('invalid readings do not confirm recovery',()=>{const s=setup();s.p.process(s.make({ph:5.8}));s.advance(1000);s.p.process(s.make({ph:7}));s.advance(1000);s.p.process(s.make({ph:7,validity:false}));assert.equal(s.p.snapshot().conditions.ph,'ACIDIC');s.advance(1000);s.p.process(s.make({ph:7}));assert.equal(s.p.snapshot().conditions.ph,'NORMAL');});
test('event log bounded and repeated rejects throttled',()=>{const s=setup();const invalid=s.make({ph:'bad'});s.p.process(invalid);s.p.process(invalid);assert.equal(s.p.events.filter(e=>e.type==='REJECTED').length,1);for(let i=0;i<100;i++){s.advance(1000);s.p.process(s.make({ph:i%2?5:8}));}assert.ok(s.p.events.length<=TEST_CONFIG.logs.limit);});
test('configuration rejects inverted thresholds',()=>{const c=structuredClone(TEST_CONFIG);c.thresholds.ph.low=9;assert.throws(()=>validateConfig(c));});
test('measurement timestamp is retained, separate from receipt time',()=>{const s=setup();const ts=new Date(start-3000).toISOString();const r=s.p.process(s.make({timestamp:ts}));assert.equal(r.state.measurement.timestamp,ts);assert.equal(r.state.receivedAt,start);});
