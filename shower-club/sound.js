// Short UI sounds only. The offline renderer uses these same mono samples.
function echoPCM(kind,motif=0,combo=1,sampleRate=48000){
  const m=motif===2?2:motif===1?1:0;
  const tier=kind!=='burst'?0:combo>=5?2:combo>=3?1:0;
  if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)return new Float32Array(0);
  // Offset, duration, initial bubble resonance, upward sweep, level and spray.
  const reverse=kind==='burst'&&tier===2,crest=.27;
  let drops;
  switch(kind){
    case 'send': drops=[[0,.108,745,820,.081,.18]];break;
    case 'land':
      // A broad drop, then the uneven patter of droplets leaving the shoulder.
      drops=[[0,.127,357,361,.082,.31],[.019,.092,829,607,.029,.24],
             [.046,.084,1301,494,.019,.21],[.085,.11,581,403,.028,.28],
             [.109,.073,991,381,.015,.30],[.151,.079,1419,625,.011,.34]];
      break;
    case 'catch': drops=[[0,.143,593,914,.090,.12]];break;
    case 'drift': drops=[[0,.213,780,-318,.047,.30]];break;
    case 'burst':
      drops=[[0,.178,357,485,.106,.42],[.016,.094,822,740,.047,.46],
             [.067,.125,1347,654,.034,.38],[.143,.127,1053,584,.024,.27]];
      if(tier>=1)drops.push([.104,.095,1757,413,.024,.29]);
      if(reverse){
        // The longer first part is played backwards, pulling the water up.
        // A separate normal splash at the crest keeps the release crisp.
        drops=[[0,.24,415,542,.063,.31],[.023,.19,830,611,.044,.34],
               [.058,.127,1110,458,.029,.29],[.096,.119,679,440,.016,.32],
               [crest,.058,344,506,.096,.40],[crest+.007,.045,989,707,.039,.28],
               [crest+.024,.031,1483,524,.026,.25],[crest+.015,.04,729,671,.024,.32]];
      }
      break;
    default:return new Float32Array(0);
  }
  const pcm=new Float32Array(Math.ceil(Math.max(...drops.map(d=>d[0]+d[1]))*sampleRate));
  const tint=[1,1.16,.86][m], speed=[1,.86,1.24][m];
  let seed=(m+1)*1531+tier;
  for(const [delay,length,base,sweep,amp,spray] of drops){
    const first=Math.round(delay*sampleRate),n=Math.floor(length*sampleRate);
    const k=1-Math.exp(-2*Math.PI*1820/sampleRate);
    let phase=0,noise=0;
    for(let j=0;j<n;j++){
      const t=j/sampleRate;
      const freq=tint*(base+sweep*(1-Math.exp(-speed*33*t)));
      phase+=2*Math.PI*freq/sampleRate;
      // Soft onset, short filtered turbulence at impact, then a decaying chirp.
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      noise+=k*(seed/2147483648-1-noise);
      const a=Math.min(1,t/.003,(n-j-1)/(.010*sampleRate));
      const env=a*a*(3-2*a)*Math.exp(-5.7*t/length);
      const idx=reverse&&delay<crest?Math.round(crest*sampleRate)-1-first-j:first+j;
      pcm[idx]+=amp*env*(Math.sin(phase)+.095*Math.sin(phase*1.89)+spray*noise*Math.exp(-158*t));
    }
  }
  // Band-limited spray under the discrete drops. Keep the onset clear of
  // clicks and the high end soft on a phone speaker.
  if(reverse||kind==='land'){
    const fast=1-Math.exp(-2*Math.PI*2050/sampleRate),slow=1-Math.exp(-2*Math.PI*460/sampleRate);
    const n=Math.floor((reverse?crest:.21)*sampleRate);
    let hi=0,lo=0;
    for(let j=0;j<n;j++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const v=seed/2147483648-1;
      hi+=fast*(v-hi);lo+=slow*(v-lo);
      const k=(reverse?n-1-j:j)/(n-1);
      const env=Math.min(1,k*14)*(1-k)**2;
      pcm[j]+=(hi-lo)*env*(reverse?.091:.060)*Math.sqrt(sampleRate/48000);
    }
  }
  for(let i=0;i<pcm.length;i++)pcm[i]=.16*Math.tanh(pcm[i]/.16);
  return pcm;
}

// Explicit opt-in. The caller stops this output before requesting a microphone.
class EchoSounds {
  constructor(){
    this.session=null;
    if(typeof window!=='undefined')window.addEventListener?.('pagehide',()=>this.stop());
  }
  get enabled(){
    return !!this.session?.ready&&this.session.context.state==='running';
  }
  async enable(){
    if(this.enabled)return true;
    this.stop();
    const s=this.session={ready:false,voices:new Set(),cache:new Map(),last:new Map()};
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      const ctx=s.context=new Audio();
      if(ctx.state!=='running'){
        const cancel=new Promise(resolve=>{
          s.cancel=()=>resolve(false);s.timer=setTimeout(s.cancel,1800);
        });
        const resumed=await Promise.race([ctx.resume().then(()=>true,()=>false),cancel]);
        clearTimeout(s.timer);s.cancel=null;
        if(this.session!==s)return false;
        if(!resumed||ctx.state!=='running')throw new Error('Audio suspended');
      }
      ctx.onstatechange=()=>{
        if(this.session===s&&ctx.state!=='running')this.stop();
      };
      s.ready=true;
      return true;
    }catch{
      if(this.session===s)this.stop();
      return false;
    }
  }
  stop(){
    const s=this.session;
    this.session=null;
    if(!s)return;
    clearTimeout(s.timer);s.cancel?.();
    for(const v of s.voices){
      v.onended=null;
      try{v.stop()}catch{}
      try{v.disconnect()}catch{}
    }
    s.voices.clear();s.cache.clear();
    if(s.context){
      s.context.onstatechange=null;
      try{if(s.context.state!=='closed')s.context.close()?.catch(()=>{})}catch{}
    }
  }
  play(kind,motif=0,combo=1){
    if(!this.enabled)return false;
    const s=this.session,ctx=s.context,now=ctx.currentTime;
    const gap=kind==='send'?.18:.10;
    // Reserve a voice for the main burst. At most three outputs, each < 0.16.
    if(now-(s.last.get(kind)??-Infinity)<gap||s.voices.size>=(kind==='burst'?3:2))return false;
    const m=motif===2?2:motif===1?1:0;
    const tier=kind==='burst'?(combo>=5?5:combo>=3?3:1):1;
    const key=kind+'-'+m+'-'+tier;
    try{
      let buffer=s.cache.get(key);
      if(!buffer){
        const samples=echoPCM(kind,m,tier,ctx.sampleRate);
        if(!samples.length)return false;
        buffer=ctx.createBuffer(1,samples.length,ctx.sampleRate);
        buffer.getChannelData(0).set(samples);
        s.cache.set(key,buffer);
      }
      const v=ctx.createBufferSource();
      s.voices.add(v);v.buffer=buffer;
      v.onended=()=>{s.voices.delete(v);v.disconnect()};
      v.connect(ctx.destination);v.start();s.last.set(kind,now);
      return true;
    }catch{this.stop();return false}
  }
}

