// FNV-1a string hash and Mulberry32 PRNG; independent streams per process.
function hash(text){let h=2166136261;for(let i=0;i<text.length;i++){h^=text.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
export function createRandom(seed,stream){let state=hash(`${seed}|${stream}`);return ()=>{state=(state+0x6D2B79F5)>>>0;let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};}
export function centered(rng){return rng()*2-1;}
// Bounded, zero-centered stochastic sample; variance grows with elapsed time.
export function stochasticOU(rng,dtSeconds,tauSeconds,stationarySigma){
  const factor=Math.sqrt(Math.max(0,1-Math.exp(-2*dtSeconds/tauSeconds)));
  return centered(rng)*Math.sqrt(3)*stationarySigma*factor;
}
