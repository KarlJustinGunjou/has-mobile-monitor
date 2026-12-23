import {positionPopup} from './ui/popup-position.js';
import {initTheme} from './ui/theme.js';
'use strict';
import {MonitoringProcessor} from './monitoring/processor.js';
import {createDashboard} from './ui/dashboard.js';
import {SimulationController} from './simulation/simulation-controller.js';
const trigger=document.getElementById('simulateButton');
const menu=document.getElementById('simulationMenu');
const wrapper=document.getElementById('simulateWrap');
const realisticButton=document.getElementById('realisticModeButton');
const stressButton=document.getElementById('stressModeButton');
const modeButtons={REALISTIC_DATA_ALGO:realisticButton,STRESS_TEST:stressButton,HIGH_TEMP:document.getElementById('highTempButton'),LOW_TEMP:document.getElementById('lowTempButton'),ACIDIC:document.getElementById('acidicButton'),ALKALINE:document.getElementById('alkalineButton'),EC_HIGH:document.getElementById('ecHighButton'),EC_LOW:document.getElementById('ecLowButton')};
const fastForwardButton=document.getElementById('fastForwardButton');
const dashboard=createDashboard(document);
const monitoring=new MonitoringProcessor({onChange:state=>dashboard.render(state)});
const simulation=new SimulationController({processor:monitoring,onState:({mode,speed})=>{
  if(trigger)trigger.textContent=mode?'SIMULATING':'SIMULATE';
  for(const [key,button] of Object.entries(modeButtons)){
    if(!button)continue;
    const selected=mode===key;
    button.classList.toggle('active-mode',selected);
    button.setAttribute('aria-pressed',String(selected));
    button.textContent=(selected?'✓ ':'')+key.replaceAll('_',' ')+(key==='REALISTIC_DATA_ALGO'?'':'');
  }
  if(fastForwardButton){fastForwardButton.disabled=!mode;fastForwardButton.setAttribute('aria-pressed',String(!!mode&&speed===2));fastForwardButton.textContent=speed===2&&mode?'FAST FORWARD ×2 - ON':'FAST FORWARD ×2';}
  dashboard.setSimulationMode(mode?'RUNNING':'STOPPED',mode==='STRESS_TEST'?'STRESS TEST':mode==='REALISTIC_DATA_ALGO'?'REALISTIC DATA ALGO':mode?.replaceAll('_',' '));
}});
if(trigger&&menu&&wrapper){
  // Portal outside the fixed app-shell so no ancestor can clip the popup.
  document.body.appendChild(menu);
  const reposition=()=>{if(!menu.hidden)positionPopup(menu,trigger);};
  const setMenuOpen=open=>{menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(open){positionPopup(menu,trigger);menu.scrollTop=0;}};
  window.addEventListener('resize',reposition);
  window.visualViewport?.addEventListener('resize',reposition);
  window.visualViewport?.addEventListener('scroll',reposition);
  trigger.addEventListener('click',()=>setMenuOpen(menu.hidden));
  document.addEventListener('pointerdown',event=>{if(!wrapper.contains(event.target)&&!menu.contains(event.target))setMenuOpen(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!menu.hidden){setMenuOpen(false);trigger.focus();}});
  realisticButton?.addEventListener('click',()=>{simulation.selectMode('REALISTIC_DATA_ALGO');setMenuOpen(false);});
  stressButton?.addEventListener('click',()=>{simulation.selectMode('STRESS_TEST');setMenuOpen(false);});
  for(const key of ['HIGH_TEMP','LOW_TEMP','ACIDIC','ALKALINE','EC_HIGH','EC_LOW'])modeButtons[key]?.addEventListener('click',()=>{simulation.selectMode(key);setMenuOpen(false);});
  fastForwardButton?.addEventListener('click',()=>{simulation.toggleFastForward();});
}
initTheme(document,globalThis.localStorage,()=>dashboard.render(monitoring.snapshot()));
dashboard.render(monitoring.snapshot());
setInterval(()=>monitoring.tick(),1000);
document.addEventListener('visibilitychange',()=>{
  simulation.setHidden(document.hidden);
  if(!document.hidden)monitoring.tick();
});
window.addEventListener('pageshow',()=>{simulation.setHidden(document.hidden);monitoring.tick();});
window.addEventListener('pagehide',()=>simulation.setHidden(true));
window.HASMonitoring=Object.freeze({processMeasurement:measurement=>monitoring.process(measurement),getState:()=>monitoring.snapshot(),checkFreshness:()=>monitoring.tick()});

// Development-only, read-only snapshot. No automatic console logging.
window.HASDiagnostics=Object.freeze({getSnapshot:()=>simulation.getState()});
