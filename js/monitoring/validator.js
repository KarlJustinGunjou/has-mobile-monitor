export function validateMeasurement(m, config, previous, now){
  if(!m||typeof m!=='object'||Array.isArray(m)) return {outcome:'INVALID',reason:'Not an object'};
  for(const field of ['timestamp','sequenceId','source','ph','ec','temperature','validity']) if(!Object.hasOwn(m,field)) return {outcome:'INVALID',reason:`Missing ${field}`};
  if(typeof m.source!=='string'||!['JS_SIMULATION','ESP32_SIMULATION','ESP32_SENSOR','TEST'].includes(m.source)) return {outcome:'INVALID',reason:'Invalid source'};
  if(!Number.isSafeInteger(m.sequenceId)||m.sequenceId<0) return {outcome:'INVALID',reason:'Invalid sequenceId'};
  if(m.validity!==true && !(m.validity&&typeof m.validity==='object'&&m.validity.valid===true)) return {outcome:'INVALID',reason:'Invalid measurement flag'};
  if(typeof m.timestamp!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(m.timestamp)) return {outcome:'INVALID',reason:'Timestamp must include timezone'};
  const ms=Date.parse(m.timestamp);
  if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==m.timestamp.slice(0,10) && m.timestamp.endsWith('Z')) return {outcome:'INVALID',reason:'Invalid timestamp'};
  if(ms>now+config.freshness.futureToleranceMs) return {outcome:'INVALID',reason:'Future timestamp'};
  for(const key of ['ph','ec','temperature']){
    if(typeof m[key]!=='number'||!Number.isFinite(m[key])) return {outcome:'INVALID',reason:`Invalid ${key} number`};
    const [lo,hi]=config.limits[key];
    if(m[key]<lo||m[key]>hi) return {outcome:'INVALID',reason:`${key} outside technical validation limits`};
  }
  const prior=previous.get(m.source);
  if(prior){
    if(m.sequenceId===prior.sequenceId) return {outcome:'DUPLICATE',reason:'Repeated source sequence'};
    if(m.sequenceId<prior.sequenceId||ms<prior.ms) return {outcome:'OUT_OF_ORDER',reason:'Older source sequence or timestamp'};
    if(ms===prior.ms) return {outcome:'DUPLICATE',reason:'Repeated source timestamp'};
  }
  return {outcome:'VALID',ms};
}
