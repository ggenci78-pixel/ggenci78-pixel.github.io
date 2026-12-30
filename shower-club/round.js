// Gift controller. Time is measured only while the window is active.
const splitUnits=typeof Intl!=='undefined'&&Intl.Segmenter?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
function labelParts(s){return splitUnits?Array.from(splitUnits.segment(s),p=>p.segment):Array.from(s)}
function hostName(s){return labelParts(String(s??'').normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,16).join('')||'Luna'}
function balanceName(p,width){
 let k=1,best=Infinity;
 for(let j=1;j<p.length;j++){let d=abs(width(p.slice(0,j))-width(p.slice(j)));if(d<best){best=d;k=j}}
 return k
}
function demoPose(){return photoPose()}
function clearSteam(){
 Object.assign(steamState,{lines:[],manual:false,drag:false,board:null,rare:false,hit:Infinity,dot:null,voice:null});
 grabList.length=0;restFilm()
}
function batchSize(n){return n>=10?10:n>=5?5:n>=3?3:1}
// The full effect plays automatically. Movement accents the bounce and
// a qualifying voice phrase modulates the beads on the letters.
const LAND_AT=1.9, RISE_AT=2.98, ECHO_OVERLAP=.94, PHRASE_LIMIT=2.65, QUEUE_GAP=.12;
const ROOM_CAPACITY=10;
const voiceReleases=new Set(['pause','dip','sustain']);
class LiveGift{
 // The studio renderer uses source time. The interactive player advances
 // animation faster, keeping microphone and pose sampling in wall seconds.
 static live(luck=Math.random){return new LiveGift(luck,2.12,true)}
 constructor(luck=Math.random,rate=1,paceEntry=false){this.luck=luck;this.rate=rate;this.paceEntry=paceEntry;this.seen=new Set();this.lean=false;this.reset()}
 reset(keepHistory=false){
  if(!keepHistory)this.seen.clear();
  this.lastReceipt=null;
  clearSteam();this.phase='idle';this.queue=[];this.clock=0;this.played=0;this.count=0;this.q=null;this.last=null;this.pendingTap=false;
  this.direct=false;this.demo=false;this.practice=false;this.senderKey='';this.signature='';this.audioExpected=false;this.rareStart=2.14;
  this.signal='';this.fixed=false;this.rareT=0;this.done=false;this.events=[];this.hits=[];this.ambient=[];this.msg='';this.water=null;this.mark=0;this.idle=0
 }
 // The receipt, bubble and mirror all read the sender captured at delivery.
 // Identity belongs to the immutable receipts, never to the drawing.
 // Switching the simulated client only changes whose receipt is in focus.
 get ensemble(){return this.q?.shared?.length>1||this.q?.sharedSlots>1}
 get crowded(){return this.q?.shared?.length>3}
 get viewer(){
   const people=this.q?.shared;
   return people?.find(person=>person.key===this.q.focusKey)||people?.[0]
 }
 viewAs(key){
   if(!this.crowded||!this.q.shared.some(person=>person.key===key))return false;
   this.q.focusKey=key;return true
 }
 get name(){return this.crowded?this.viewer.name:this.q?.name??''}
 get tier(){return batchSize(this.count)}
 get active(){return this.phase!=='idle'&&this.phase!=='done'}
 get open(){return this.active&&!this.q.sent&&this.clock<6.5}
 get elapsed(){return this.played}
 // Give the first arc and landing time to read, then accelerate smoothly
 // through the spring. The voice sampler and receipt clock use real seconds.
 get speed(){return this.paceEntry?mix(1.25,this.rate,smooth(1.9,3.92,this.clock)):this.rate}
 get finishDuration(){
   if(this.ensemble)return (this.q.chorusTail??6.6)+(this.groupSign?5:0);
   return this.tier===10?ECHO_OVERLAP+5:this.tier===5?3.72:this.tier===3?2.48:.89
 }
 get canSign(){return this.tier===10&&!this.ensemble}
 // Shared glass is a phase of this delivery, not an order or a queue item.
 get groupSign(){return !!(this.ensemble&&this.q?.signers?.length)}
 get lockedGlass(){return this.groupSign&&this.q.sent&&this.mistAge>=0}
 get chorusEnd(){
   if(this.q?.sent)return this.elapsed+((this.q.chorusTail??this.finishDuration)-this.q.age)/this.rate;
   return max(this.groupSign?4.30:6,(this.q?.lastArrival||0)+2.28,this.q?.showUntil||0)
 }
 timeChorus(){
   // Finish one room-wide wave. A last arrival only extends the tail long
   // enough for the final name to complete its bounce.
   const q=this.q;
   if(q.sent&&this.ensemble){
     const wallEnd=max(this.groupSign?4.30:6,q.lastArrival+2.28,q.showUntil||0);
     q.chorusTail=max(2.48,q.age+this.rate*(wallEnd-this.elapsed))
   }
 }
 get mistAge(){return this.q?.sent?this.q.age-(this.groupSign?this.q.chorusTail:ECHO_OVERLAP):-1}
 // Condensation starts at mistAge 0, before the mirror accepts handwriting.
 // A live microphone must never reopen an echo while the pane is visible.
 get rippleGain(){return (this.canSign||this.groupSign)&&this.q?.sent?1-smooth(-.61,-.015,this.mistAge):1}
 get mist(){return (this.canSign||this.groupSign)&&this.mistAge>=.51&&this.mistAge<4.87+(this.q?.extraMist||0)}
 seekMist(age){
    this.q.age=(this.groupSign?this.q.chorusTail:ECHO_OVERLAP)+age;this.clock=this.q.at+this.q.age
 }
 emit(type){this.events.push({type,at:this.clock});this.hits.push(type);if(this.events.length>55)this.events.shift()}
 offer(n,name,options={}){
  const who=hostName(name),cnt=[1,3,5,10].includes(n)?n:1;
  const id=options.eventId==null?'':String(options.eventId);
  if(id&&this.seen.has(id))return 'duplicate';
  const key=options.senderId==null?'name:'+who:'id:'+options.senderId;
  const compatible=mode=>options.demo==null&&options.practice==null||
    (!!options.practice===!!mode.practice&&!!(options.demo&&!options.practice)===!!mode.demo);

  const start=!this.active&&!this.queue.length;
  const group=this.q?.shared;
  const member=group?.findIndex(person=>person.key===key)??-1;
  const waiting=this.queue;
  const parallel=this.active&&options.group&&compatible(this)&&member<0&&
    !this.lockedGlass&&!(this.canSign&&this.q.sent)&&group?.length<ROOM_CAPACITY&&!waiting.length;
  const inChorus=this.ensemble&&this.active&&member>=0&&!this.lockedGlass;
  const current=inChorus?group[member].count:
    !this.ensemble&&this.open&&key===this.senderKey?this.count:10;
  const now=compatible(this)?min(10-current,cnt):0;
  const tail=waiting.at(-1);
  const join=tail&&tail.key===key&&compatible(tail.options)?min(10-tail.count,cnt-now):0;
  const rest=parallel?0:cnt-now-join;
  // Plan atomically. A declined overflow must leave the ID and count reusable.
  if(!start&&rest&&waiting.length>=6)return 'full';
  if(id){
    this.seen.add(id);
    if(this.seen.size>256)this.seen.delete(this.seen.values().next().value);
  }
  if(start){
    this.begin(cnt,who,options);
    if(this.ensemble&&cnt===10)this.reserveMirror(this.q.shared[0]);
    return 'start'
  }
  if(parallel){
    const person=Object.freeze({name:who,key,count:cnt,arrivedAt:this.clock,received:this.elapsed,eventId:id,rare:!!options.rare});
    // If another sender joins a ten before its mist starts, preserve the
    // first person's signature as well. Once the mist starts it is protected.
    if(!this.ensemble&&group[0].count===10)this.reserveMirror(group[0]);
    group.push(person);
    if(cnt===10)this.reserveMirror(person);
    this.lastReceipt={...person,signature:cnt===10};
    this.q.lastArrival=max(this.q.lastArrival,this.elapsed);
    if(group.length>4)this.q.showUntil=max(...[true,false].flatMap(room=>
      chorusSchedule(group,room,this.groupSign).map(slot=>slot.birth+(this.groupSign?1.62:1.86))));
    this.timeChorus();
    this.emit('join');return 'join'
  }
  if(now){
    // A repeat updates only that account. Keep received (the start of its
    // existing trajectory) separate from the renewed acknowledgement.
    const count=current+now;
    if(member>=0)group[member]=Object.freeze({...group[member],count,ackAt:this.elapsed});
    this.lastReceipt={name:member>=0?group[member].name:this.name,key,count,received:this.elapsed,signature:count===10,overflow:cnt-now};
    if(key===this.senderKey){
      this.count=count;this.q.combo=count;this.q.people[0].count=count;
      if(!inChorus){this.q.soft=false;this.lastOffer=this.clock;this.testPrize(options)}
    }
    if(inChorus){
      if(count===10)this.reserveMirror(group[member]);
      this.q.showUntil=max(this.q.showUntil||0,this.elapsed+1.15);
      this.timeChorus()
    }
    this.emit('combo')
  }
  if(join)tail.count+=join;
  if(rest)this.queue.push({count:rest,name:who,key,options:{...options}});
  if(!now){
    const earned=rest===10||(join>0&&tail.count===10);
    this.lastReceipt={key,name:who,count:earned?10:cnt,received:this.elapsed,queued:true,signature:earned}
  }
  return now?'combo':'queue'
 }
 reserveMirror(person){
   // The roster is keyed by account. It cannot borrow a neighbour's count.
   const q=this.q;
   q.signers??=[];
   if(person.count!==10||q.signers.some(s=>s.key===person.key))return;
   q.signers.push(Object.freeze({name:person.name,key:person.key,count:10}));
   q.glass={shared:q.signers,signature:'timed',combo:10}
 }
 beginQueued(job){this.begin(job.count,job.name,job.options)}
 begin(cnt,who,options){
  const line=this.queue;this.reset(true);this.queue=line;this.count=cnt;
  this.senderKey=options.senderId==null?'name:'+who:'id:'+options.senderId;
  this.practice=!!options.practice;this.demo=!this.practice&&!!options.demo;
  // Interactive single gifts have one deterministic playhead. A face,
  // gesture or valid voice phrase is never a condition for advancing it.
  this.direct=!!options.direct&&!this.demo;this.rehearsal=options.rehearsal||'';
  this.fixed=!!options.fixed;this.force=options.rare;
  this.cue=new GiftCue(this.luck);this.cue.offer(0,who,1,{});this.cue.people[0].count=cnt;
  this.q=new GiftReply();this.q.arm(this.cue,'talk');this.q.finale='mirror';this.q.motif=2;
  if(options.group){
    this.q.shared=[Object.freeze({name:who,key:this.senderKey,count:cnt,arrivedAt:0,received:0,eventId:String(options.eventId??''),rare:!!options.rare})];
    this.q.focusKey=this.senderKey;
    this.q.sharedSlots=min(3,options.sharedSlots||0);
    this.q.lastArrival=options.lastArrival||0
  }
  this.water=new DotShower();this.water.print=true;this.water.lean=this.lean;
  this.phase='arrive';this.qualityTime=0;this.baseline=[];this.lastOffer=0;this.awarded=false;this.openPrize=false;
  this.pressure=0;this.signal='';this.readyKind='';
  this.lastReceipt={name:who,key:this.senderKey,count:cnt,received:0,signature:cnt===10};
  this.testPrize(options);this.emit('send')
 }
 testPrize(opt){
    if(this.tier<5||this.openPrize)return;
    this.openPrize=true;
    steamState.rare=(opt.rare??this.force)??(this.luck()<.2);
    this.rareStart=Math.max(2.14,this.clock+.11)
 }
 catch(kind){
    const q=this.q;
    if(!this.active||!q||q.sent||q.caught||this.clock<LAND_AT)return false;
    q.caughtAt=this.clock;q.surpriseAt=this.clock;q.catchKind=kind;q.air=0;q.caughtTime=this.elapsed;
    q.room=this.ambient.length?this.ambient.slice().sort((a,b)=>a-b)[floor(this.ambient.length*.28)]:.02;
    this.audioExpected=this.audioAvailable;
    this.phase='reply';this.emit(kind);return true
 }
 tap(){
    if(!this.active||this.q.sent||this.clock<LAND_AT)return false;
    if(!this.q.caught)return this.catch('tap');
    // A second tap must never skip a shoulder bounce or cut the voice short.
    return false
 }
 pop(){
    if(!this.active||!steamState.rare||!steamState.dot||Number.isFinite(steamState.hit))return false;
    steamState.hit=this.rareT;steamState.dot=null;this.awarded=true;
    if(!this.q.caught)this.catch('tap');this.emit('prism');return true
 }
 endPhrase(kind){
    const q=this.q;if(q.sent)return;
    q.kind=kind;q.release=kind;q.releasedSec=this.elapsed;q.at=this.clock;q.age=0;q.hold=0;
    this.timeChorus();
    // Only a validated phrase can write a live voice signature. Never fill a
    // gap with pre-catch conversation, movement samples or a previous guest.
    if(voiceReleases.has(kind)){
      this.signature='voice';steamState.voice=q.trace.slice()
    }else if(kind==='demo-release')this.signature='demo';
    else if(kind==='motion'){q.trace=[];this.signature=q.catchKind==='tap'?'tap':'motion'}
    else{
      q.trace=[];
      if(kind==='tap'||kind==='timed')this.signature=kind
    }
    q.signature=this.signature;
    this.phase='finish';this.signal=kind;this.emit(kind)
 }
 step(dt,p,level=0,hasAudio=false){
    if(this.phase==='done'&&this.queue.length){
      this.idle+=max(0,dt);
      if(this.idle<QUEUE_GAP)return;
      dt=this.idle-QUEUE_GAP;
      this.beginQueued(this.queue.shift())
    }
    if(!this.active)return;
    const q=this.q,old=this.clock;
    const frame=clamp(dt,0,.115);this.played+=frame;dt=frame*this.speed;
    this.clock+=dt;const t=this.clock;q.elapsed=max(0,t-.89);
    this.rareT=t-this.rareStart+2.14;
    const valid=p&&p.quality>=.22;
    this.qualityTime=valid?this.qualityTime+dt:0;
    this.audioAvailable=!this.demo&&!!hasAudio;
    const v=clamp(this.demo?sceneLevel(14.5+t,'song'):this.audioAvailable&&Number.isFinite(level)?level:0);
    this.pressure=mix(this.pressure,v,1-exp(-dt*17));
    responses.step(this,p,frame,v);
    if(this.audioAvailable&&!q.caught){this.ambient.push(v);if(this.ambient.length>64)this.ambient.shift()}
    if(!this.water.foam.reply){this.water.foam.resetClock(p);this.water.foam.reply=q}
    // The prism is part of the gift, including for hands-free playback.
    // Its extra trail rides over the echo and never blocks it.
    if(steamState.rare&&!this.awarded&&this.rareT>=3.27){
      this.awarded=true;steamState.hit=this.rareT;steamState.dot=null
    }
    if(q.sent){
      q.age=t-q.at;
      if(this.lockedGlass&&!q.dedicated){q.dedicated=true;this.emit('dedicate')}
      const duration=this.finishDuration;
      if(q.age>=duration){
        this.phase='done';this.done=true;this.last={name:this.name,count:this.count,signal:this.signal,signature:this.signature};this.emit('done');grabList.length=0;steamState.dot=null;return
      }
    }else{
      if(!valid){this.baseline.length=0;q.rebase()}
      if(valid&&t>.58&&t<1.52&&this.qualityTime>.22&&(p.leftQuality??1)>=.45&&(p.rightQuality??1)>=.45){
         const r=max(30,p.rx);
         this.baseline.push([(p.cy-p.ly)/r,(p.cy-p.sy)/r,p.roll||0,p.ly,p.sy,p.cy]);
         if(this.baseline.length>45)this.baseline.shift()
      }
      if(t>=LAND_AT&&!q.caught){
        if(!this.direct&&old<LAND_AT&&this.baseline.length>=6){
          const mid=floor(this.baseline.length*.5);
          const sorted=[0,1,2,3,4,5].map(i=>this.baseline.map(a=>a[i]).sort((a,b)=>a-b));
          if(sorted.slice(0,3).every(v=>v[floor(mid*1.6)]-v[floor(mid*.4)]<.16))q.neutral=sorted.map(v=>v[mid])
        }
        if(old<LAND_AT){
          // Contact is earlier than a gesture or the audio release. Record
          // the exact crossing once, independent of render cadence and role.
          q.landedSec=this.elapsed-(t-LAND_AT)*frame/dt;
          if(p&&!this.timelineOnly){
            const b=ensembleHero(p,this,LAND_AT);
            const hit=silkContact(new Side(p,b.side),b.x,b.r,0);
            q.impact={x:hit.x,y:hit.y,side:b.side,r:b.r,angle:hit.angle};
          }
          this.emit('land');this.phase='shoulder'
        }
        if(this.direct)this.catch('flow');
        else{
          const kind=!this.practice&&!this.demo&&q.gesture(p,this.qualityTime<.25,frame);
          if(kind)this.catch(kind);
          else if(this.demo&&t>=2.27)this.catch('demo');
          else if(t>=RISE_AT)this.catch('flow')
        }
      }
      if(q.caught){
        q.air=t-q.caughtAt;q.airTime=this.elapsed-q.caughtTime;
        // A gesture can still accent a spring that is already in motion.
        if(!this.direct&&q.catchKind==='flow'&&!q.boost&&!this.practice&&q.air>0&&q.airTime<1.05){
          const boost=q.gesture(p,this.qualityTime<.25,frame);
          if(boost){q.boost=boost;q.boostAt=t;this.emit(boost)}
        }
      }
      if(this.direct&&q.caught){
        // Listen in parallel with the spring. Finish the arc at the same
        // instant on a silent camera and on a video with continuous sound.
        const light=this.tier===1&&!this.ensemble;
        const flight=light?.85:1.04;
        if(!light&&!this.readyKind&&this.audioAvailable){
          this.audioExpected=true;
          this.readyKind=q.listen(v,frame,'mic',flight-q.airTime)
        }else if(!this.audioAvailable&&this.audioExpected)q.clearHold();
        if(q.airTime+1e-8>=flight&&t>=this.lastOffer+.68)
          this.endPhrase(light?'fall':this.readyKind||'timed')
      }else if(this.tier===1&&!this.ensemble){
        if(q.caught&&t>=max(3.56,this.lastOffer+.83,q.caughtAt+1.1))this.endPhrase('fall')
      }else if(q.caught){
        if(!this.readyKind){
          if(this.demo){
            q.sample(dt,v);if(q.air>1.71)this.readyKind='demo-release'
          }else if(this.audioAvailable){
            if(!this.audioExpected){q.clearHold();this.audioExpected=true}
            if(q.air>.06)this.readyKind=q.listen(v,frame,'mic',PHRASE_LIMIT-q.airTime)
          }else if(this.audioExpected)q.clearHold();
          const carrying=this.audioAvailable&&q.hold>0&&q.quiet<.33;
          const fallback=carrying?PHRASE_LIMIT:max(1.57/this.rate,.94);
          if(!this.demo&&!this.readyKind&&(this.audioAvailable?q.airTime+1e-8>=fallback:q.air>=1.22))
            this.readyKind=q.catchKind==='flow'&&!q.boost?'timed':'motion'
        }
        if(this.readyKind&&t>=max(this.lastOffer+.68,q.caughtAt+1.07))
          this.endPhrase(this.readyKind)
      }
    }
    if(q.sent&&!q.releaseSpot&&p&&!this.timelineOnly){
       const tag=this.ensemble?chorusLayout(p,this,'audience').find(n=>n.lane===0):null;
       const {x,y,r}=tag||ensembleHero(p,this);q.releaseSpot={x,y,r,label:true}
    }
    if(!this.lockedGlass&&!this.timelineOnly&&(this.ensemble||warmRoom||t>.85)&&(!q.sent||this.ensemble||q.age<2.48)){
       this.water.lean=this.lean;
       if(this.ensemble||warmRoom){
         if(!this.water.clock){
           // Start a partly filled shower at delivery. The names do not
           // wait for the first simulated drop to reach the hairline.
           for(let n=0;n<93;n++)this.water.advance(1/120,p,true)
         }
         this.water.step(frame,p,true,.72+min(.18,this.pressure*.18))
       }else this.water.step(dt,p,true,.665+min(.25,this.pressure*.28))
    }
    stepFilm(dt)
 }
 paint(c,p){
    const q=this.q,t=this.clock,st=steamState;
    grabList.length=0;st.dot=null;
    if(!this.active||!q)return;
    airClock=t;opal=iridescentGlass;prismCue=!warmRoom;airy=softLook=clearLook=true;
    if(this.ensemble){ensembleScene(c,p,this,this.crowded?'sender':'audience');return}
    const tier=this.tier,age=q.age,fade=q.sent?1-smooth(tier===1?.15:1.94,tier===1?.86:2.44,age):1;
    c.save();
    if(warmRoom)whiteSolo(c,p,this);
    else if(t>.92&&fade>.001){
      c.save();c.globalAlpha*=smooth(.92,1.28,t)*fade;
      const shapes=this.water.paint(c,p,this.name,this.pressure);
      if(q.caught&&!q.sent&&tier>=3&&!this.crowded){
         drawPen(c,q,clamp(p.cy+p.ry+112,470,592),true)
      }
      if(tier>=3&&q.sent){
        c.save();
        c.globalAlpha*=this.rippleGain;
        if(c.globalAlpha>.001)drawEchoRoom(c,p,shapes,q);
        c.restore()
      }
      if(q.sent&&age<.69)driftJoin(c,p,shapes,q);
      if(!st.rare&&q.caught&&tier>1)drawSurprise(c,p,shapes,q,t);
      c.restore()
    }
    if(!warmRoom&&t<3)showOpal(c,p,null,t);
    if(this.canSign&&q.sent)steamFinish(c,p,q,4+this.mistAge,this.name);
    if(st.rare)rainbowCatch(c,this.rareT);
    if(warmRoom&&!st.manual)resonance.paint(c,p,this);
    c.restore()
 }
 hint(real,hasAudio){
    if(!this.active)return this.done?'本轮结束':'送出后，特效会自动播放';
    if(this.phase==='arrive')return this.name+' 的泡泡正在飘落';
    if(this.q.sent){
      if(this.tier===1)return '水花沿肩头滑落';
      if(this.ensemble)return '昵称泡泡汇成音波';
      if(this.tier===5)return '一圈回声沿发梢散开';
      if(this.tier===3||this.mistAge<0)return '回声沿着水弧弹回';
      if(this.mistAge<.51)return '雾镜正在浮现';
      if(this.signature==='voice')return '声音签名 · '+this.name;
      return '雾镜签名 · '+this.name
    }
    if(this.phase==='shoulder')return '泡泡落在肩头';
    if(this.tier===1)return '水花在肩头弹开';
    if(!this.demo&&hasAudio&&!this.readyKind)return '声纹随音量起伏';
    return '水珠汇成声波'
 }
}
