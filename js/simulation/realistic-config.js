// Researcher-approved illustrative SOFTWARE TEST parameters; not field-derived measurements.
// Output steps follow documented register divisors, NOT verified sensor accuracy.
export const REALISTIC_CONFIG = Object.freeze({
  seed:'HAS-001', intervalMs:5000, maxElapsedMs:7*86400000,
  initial:{ph:6.8,ec:1000,temperature:26},
  ph:{driftPerDay:-0.01,trendAmplitude:0.04,trendPeriodDays:4,targetTauDays:1,
    responseHours:8,processSigma:0.003,measurementNoise:0.01,resolution:0.01,
    environmentalBounds:[6.0,8.0]},
  ec:{driftPerDay:10,trendAmplitude:40,trendPeriodDays:5,targetTauDays:1.5,
    responseHours:10,processSigma:2,measurementNoise:3,resolution:0.1,
    environmentalBounds:[400,2000]},
  temperature:{dailyAmplitude:1.2,responseHours:3,processSigma:0.015,
    measurementNoise:0.05,resolution:0.1,environmentalBounds:[18,34]},
  // Independent environmental target noise (stationary standard deviation).
  targetNoise:{ph:0.012,ec:12},
  // Physical evolution is capped for extreme elapsed intervals; no backfill is emitted.
  maxClockJumpMs:15000
});
export function validateRealisticConfig(c){
  if(typeof c.seed!=='string'||!c.seed||!Number.isFinite(c.intervalMs)||c.intervalMs<=0||!Number.isFinite(c.maxElapsedMs)||c.maxElapsedMs<=0)throw Error('Invalid simulation seed or timing');
  for(const key of ['ph','ec','temperature']){
    const p=c[key];
    if(!Number.isFinite(c.initial[key])||!Number.isFinite(p.responseHours)||p.responseHours<=0||!Number.isFinite(p.processSigma)||p.processSigma<0||!Number.isFinite(p.measurementNoise)||p.measurementNoise<0||!Number.isFinite(p.resolution)||p.resolution<=0||!Array.isArray(p.environmentalBounds)||p.environmentalBounds.length!==2||!p.environmentalBounds.every(Number.isFinite)||p.environmentalBounds[0]>=p.environmentalBounds[1]||c.initial[key]<p.environmentalBounds[0]||c.initial[key]>p.environmentalBounds[1])throw Error(`Invalid ${key} simulation settings`);
  }
  for(const key of ['ph','ec']){const p=c[key];if(![p.driftPerDay,p.trendAmplitude,p.trendPeriodDays,p.targetTauDays,c.targetNoise[key]].every(Number.isFinite)||p.trendPeriodDays<=0||p.targetTauDays<=0||c.targetNoise[key]<0)throw Error(`Invalid ${key} trend`);}
  if(!Number.isFinite(c.temperature.dailyAmplitude)||c.temperature.dailyAmplitude<0||!Number.isFinite(c.maxClockJumpMs)||c.maxClockJumpMs<0)throw Error('Invalid temperature or clock configuration');
  return c;
}
