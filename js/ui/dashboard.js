const SEVERITY_COLORS={NORMAL:'#008b00',NOTICE:'#947000',WARNING:'#b65c00',CRITICAL:'#a31620',UNAVAILABLE:'#555e6a'};
export function formatManilaTimestamp(iso){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Manila',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso));
  const get=type=>parts.find(part=>part.type===type)?.value||'--';
  return `${get('month')}/${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}
export const LOG_SEVERITY_COLORS=Object.freeze({NORMAL:'#008b00',NOTICE:'#2377bc',WARNING:'#df8900',CRITICAL:'#b81e2a',UNAVAILABLE:'#78818c',UNKNOWN:'#66707c'});
export function formatEc(value){return `${Number(value.toFixed(1)).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:1})} µS/cm`;}
const CONDITION_COLORS={NORMAL:'#00f000',LOW:'#ffbc31',HIGH:'#ffbc31',ACIDIC:'#ffbc31',ALKALINE:'#ffbc31'};
export function createDashboard(document){
  const get=id=>document.getElementById(id);
  const nodes={overall:get('overallStatus'),action:get('actionMessage'),icon:get('statusIcon'),note:get('monitorNote'),logs:get('logBody'),
    values:{ph:get('valuePh'),ec:get('valueEc'),temperature:get('valueTemperature')},
    conditions:{ph:get('conditionPh'),ec:get('conditionEc'),temperature:get('conditionTemperature')},
    times:{ph:get('timePh'),ec:get('timeEc'),temperature:get('timeTemperature')},
    bars:{ph:get('barPh'),ec:get('barEc'),temperature:get('barTemperature')}};
  const cache=new WeakMap();
  const set=(el,text)=>{if(el&&cache.get(el)!==text){el.textContent=text;cache.set(el,text);}};
  const style=(el,key,value)=>{if(el&&el.style[key]!==value)el.style[key]=value;};
  let lastEventId=0;
  let simulationMode='INACTIVE';
  let simulationLabel='REALISTIC DATA ALGO';
  let lastState=null;
  function render(state){
    lastState=state;
    const m=state.measurement,stale=state.freshness==='STALE';
    const severity=stale?'UNAVAILABLE':state.severity;
    set(nodes.overall,severity);style(nodes.overall,'backgroundColor',SEVERITY_COLORS[severity]);
    set(nodes.action,state.action);
    if(nodes.action)nodes.action.classList?.toggle('multi-condition',!stale&&(state.alerts?.length||0)>1);
    if(nodes.action)nodes.action.classList?.toggle('last-known-conditions',stale&&(state.alerts?.length||0)>0);
    if(nodes.icon)nodes.icon.hidden=severity!=='NORMAL';
    set(nodes.note,simulationMode==='RUNNING'?(stale?'SIMULATED DATA · UPDATES STALE':state.freshness==='DELAYED'?'SIMULATED DATA · UPDATES DELAYED':'SIMULATED DATA · '+simulationLabel):simulationMode==='STOPPED'?(stale?'INACTIVE SIMULATED DATA · UNAVAILABLE':'INACTIVE SIMULATED DATA · LAST READING'):!m?'NO CURRENT MEASUREMENTS · PROVISIONAL TEST CONFIG':stale?'LAST READING · DATA UNAVAILABLE':state.freshness==='DELAYED'?'UPDATES DELAYED · PROVISIONAL TEST CONFIG':'PROVISIONAL TEST CONFIG · NO LIVE SOURCE');
    for(const key of ['ph','ec','temperature']){
      const val=!m?'--':key==='ec'?formatEc(m.ec):key==='temperature'?m.temperature.toFixed(1)+' °C':m.ph.toFixed(2);
      set(nodes.values[key],val);
      set(nodes.conditions[key],!m?'UNAVAILABLE':state.conditions[key]);
      const light=document.documentElement?.dataset?.theme==='light';const color=!m||stale?(light?'#586779':'#aab4be'):light?(state.conditions[key]==='NORMAL'?'#087a2c':'#995100'):CONDITION_COLORS[state.conditions[key]];
      style(nodes.conditions[key],'color',color);style(nodes.bars[key],'backgroundColor',color);
      set(nodes.times[key],m?formatManilaTimestamp(m.timestamp):'--');
    }
    if(nodes.logs){
      for(const e of state.events){if(e.id<=lastEventId)continue;
        const row=document.createElement('tr');
        const values=[String(e.id),formatManilaTimestamp(e.timestamp),e.source,e.type];
        for(const value of values){const cell=document.createElement('td');cell.textContent=value;cell.title=e.detail;row.appendChild(cell);}
        const severity=LOG_SEVERITY_COLORS[e.severity]?e.severity:'UNKNOWN';
        const statusCell=row.children[3];
        const label=document.createElement('small');label.className='log-severity-label';label.textContent=severity;statusCell.appendChild(label);
        const mark=document.createElement('td');const bar=document.createElement('span');bar.className='log-indicator';
        bar.style.backgroundColor=LOG_SEVERITY_COLORS[severity];
        bar.setAttribute('aria-label',`Event severity: ${severity}`);
        bar.title=`${severity}: ${e.detail}`;
        mark.appendChild(bar);row.appendChild(mark);
        nodes.logs.prepend(row);lastEventId=e.id;
      }
      while(nodes.logs.children.length>60)nodes.logs.lastElementChild.remove();
    }
  }
  return {render,setSimulationMode(mode,label){simulationMode=mode;if(label)simulationLabel=label;if(lastState)render(lastState);}};
}
