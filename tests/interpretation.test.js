import test from 'node:test';
import assert from 'node:assert/strict';
import {MonitoringProcessor} from '../js/monitoring/processor.js';
import {TEST_CONFIG} from '../js/monitoring/config.js';
import {actionMessage} from '../js/monitoring/severity.js';
import {formatEc,LOG_SEVERITY_COLORS,createDashboard} from '../js/ui/dashboard.js';
const initial=Date.parse('2026-12-23T00:00:00.000Z');
function harness(){let now=initial,seq=0;const p=new MonitoringProcessor({clock:()=>now});return {p,submit:(values={})=>{now+=5000;return p.process({timestamp:new Date(now).toISOString(),sequenceId:++seq,source:'TEST',ph:6.8,ec:1000,temperature:26,validity:true,...values});}};}
test('EC displays microSiemens with precision supported by 0.1 unit step',()=>{
 assert.equal(formatEc(900),'900 µS/cm');assert.equal(formatEc(1000),'1,000 µS/cm');assert.equal(formatEc(1200),'1,200 µS/cm');assert.equal(formatEc(1000.2),'1,000.2 µS/cm');
});
test('direction-aware messages preserve severity evaluation',()=>{
 for(const [key,value,expectedCondition,fragment] of [
  ['temperature',33,'HIGH','WATER TOO WARM'],['temperature',19,'LOW','WATER TOO COLD'],
  ['ph',5.8,'ACIDIC','WATER pH TOO LOW'],['ph',8.1,'ALKALINE','WATER pH TOO HIGH'],
  ['ec',2200,'HIGH','WATER CONDUCTIVITY HIGH'],['ec',500,'LOW','WATER CONDUCTIVITY LOW']]){
   const h=harness();const r=h.submit({[key]:value});assert.equal(r.outcome,'VALID');assert.equal(r.state.conditions[key],expectedCondition);assert.ok(r.state.action.includes(fragment));assert.ok(r.state.action.includes('CHECK WATER'));assert.notEqual(r.state.severity,'NORMAL');
  }
 assert.equal(actionMessage('NORMAL'),'NO ACTIONS NEEDED');
});
test('pH 6.70 is normal initially; acidic can persist during one recovery reading',()=>{
 const h=harness();assert.equal(h.submit({ph:6.7}).state.conditions.ph,'NORMAL');
 assert.equal(h.submit({ph:6.1}).state.conditions.ph,'ACIDIC');
 assert.equal(h.submit({ph:6.7}).state.conditions.ph,'ACIDIC');
 assert.equal(h.submit({ph:6.7}).state.conditions.ph,'NORMAL');
 assert.equal(TEST_CONFIG.thresholds.ph.low,6.5);assert.equal(TEST_CONFIG.stability.recoveryReadings,2);
});
test('pH lower/upper threshold and hysteresis remain unchanged',()=>{
 const h=harness();h.submit({ph:6.8});
 assert.equal(h.submit({ph:6.49}).state.conditions.ph,'NORMAL');
 assert.equal(h.submit({ph:6.4}).state.conditions.ph,'NORMAL');
 assert.equal(h.submit({ph:6.4}).state.conditions.ph,'ACIDIC');
 h.submit({ph:6.8});assert.equal(h.submit({ph:6.8}).state.conditions.ph,'NORMAL');
 assert.equal(h.submit({ph:7.51}).state.conditions.ph,'NORMAL');
 assert.equal(h.submit({ph:7.6}).state.conditions.ph,'NORMAL');
 assert.equal(h.submit({ph:7.6}).state.conditions.ph,'ALKALINE');
 h.submit({ph:7});assert.equal(h.submit({ph:7}).state.conditions.ph,'NORMAL');
});
test('EC normal range includes 900, 1000, 1200 and excludes true crossings',()=>{
 const h=harness();for(const ec of [900,1000,1200])assert.equal(h.submit({ec}).state.conditions.ec,'NORMAL');
 assert.equal(h.submit({ec:500}).state.conditions.ec,'LOW');
 h.submit({ec:1200});assert.equal(h.submit({ec:1200}).state.conditions.ec,'NORMAL');
 assert.equal(h.submit({ec:2200}).state.conditions.ec,'HIGH');
 h.submit({ec:1200});assert.equal(h.submit({ec:1200}).state.conditions.ec,'NORMAL');
});
test('events preserve severity at creation, including recovery and rejection',()=>{
 const h=harness();h.submit();h.submit({temperature:33});
 const warning=h.p.events.find(e=>e.type==='SEVERITY'&&e.severity==='WARNING');assert.ok(warning);
 h.submit({temperature:26});h.submit({temperature:26});
 assert.equal(warning.severity,'WARNING');assert.ok(h.p.events.some(e=>e.type==='SEVERITY'&&e.severity==='NORMAL'));
 const bad=h.submit({ec:'bad'});assert.equal(bad.outcome,'INVALID');assert.equal(h.p.events.at(-1).severity,'NOTICE');
});
test('freshness logs distinguish delay and unavailable without critical environmental status',()=>{
 let now=initial;const p=new MonitoringProcessor({clock:()=>now});p.process({timestamp:new Date(now).toISOString(),sequenceId:1,source:'TEST',ph:6.8,ec:1000,temperature:26,validity:true});
 now+=11000;p.tick();assert.ok(p.events.some(e=>e.type==='FRESHNESS'&&e.severity==='NOTICE'));
 now+=10000;p.tick();assert.ok(p.events.some(e=>e.type==='FRESHNESS'&&e.severity==='UNAVAILABLE'));
 assert.equal(p.severity,'UNAVAILABLE');
});
class MockEl{
 constructor(tag='div'){this.tag=tag;this.children=[];this.textContent='';this.title='';this.style={};this.attributes={};this.hidden=false;}
 appendChild(el){this.children.push(el);return el;}
 prepend(el){this.children.unshift(el);}
 get lastElementChild(){return this.children.at(-1);}
 setAttribute(key,val){this.attributes[key]=String(val);}
 remove(){}
}
test('log indicator palette and historical colors remain fixed after later events',()=>{
 const els=new Map();const doc={getElementById(id){if(!els.has(id))els.set(id,new MockEl());return els.get(id);},createElement:tag=>new MockEl(tag)};
 const ui=createDashboard(doc);const base={measurement:null,conditions:null,severity:'UNAVAILABLE',action:'CHECK MONITORING CONNECTION',freshness:'STALE',events:[]};
 const severity=['NORMAL','NOTICE','WARNING','CRITICAL','UNAVAILABLE','OTHER'];
 const events=severity.map((s,i)=>({id:i+1,timestamp:new Date(initial+i*1000).toISOString(),type:'TEST',source:'TEST',detail:'test',severity:s}));
 ui.render({...base,events});const rows=doc.getElementById('logBody').children;
 for(let i=0;i<severity.length;i++){
  const s=severity[i],row=rows[severity.length-1-i],bar=row.children[4].children[0];
  assert.equal(bar.style.backgroundColor,LOG_SEVERITY_COLORS[s]||LOG_SEVERITY_COLORS.UNKNOWN);
  assert.equal(bar.attributes['aria-label'],`Event severity: ${LOG_SEVERITY_COLORS[s]?s:'UNKNOWN'}`);
  assert.equal(row.children[3].children[0].textContent,LOG_SEVERITY_COLORS[s]?s:'UNKNOWN');
 }
 const old=rows.at(-1).children[4].children[0].style.backgroundColor;
 ui.render({...base,severity:'NORMAL',events:[...events,{id:7,timestamp:new Date(initial+7000).toISOString(),type:'RECOVERED',source:'TEST',detail:'ok',severity:'NORMAL'}]});
 assert.equal(rows.at(-1).children[4].children[0].style.backgroundColor,old);
});
