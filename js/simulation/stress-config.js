// Step 5.5 demonstration schedule. Synthetic offsets and accelerated ramps are
// SOFTWARE-TEST disturbances, NOT physical water-quality change rates.
// Environmental phases run in simulated time; interruption runs in real time.
const phase=(id,category,durationMs,extra={})=>({id,category,durationMs,clock:'sim',...extra});
const cycle=(id,offset)=>[
 phase(`${id}_RAMP`,'ENVIRONMENT',10000,{offset,expected:id}),
 phase(`${id}_HOLD`,'ENVIRONMENT',5000,{offset,expected:id}),
 phase(`${id}_RECOVERY`,'ENVIRONMENT',10000,{offset:{ph:0,ec:0,temperature:0}}),
 phase(`${id}_STABLE`,'NORMAL',id.startsWith('TRIPLE')?10000:5000)
];
export const STRESS_CONFIG=Object.freeze({seed:'HAS-001',scenarios:[
 phase('BASELINE','NORMAL',10000),
 ...cycle('EC_HIGH',{ec:1200}),
 ...cycle('EC_LOW',{ec:-700}),
 ...cycle('TEMP_HIGH_PH_ACIDIC',{temperature:7,ph:-1.2}),
 ...cycle('PH_ALKALINE_EC_HIGH',{ph:1.2,ec:1200}),
 ...cycle('TEMP_LOW_EC_LOW',{temperature:-7,ec:-700}),
 ...cycle('TRIPLE_HIGH_ACIDIC_EC_HIGH',{temperature:7,ph:-1.2,ec:1200}),
 phase('COMMUNICATION_INTERRUPTION','COMMUNICATION',35000,{clock:'real'}),
 phase('COMMUNICATION_RECOVERY','NORMAL',10000,{clock:'real'}),
 ...['MISSING_PH','INVALID_EC','NONNUMERIC_TEMP','DUPLICATE_SEQ','OUT_OF_ORDER','IMPLAUSIBLE_PH'].map(id=>phase(id,'INVALID',5000,{failure:id,clock:'real'})),
 ...[['PUMP_INTERRUPTION','SIMULATED water pump interruption'],['FEEDER_FAILURE','SIMULATED feeder failure'],['VALVE_FAILURE','SIMULATED valve failure']].map(([id,fault])=>phase(id,'OPERATIONAL',5000,{fault,clock:'real'}))
]});
export function validateStressConfig(c){
 if(!c||typeof c.seed!=='string'||!c.seed||!Array.isArray(c.scenarios)||!c.scenarios.length)throw Error('Invalid stress configuration');
 const ids=new Set();for(const s of c.scenarios){
 if(typeof s.id!=='string'||!s.id||ids.has(s.id)||!['NORMAL','ENVIRONMENT','INVALID','COMMUNICATION','OPERATIONAL'].includes(s.category)||!['real','sim'].includes(s.clock)||!Number.isFinite(s.durationMs)||s.durationMs<=0)throw Error('Invalid stress scenario');ids.add(s.id);
 if(s.offset&&Object.entries(s.offset).some(([k,v])=>!['ph','ec','temperature'].includes(k)||!Number.isFinite(v)))throw Error('Invalid stress offset');
 }return c;
}
