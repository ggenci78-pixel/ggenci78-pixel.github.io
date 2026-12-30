// The gift clock follows visible performance time. No effect may bypass the receipt.
const GIFT=Object.freeze({sender:'Luna',demoAt:3,delay:.16,duration:4.66,banner:1.55,land:.78,repeat:6.4,preview:22});
class GiftCue{
  constructor(random=Math.random){this.random=random;this.bag=[];this.last=-1;this.reset(false)}
  reset(automatic){
    this.automatic=automatic;this.start=this.closeAt=this.end=Infinity;this.name='';this.state='idle';
    this.people=[];this.line=[];this.drift=false;this.motif=0;
  }
  pick(){
    if(!this.bag.length){
      this.bag=[0,1,2];
      for(let i=2;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.bag[i],this.bag[j]]=[this.bag[j],this.bag[i]]}
      if(this.bag[2]===this.last)[this.bag[0],this.bag[2]]=[this.bag[2],this.bag[0]]
    }
    return this.last=this.bag.pop()
  }
  receive(now,name,people=null){
    this.automatic=false;
    this.name=name||GIFT.sender;
    this.people=people||[{name:this.name,count:1,at:now}];
    this.start=now+GIFT.delay;this.end=this.start+GIFT.duration;this.closeAt=this.end-1.03;
    this.state='receipt';this.drift=false;this.motif=this.pick()
  }
  get combo(){return Math.max(1,...this.people.map(x=>x.count))}
  // An in-flight dedication is immutable. Matching names extend their own
  // bubble. Other names join this chorus if they can still be read in time.
  offer(now,name,count,reply){
    count=[1,3,5].includes(count)?count:1;
    name=String(name||GIFT.sender).trim()||GIFT.sender;
    const idle=this.state==='idle'||this.state==='done';
    if(idle&&!this.line.length){
      this.receive(now,name);this.people[0].count=count;
      return {kind:'new',name,count}
    }
    const found=this.people.find(x=>x.name===name);
    const open=this.state==='receipt'||this.state==='active'&&!reply.sent&&!this.drift&&now<this.closeAt-.35;
    const here=open&&(found||(!this.line.length&&this.people.length<5))&&!this.line.some(x=>x.name===name);
    const list=here?this.people:this.line;
    let person=list.find(x=>x.name===name);
    const kind=here?(person?'combo':'join'):'queue';
    if(!person){person={name,count:0,at:now};list.push(person)}
    person.count+=count;person.pulse=now;
    if(here&&this.state==='active'){
      reply.combo=this.combo;
      if(!reply.caught){this.end=min(this.start+6.8,max(this.end,now+2.15));this.closeAt=this.end-1.03}
    }
    return {kind,name,count:person.count}
  }
  next(now){
    if(this.state!=='done'||!this.line.length)return false;
    const group=this.line.splice(0,5);
    for(const a of group){a.at=now;a.pulse=now}
    this.receive(now,group[0].name,group);return true
  }
  due(now){return this.automatic&&now+1e-6>=GIFT.demoAt}
  update(now){
    if(this.state==='receipt'&&now+1e-6>=this.start)this.state='active';
    if(this.state==='active'&&now+1e-6>=this.end)this.state='done';
    return this.state
  }
  opacity(now){
    if(this.state!=='active')return 0;
    return smooth(0,.16,now-this.start)*(1-smooth(this.end-.53,this.end,now))
  }
}
function demoGifts(lead=GIFT.sender){
  const friends=['Ivy','Kai','Nora','Rio'].filter(n=>n!==lead);
  return [[3,lead,1],
    [9.4,lead,1],[9.83,lead,1],[10.27,lead,1],
    [15.8,lead,3],[16.12,friends[0],1],[16.40,lead,1],[16.66,friends[1],1],[16.94,lead,1]]
}
function chorusNames(reply){return (reply.people||[]).map(a=>a.name).join(' · ')||reply.name}
function dedicationText(reply){
  const list=reply.people||[];
  return list.length>3?'For all '+list.length:list.length>1?'For '+list.map(x=>x.name).join(' & '):'For '+reply.name
}

// Gift animation and measured gesture events are independent. Only relative
// shoulder lift and roll since landing count. No speech is transcribed.
class GiftReply {
  constructor(){this.reset()}
  reset(){
    this.people=[];this.motif=0;this.soft=false;this.softAge=0;this.start=Infinity;this.name='';this.mode='song';this.combo=1;
    this.at=Infinity;this.kind='';this.source='';this.age=-1;
    this.surpriseAt=Infinity;this.caughtAt=Infinity;this.catchKind='';this.elapsed=0;this.air=0;
    this.room=null;this.release='';
    this.rebase();this.clearHold();
  }
  arm(cue,mode='song',combo=1){
    this.reset();this.name=cue.name;this.start=cue.start;
    this.mode=mode;this.combo=max(combo,cue.combo||1);this.people=cue.people;this.motif=cue.motif
  }
  get sent(){return Number.isFinite(this.at)}
  get caught(){return Number.isFinite(this.caughtAt)}
  get landed(){return this.elapsed>=GIFT.land-1e-6}
  get ready(){return this.hold+1e-6>=(this.mode==='talk'?.22:.61)}
  get progress(){
    if(this.sent)return 0;
    if(this.mode==='move')return clamp(this.air/.86);
    return clamp(this.hold/(this.mode==='talk'?.22:.61))
  }
  get visible(){return this.sent&&this.age>=0&&this.age<2.5}
  rebase(){
    this.neutral=null;this.intent=0;this.power=0;this.candidate='';this.samples=0;
    this.shoulderReady=[false,false];this.lastSample=null;this.guard='';
  }
  clearHold(){
    if(this.sent)return;
    this.hold=0;this.input='';this.quiet=0;this.trace=[];this.nextSample=0;
    this.peak=0;this.voiced=0;this.voiceFrames=0;
  }
  gesture(p,weak,dt){
    if(!p||weak||p.quality<.19){this.rebase();return false}
    const rx=max(30,p.rx),a=[(p.cy-p.ly)/rx,(p.cy-p.sy)/rx,p.roll||0,p.ly,p.sy,p.cy];
    if(!a.every(Number.isFinite)){this.rebase();return false}
    if(!this.neutral)this.neutral=a.slice();
    const d=this.neutral,quality=[p.leftQuality??1,p.rightQuality??1];
    // A shoulder predicted from head motion is useful for drawing, but cannot
    // catch a gift. Recalibrate each shoulder independently after reacquisition.
    const lift=quality.map((confidence,i)=>{
      const threshold=this.shoulderReady[i] ? .35 : .45;
      if(!(confidence>=threshold)){
        this.shoulderReady[i]=false;d[i]=d[i+3]=null;return 0
      }
      this.shoulderReady[i]=true;
      if(d[i]==null){d[i]=a[i];d[i+3]=a[i+3]}
      // Compare distances at ONE scale. A change in estimated face size
      // between the resting frame and the lift must not swallow the lift.
      return ((d[i+3]-a[i+3])-(d[5]-p.cy))/rx
    });
    // A nod changes both head-relative distances equally. A real shrug moves
    // the shoulders up on screen too. Keep the asymmetric part in either case.
    const [left,right]=lift;
    const both=this.shoulderReady.every(Boolean);
    const common=both?max(0,min(left,right)):0;
    // Use screen travel to choose a side. The height of a single
    // shoulder in a still frame is immaterial, even in a tilted chair.
    const side=both?(d[3]-p.ly>=d[4]-p.sy?0:1):left>=right?0:1;
    const vertical=(d[side+3]-a[side+3])/rx;
    const raise=both?max(left,right)-common+clamp(vertical,0,common):min(max(left,right),max(0,vertical));
    const roll=a[2]-d[2];
    // A pose estimate needs matching visual motion at the selected anchor.
    // Without a local signal, reacquire the neutral position instead of firing.
    const verified=p.sampleId!=null&&Array.isArray(p.moving);
    const tiltLimit=verified?.095:.15;
    const tilt=p.moving&&!p.moving[0]?0:abs(roll)/tiltLimit;
    // For a small lift, require three independent measurements: the seam
    // rises in the image, it approaches the face, and it overtakes the
    // opposite seam. Nodding, breathing and whole-body sway each fail one.
    const other=both?(d[4-side]-a[4-side])/rx:0;
    const head=(d[5]-p.cy)/rx;
    const isolated=min(vertical,vertical-head,vertical-other);
    const sleeve=verified?p.moving[side+1]&&(!p.rising||p.rising[side]):
      p.sampleId!=null&&quality[side]>.65;
    const gentle=both&&sleeve&&abs(roll)<.052&&other>-.032&&other-head>-.034&&
      min(...quality)>.48&&isolated>.018;
    const sensitive=verified?(abs(roll)>.024?.052:p.moving[0]?.041:.037):.053;
    // A shared breath or a turning torso must not take the lower threshold.
    const bilateral=both&&other>.032&&vertical-other<.045;
    const raiseLimit=verified?(bilateral?.116:.079):.12;
    const substantial=vertical>=raiseLimit*.48;
    const strong=p.moving&&(!p.moving[side+1]||!substantial)?0:raise/raiseLimit;
    const shoulder=max(strong,gentle?isolated/sensitive:0);
    const v=max(shoulder,tilt);
    // Motion evidence expires before a held pose does. Keep the same signed
    // gesture latched until the performer actually returns to neutral.
    if(this.guard){
      const sign=this.guard==='tilt1'?1:-1;
      const heldSide=this.guard==='shoulder0'?0:1;
      const travel=(d[heldSide+3]-a[heldSide+3])/rx;
      const stays=this.guard.startsWith('tilt')?roll*sign>tiltLimit*.49:
        this.shoulderReady[heldSide]&&travel>.018&&travel-head>.015;
      if(!stays)this.guard=''
    }
    this.power=clamp(max(this.guard?.52:0,v*.72));
    if(v<.6&&!this.guard&&!gentle)for(let i=0;i<6;i++)if(d[i]!=null){
      const moving=verified&&p.moving[i===2||i===5?0:i%3+1];
      d[i]=mix(d[i],a[i],1-exp(-dt*(moving?.16:.82)))
    }
    // Rotation moves both shoulder endpoints. Once a tilt is unambiguous,
    // let it own the gesture, even if the larger endpoint moved farther.
    const kind=tilt>=1||tilt>=shoulder?'tilt':'shoulder';
    const candidate=kind+(kind==='tilt'?Math.sign(roll):side);
    const held=this.candidate===candidate;
    if(!held||v<.8){this.intent=0;this.samples=0;this.candidate='';this.lastSample=null}
    if(v>=1||held&&v>=.8){
      this.candidate=candidate;this.intent+=min(dt,.05);
      if(p.sampleId==null||p.sampleId!==this.lastSample)this.samples++;
      this.lastSample=p.sampleId
    }
    // During a turn, the shoulder model often leads the eyes by one or two
    // inferences. Confirm a shrug on fresh observations and reject counter-
    // rotating shoulders until the head angle settles.
    if(kind==='shoulder'&&p.sampleId!=null){
      const opposite=both&&min(left,right)<-.055;
      const uncertain=opposite||tilt>(verified?.59:.39);
      const minTime=uncertain?.35:gentle&&verified?.065:verified?.103:.18;
      const minSamples=uncertain?4:verified?2:3;
      if(this.intent<minTime||this.samples<minSamples)return '';
      if(opposite&&tilt>.55)return ''
    }
    if(this.samples<(p.sampleId==null?3:2)||this.intent<(verified?.078:.095))return '';
    if(verified)this.guard=candidate;
    return kind
  }
  sample(dt,value){
    // Numeric amplitude only. Keep the real cadence, including gaps between words.
    this.nextSample-=dt;
    while(this.nextSample<=0){
      this.trace.push(clamp(value||0));if(this.trace.length>72)this.trace.shift();
      this.nextSample+=.04
    }
  }
  listen(v,dt,source,timeLeft){
    const mic=source==='mic',talk=this.mode==='talk';
    // A host may already be singing as the gift arrives. Let the estimate
    // settle down again when they take a breath before the next phrase.
    if(mic&&!this.hold&&v<this.room)this.room+=(v-this.room)*(1-exp(-dt/.075));
    const room=this.room??0;
    const gate=mic?max(talk?.14:.29,room+.065):(source==='sim'?.62:.65)*(talk?.70:1);
    // After the minimum voiced duration, dropping back towards the backing
    // track can close the phrase even when the track itself stays audible.
    // A loud first syllable must not turn the next softer syllable into
    // silence. Count a dip only near the measured background level.
    const edge=mic&&this.ready?max(gate*.85,min(this.peak*.73,room+.115)):gate;
    if(v>=edge){
      this.hold+=dt;this.quiet=0;this.peak=max(v,this.peak);
      if(mic&&v>room+.065&&v<.995){this.voiced+=min(dt,.075);this.voiceFrames++}
    }else if(this.hold>0){
      this.quiet+=dt;
      if(!this.ready&&this.quiet>(talk?.33:.105))this.clearHold();
    }
    if(this.hold>0)this.sample(dt,v);
    if(!this.ready||mic&&(this.voiceFrames<3||this.voiced<.12)){
      if(this.quiet>.33)this.clearHold();
      return ''
    }
    if(this.quiet+1e-6>=(talk?.22:.14))return mic&&v>=gate?'dip':'pause';
    // Bound a held response inside the gift window. A steady room level,
    // clipped constant input or a stray spike cannot earn a dedication.
    if(mic&&this.voiced>=(talk?.2:.42)&&((this.airTime??this.air)>=2.65||timeLeft<=.2))return 'sustain';
    return ''
  }
  tick(cue,t,dt,level,source,tap=false,p=null,weak=false){
    if(cue.state!=='active'||this.name!==cue.name||this.start!==cue.start)return false;
    this.elapsed=max(0,t-this.start);
    if(this.caught)this.air=max(0,t-this.caughtAt);
    if(this.sent){this.age=max(0,t-this.at);return false}
    dt=clamp(dt,0,.095);
    const v=clamp(Number.isFinite(level)?level:0);
    if(!this.caught&&this.mode!=='move'){
      if(source!=='mic')this.room=null;
      else if(this.room===null)this.room=v;
      else this.room+=(v-this.room)*(1-exp(-dt/(v<this.room?.12:.8)));
    }
    if(!this.landed)return false;
    if(t>=cue.closeAt){
      cue.drift=this.soft=true;this.softAge=t-cue.closeAt;this.clearHold();return false
    }
    if(!this.caught){
      const kind=tap?'tap':this.gesture(p,weak,dt);
      if(kind){this.caughtAt=t;this.surpriseAt=t;this.catchKind=kind;this.air=0;
        cue.closeAt=Math.max(cue.closeAt,t+(this.mode==='move'?1.55:3.06));cue.end=cue.closeAt+1.03}
      return false
    }
    if(this.air<.24&&!tap)return false;
    if(!tap&&this.mode==='move'){
      this.sample(dt,.12+.78*sin(PI*clamp(this.air/.86))**2);
      if(this.air<.86)return false
      this.release='move';
    }else if(!tap){
      if(this.input!==source){if(this.input)this.room=null;this.clearHold()}
      this.input=source;
      if(weak&&source==='mouth'){this.clearHold();return false}
      this.release=this.listen(v,dt,source,cue.closeAt-t);
      if(!this.release)return false
    }else this.release='tap'
    cue.end=t+2.58;this.at=t;this.age=0;this.kind=tap?'tap':this.mode==='move'?(this.catchKind==='tap'?'tap':'gesture'):source;
    this.source=source;this.hold=0;
    return true
  }
}

// Draw one named dedication for live video and the snapshot. The short
// toolbar label is independent of the full list printed on the artwork.
function fullDedication(reply){
  const list=reply.people||[];
  return 'For '+(list.length?list.map(p=>p.name).join(' & '):reply.name)
}
const dedicationFamily='"Times New Roman","Georgia","Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","PingFang SC","Hiragino Sans GB",serif';
const dedicationLayouts=new WeakMap();
function dedicationLayout(c,reply){
  const guests=reply.people?.length?reply.people:[reply];
  const key=JSON.stringify(guests.map(p=>p.name));
  const cached=dedicationLayouts.get(c);
  if(cached?.key===key)return cached;
  const names=guests.map(p=>p.name),count=names.length;
  // The existing gift queue bounds a group at five. Never split a name,
  // including emoji clusters, across rows. Exhaustive search costs at most
  // sixteen partitions and is cached for the remainder of this rendition.
  const groups=new Map();
  c.font='italic 38px '+dedicationFamily;
  function group(i,end){
    const id=i*6+end;
    if(!groups.has(id)){
      const text=(i===0?'For ':'')+names.slice(i,end).join(' & ');
      groups.set(id,{text,width:c.measureText(text).width})
    }
    return groups.get(id)
  }
  let best=null;
  for(let breaks=0;breaks<1<<(count-1);breaks++){
    let from=0,rows=[];
    for(let i=1;i<=count;i++)if(i===count||(breaks&(1<<(i-1)))){
      rows.push(group(from,i));from=i
    }
    const n=rows.length;
    if(n>3||n===1&&count>3)continue;
    const widths=rows.map(row=>row.width);
    const maxWidth=Math.max(1,...widths);
    const size=Math.min([0,38,24,15][n],(n===1?310:330)*38/maxWidth);
    const balance=Math.min(...widths)/maxWidth;
    // Short trios retain the original single-line lockup. Extra rows are
    // justified only when they substantially improve legibility.
    const score=size+1.35*balance-.6*(n-1);
    if(!best||score>best.score)best={key,score,size,rows}
  }
  dedicationLayouts.set(c,best);
  return best
}
function drawDedication(c,reply,y=538){
  if(!reply.visible||!reply.name)return;
  const k=reply.age,opacity=smooth(.06,.35,k)*(1-smooth(1.96,2.5,k));
  if(!opacity)return;
  c.save();
  c.translate(240,y+4*(1-opacity));
  c.globalAlpha*=opacity;c.fillStyle=c.strokeStyle='#fff';
  c.shadowColor='#0e123ba6';c.shadowBlur=4;c.shadowOffsetY=1;
  const {size,rows}=dedicationLayout(c,reply);
  c.font='italic '+size+'px '+dedicationFamily;
  c.textAlign='center';c.textBaseline='middle';
  // Reserve clearance for the chin at y-38 and the audio trace at y+38.
  const last=rows.length-1,lower=[0,6,8][last];
  const step=size*1.21;
  const scale=Math.min(1,size/29)*(.91+.09*smooth(0,.72,k));
  const space=14*Math.min(1,size/29);
  rows.forEach(({text},i)=>{
    const limit=last===0?310:330;
    c.fillText(text,i===last?-space:0,lower-(last-i)*step,limit);
  });
  const width=Math.min(last===0?310:330,c.measureText(rows[last].text).width);
  c.translate(width*.5+7*scale,lower-.6);
  c.scale(scale,scale);c.lineWidth=1.65;c.lineJoin='round';
  if(typeof drawCatchStamp==='function'&&Number.isInteger(reply.motif)){
    c.scale(.72,.72);drawCatchStamp(c,reply.motif);c.restore();return
  }
  c.beginPath();c.moveTo(0,9.3);
  c.bezierCurveTo(-19.4,-1.8,-9.1,-15,0,-5.6);
  c.bezierCurveTo(9.1,-15,19.4,-1.8,0,9.3);
  c.stroke();c.restore()
}


