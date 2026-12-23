// PROVISIONAL SOFTWARE-TEST VALUES ONLY. NOT biological recommendations.
export const TEST_CONFIG = Object.freeze({
  limits: {ph:[0,14], ec:[0,100000], temperature:[-10,80]},
  thresholds: {ph:{low:6.5,high:7.5}, ec:{low:800,high:1800}, temperature:{low:22,high:30}},
  severity: {ph:{warning:0.3,critical:0.8},ec:{warning:200,critical:600},temperature:{warning:2,critical:5}},
  stability: {confirmationReadings:2, recoveryReadings:2, hysteresis:{ph:0.05,ec:30,temperature:0.3}},
  freshness:{freshMs:10000,delayedMs:20000,futureToleranceMs:5000},
  logs:{limit:60,rejectionCooldownMs:30000}
});
export function validateConfig(config){
  for(const key of ['ph','ec','temperature']){
    const [min,max]=config.limits[key], t=config.thresholds[key], s=config.severity[key], h=config.stability.hysteresis[key];
    if(![min,max,t.low,t.high,s.warning,s.critical,h].every(Number.isFinite)||!(min<t.low&&t.low<t.high&&t.high<max)||s.warning<=0||s.critical<=s.warning||h<0||h>=(t.high-t.low)/2) throw Error(`Invalid configuration: ${key}`);
  }
  const f=config.freshness,st=config.stability,l=config.logs;
  if(!Number.isFinite(f.freshMs)||!Number.isFinite(f.delayedMs)||f.freshMs<=0||f.delayedMs<=f.freshMs||!Number.isFinite(f.futureToleranceMs)||f.futureToleranceMs<0||!Number.isInteger(st.confirmationReadings)||st.confirmationReadings<1||!Number.isInteger(st.recoveryReadings)||st.recoveryReadings<1||!Number.isInteger(l.limit)||l.limit<1||!Number.isFinite(l.rejectionCooldownMs)||l.rejectionCooldownMs<0) throw Error('Invalid timing or retention configuration');
  return config;
}
