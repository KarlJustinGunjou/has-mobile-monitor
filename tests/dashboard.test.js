import test from 'node:test';
import assert from 'node:assert/strict';
import {createDashboard,formatManilaTimestamp} from '../js/ui/dashboard.js';
import {MonitoringProcessor} from '../js/monitoring/processor.js';
class Element{
 constructor(tag='div'){this.tag=tag;this.textContent='';this.style={};this.children=[];this.title='';this.hidden=false;this.attributes={};}
 setAttribute(name,value){this.attributes[name]=String(value);}
 appendChild(el){this.children.push(el);return el;}
 prepend(el){this.children.unshift(el);}
 get lastElementChild(){return this.children.at(-1);}
 remove(){this._removed=true;}
}
function mockDocument(){const elements=new Map();return {getElementById(id){if(!elements.has(id))elements.set(id,new Element());return elements.get(id);},createElement:tag=>new Element(tag),elements};}
test('Asia/Manila timestamp shows seconds and does not depend on browser locale',()=>{
 assert.equal(formatManilaTimestamp('2026-12-22T08:00:00.000Z'),'12/22 16:00:00');
 assert.equal(formatManilaTimestamp('2026-12-22T08:00:05.000Z'),'12/22 16:00:05');
});
test('accepted five-second measurements reach the three timestamp DOM nodes',()=>{
 let now=Date.parse('2026-12-22T08:00:00Z');const d=mockDocument(),ui=createDashboard(d);
 const p=new MonitoringProcessor({clock:()=>now,onChange:s=>ui.render(s)});
 for(let i=1;i<=3;i++){
  const timestamp=new Date(now).toISOString();assert.equal(p.process({timestamp,sequenceId:i,source:'JS_SIMULATION',ph:6.8,ec:1000,temperature:26,validity:true}).outcome,'VALID');
  for(const id of ['timePh','timeEc','timeTemperature'])assert.equal(d.getElementById(id).textContent,formatManilaTimestamp(timestamp));
  now+=5000;
 }
 assert.equal(p.last.sequenceId,3);
 assert.equal(d.getElementById('valueEc').textContent,'1,000 µS/cm');
});
