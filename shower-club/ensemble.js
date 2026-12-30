// Four light slots around the performer. All share a single measured reply.
function ensembleHero(p,g,t=g.clock){
 const q=g.q;
 // Lock the side for this gift. In a close shot a few pixels of head
 // movement across the center mustn't swap the large and small bubbles.
 const initial=p.cx-VIEW.left-p.rx<69&&p.cx<(g.direct?223:240)?1:-1;
 const side=g.direct?(q.leadSide??=initial):initial;
 const rail=new Side(p,side);
 const travel=clamp(t/LAND_AT),lift=q.caught?clamp(q.air/1.29):0;
 // Compress against the sleeve for the first 80ms, then rise continuously.
 const rise=g.direct?smooth(.09,1.61,q.air||0):g.ensemble?smooth(0,1,lift):lift;
 const room=side<0?p.cx-p.rx-VIEW.left:VIEW.right-p.cx-p.rx;
 // Querying the future landing must not inherit today's spring radius.
 // The sliding water and the bubble use exactly the same contact patch.
 const birth=g.direct&&t!==LAND_AT?1-.22*exp(-9*g.elapsed)*cos(16*g.elapsed):1;
 const radius=clamp(.5*room-3,23,36),r=radius*(1+.13*(1-travel)+.17*sin(rise*PI))*birth;
 // Take the inside of the arc high above the hair. Swing out before the
 // next name arrives, then follow the slope of the shoulder into the lift.
 const spring=t-LAND_AT;
 const sway=g.ensemble? -17*(1-smooth(0,.26,travel))-9*(1+cos(4*PI*travel))*(1-smooth(0,.86,spring))+5*sin(rise*PI)
                      : -7*sin(travel*PI*2)+5*sin(rise*PI);
 let x=clamp(p.cx+side*(p.rx+room*.54+sway),VIEW.left+r+6,VIEW.right-r-6);
 const solo=!g.ensemble&&warmRoom&&iridescentGlass;
 const air=solo&&t>LAND_AT?max(0,g.elapsed-(q.landedSec??g.elapsed)):0;
 if(solo){
   // Slightly diagonal approach. As it leaves the crown there is room
   // to drift inward, but the middle of the arc stays by the hair.
   const top=(1-smooth(0,.42,travel))*(38+8*sin(8*travel));
   const drift=top+sin(PI*travel)*(6+5*sin(3.6*PI*travel))
     +smooth(0,.4,air)*(7+7*sin(6.4*air-1.7));
   x=clamp(x-side*drift,VIEW.left+r+4,VIEW.right-r-4)
 }
 const squash=spring<0?0:.21*exp(-5.2*spring)*sin(15.4*spring);
 const hit=silkContact(rail,x,r,squash);
 const drop=clamp(hit.cy-137,120,277);
 const fly=g.ensemble||g.direct?rise:1-(1-rise)**2;
 const boost=q.boost?smooth(0,.48,t-q.boostAt):0;
 const dy=(g.direct?127+15*boost:q.catchKind==='flow'&&!q.boost?116:145)*fly;
 let y=hit.cy-drop*(1-travel**1.75)-3.1*sin(2*PI*travel);
 if(solo){
   // A compressed film releases quickly, coasts to a high point, and
   // drifts again instead of freezing when the voice sample finishes.
   y-=26*(1-smooth(0,.57,travel));
   const jump=max(0,air-.069);
   const arc=1-exp(-3.5*jump)*(cos(jump*5.7)+.61*sin(jump*5.7));
   y-=((q.response&&g.direct?103:128)+(q.response?0:boost*15))*arc
       +smooth(.72,1.69,air)*(44+9*sin(5.1*air));
 }else y-=dy+11*sin(PI*rise);
 const hero={x,y,r,side,squash};
 return solo&&t!==LAND_AT?responses.flight(g,p,hero):hero
}
// A public slot belongs to a single name for a full bounce. The
// sender's first slot stays pinned, so rotate the other three faster.
function chorusSchedule(tickets,publicMix,signing=false){
 const openAt=[0,.07,.29,.44];
 return tickets.map(({received},i)=>{
   const lane=i<4?i:publicMix?(i-3)%4:1+(i-1)%3;
   const span=(publicMix?[2.52,1.97,1.89,2.29][lane]:1.77)*(signing?.86:1);
   const birth=max(received,openAt[lane]);
   openAt[lane]=birth+span;
   return {lane,span,birth}
 })
}
// The first bubble takes the long shoulder arc. The other three tracks
// release independently, leaving time to read each name before its pop.
// On the local client the first spot is reserved for the actual sender.
function chorusLayout(p,g,role){
 const sec=g.elapsed,end=g.chorusEnd;
 const list=g.q.shared.slice();
 if(role==='sender'){
   const i=list.findIndex(x=>x.key===g.q.focusKey);
   if(i>0)[list[0],list[i]]=[list[i],list[0]]
 }
 const crowded=list.length>4,publicMix=crowded&&role!=='sender',notes=[];
 const schedule=chorusSchedule(g.q.shared,publicMix,g.groupSign),main=ensembleHero(p,g);
 for(let i=0;i<list.length;i++){
   const person=list[i],lead=i===0;
   const {lane,span,birth}=schedule[i];
   const beat=lead?0:floor((i-1)/3);
   const age=sec-birth;
   if(age<0)continue;
   const life=lead&&!publicMix?end-.25:crowded?min(span-.02,end-.11-birth):
      person.received>0?min(3.36,end-birth-.24):end-birth-.53+.11*lane;
   if(age>=life)continue;
   const fade=1-smooth(life-.29,life,age);
   const a=(lead?1:smooth(0,.14,age))*fade;
   if(a<.002)continue;
   const k=i*1.73;
   let x,y,r,squash=0;
   const side=lane%2?-main.side:main.side;
   if(lead){
     const h=main,drift=g.q.sent?smooth(0,1.6,g.q.age):0;
     x=h.x+side*drift*(9*sin(3.32*sec-.7)-7);
     y=h.y+drift*(21+24*sin(2.88*sec-1.4));
     r=h.r*(1+.023*sin(8*sec));squash=h.squash
   }else{
     const space=side<0?p.cx-p.rx-VIEW.left:VIEW.right-p.cx-p.rx;
     const radius=clamp(space*.47,25,35.5);
     const size=radius*(lane<2?1.03:lane===2?.94:.9);
     const pop=1-.48*exp(-8.1*age)*cos(age*13);
     const spring=exp(-4.9*age)*sin(11*age);
     r=size*pop*(1+.045*sin(sec*3+k));squash=-.17*spring;
     let offset;
     if(lane<2){
       // The short arc crests while the long arc is still falling.
       const first=beat===0&&person.received===0;
       const catchAt=first?.98:lane===0?1.23:beat%2?.76:1.04;
       const down=clamp(age/catchAt);
       const land=max(0,age-catchAt);
       offset=p.rx+space*.41+12*sin(3.45*age+beat*2.3+.77)-14*sin(PI*down)**2;
       const hit=silkContact(new Side(p,side),p.cx+side*offset,size,0);
       squash+=.21*exp(-7.5*land)*sin(19*land);
       const drop=first?117:lane===0?72:94;
       const bob=16*sin(2.69*land+beat)+9*cos(4.2*land+k);
       y=hit.cy-drop*(1-down**1.85)-9*sin(PI*down)+r*squash-
         (first?90:69)*smooth(0,.62,land)+(bob+(first?32:0))*smooth(.36,1.38,land)
     }else{
       // Offset ellipses with different periods. Use local age so scrubbing
       // and all three clients follow the same currents without storing state.
       const near=lane===2;
       const phase=age*(near?2.17:1.86)+beat*2.84+(near?0:3.52);
       const opening=near&&beat===0?1-smooth(.26,1,age):0;
       offset=p.rx*(near?.83:.73)+space*.19-(near?45:39)*cos(phase)-27*opening+7*sin(3.7*age+k);
       y=clamp(p.cy-143,150,231)-(near?41:48)*cos(phase-.52)
         +9*sin(3.53*age+k)-9*opening
     }
     y-=22*(1-fade);
     x=p.cx+side*offset
   }
   const personal=role==='sender'&&lead;
   r*= (role==='host'?.93:personal?1.06:1)*(1-.23*(1-fade));
   const width=r*1.082*(1+squash);
   const safe=(p.rx*.86+width+5)*sqrt(max(0,1-((y-p.cy)/(p.ry*.88+r*1.08+5))**2));
   x=clamp(p.cx+side*max(safe,side*(x-p.cx)),VIEW.left+width+2,VIEW.right-width-2);
   notes.push({person,x,y:clamp(y,r+53,580),r,side,lane,label:true,squash,a,age,k,lead,personal,fade,life})
 }
 // Leave breathing room even at the peak of a voice pulse. When a new
 // name enters below a floating bubble, start it lower instead of moving
 // the established bubble abruptly.
 for(const top of notes){
   if(top.lane<2)continue;
   const low=notes.find(b=>b.side===top.side&&b.lane<2);
   if(!low)continue;
   const need=(top.r+low.r)*1.1+36,dx=abs(low.x-top.x);
   const dy=sqrt(max(0,need*need-dx*dx));
   const overlap=top.y+dy-low.y;
   const yieldBy=.5*(overlap+Math.hypot(overlap,11));
   const lift=min(max(0,top.y-top.r-63),yieldBy*(low.age<top.age?smooth(.15,.72,low.age):1));
   top.y-=lift;
   low.y+=yieldBy-lift
 }
 return notes
}
// These are the original shower dashes. They move on the measured hair
// and shoulder surface, including the release, sliding and rebound phases.
function fallLines(c,p,water,labels,alpha){
 if(alpha<.005||!water||p.sampleId!=null&&p.quality<.22)return;
 const k=clamp(p.rx/100,.66,1.34),sizes=water.strokes;
 const ink=waterInk(c,p),glints=water.glints,t=water.clock;
 const shimmer=ink?.fusion,lit=shimmer&&sparkleEnabled,waterLight=lit&&naturalGleam;
 const vocal=vocalLight(water.vocal),breath=vocal?.breath||0,attack=vocal?.attack||0;
 const glass=waterLight&&c.drawImage&&typeof document!=='undefined';
 const rainOpacity=c.globalAlpha*alpha;
 if(glass)c.save();
 for(const group of sizes)group.length=0;
 glints.length=0;
 for(const b of water.particles){
   let x=glass&&b.npts>=2?b.fx:b.x,y=b.y;
   if(y< -4||y>724||x<33||x>447)continue;
   let tail=b.mode===5?1-smooth(.61,1,b.seconds/b.life):1;
   for(const tag of labels){
     if(abs(x-tag.x)>tag.r+9||abs(y-tag.y)>tag.r+9)continue;
     tail*=smooth(1.8,5,Math.hypot(x-tag.x,y-tag.y)-tag.r)
   }
   if(tail<.2)continue;
   const contact=b.mode===4?.78:b.mode===5?.83:1;
   // Light travels across neighbouring drops, with a finer ripple
   // crossing it. Both waves use the simulation clock, including on seek.
   const u=(b.x-p.cx)/p.rx,v=b.y/p.ry;
   const crest=shimmer?.5+.5*sin(6.8*u+2.7*v-3.25*t+1.5*cos(4.1*v-1.8*t)):0;
   // Vary the length and exposure of individual trails. Approach the
   // measured points of contact continuously, without touching physics.
   const speck=waterLight?(b.seed*791.31)%1:0;
   if(waterLight&&!b.mode){
     const distance=p.cy-y-crownRadius(p,u)*sqrt(max(0,1-u*u));
     const drift=k*smooth(4,44,distance);
     x+=drift*3.8*sin(23.4*b.seed+b.j);
     y+=drift*9.2*cos(35.7*b.seed+2*b.n)
   }
   // Stretch the highlight along each drop's own tangent. On contact,
   // keep it short so the forehead and the name stay clear.
   const pulse=vocal?vocalFacet(vocal,p,u,y,speck):0;
   const opening=vocal?(.72*breath+.4*attack+.82*pulse)*(.24+.76*speck):0;
   const base=(.47+.99*b.r+.19*b.seed)*k*tail*contact*
     (shimmer&&!b.mode?(waterLight?.43+1.43*speck:lit?.85+1.13*crest:1.54+.76*crest):1);
   const half=base+min((b.mode?.83:3.9)*k,base*opening*(b.mode?.44:1));
   const dx=sin(b.angle)*half,dy=cos(b.angle)*half;
   const shape=clamp(floor((b.r-.31)*3.4),0,3);
   const bucket=(waterLight?clamp(floor(.55*shape+1.47*speck+.72*crest),0,3):shimmer?clamp(floor(.57*shape+2.1*crest),0,3):shape)+(b.mode?4:0);
   if(glass)rainGlass.run(c,b,p,x,y,ink,k,rainOpacity*tail,opening,speck,crest,water.lean);
   else sizes[bucket].push(x-dx,y-dy,x+dx,y+dy);
   if(waterLight){
     const limit=b.mode?.74:.81;
     const glisten=.24*breath+.76*pulse;
     if(tail>.96&&b.y>0&&b.y<545&&b.seed>limit-.18*glisten){
       const moment=(b.seed*73.21)%1;
       const tilt=.5+.5*cos(t*(3.4+moment*5.8)+speck*37+u*5+2.1*v);
       const gain=b.seed>limit?1:smooth(0,.08,b.seed-limit+.18*glisten);
       const light=gain*min(1,tilt*tilt*(.42+.58*moment)*(1+.54*breath)+glisten*(.16+.84*moment));
       if(light>.035)glints.push(glass?x:x+dx,glass?y:y+dy,k*(.22+.93*speck)*(b.mode?.72:1)*(1+.26*breath+.43*pulse),light,b.seed,b.mode)
     }
   }else if(lit&&b.y>0&&b.y<540&&tail>.98&&b.mode!==4){
     const tone=(b.seed*57.91)%1;
     const glimmer=.5+.5*cos(b.age*6.2+b.seed*22+b.n*.9+2.3*b.j);
     const peak=.5+.5*cos(14*u-3.9*v+3.4*t+b.seed*2.81);
     const focus=(.2+.8*crest)*peak*(.48+.52*glimmer);
     if(focus>.10||b.seed>.66){
       const size=(.44+.59*b.r)*(b.mode?.64:1)*k;
       glints.push(b.x+dx,b.y+dy,size,focus,tone,b.seed,b.mode,glimmer)
     }
   }else if(!lit&&shimmer&&b.seed>.48&&b.y>0&&b.y<540&&tail>.98&&b.mode!==4){
     const ripple=.5+.5*cos(17*u-3*v+4.4*t+b.seed*3.7);
     const focus=crest*crest*ripple*ripple*smooth(.48,.98,b.seed);
     if(focus>(water.lean?.46:.085)){
       const radius=(1.64+1.65*b.r)*(b.mode?.69:1)*k;
       glints.push(b.x+dx,b.y+dy,radius,focus,b.seed)
     }
   }
 }
 if(glass)c.restore();
 c.save();c.globalAlpha*=alpha;c.lineCap='round';c.strokeStyle='#fff';
 const opacity=c.globalAlpha;
 for(let j=0;j<sizes.length;j++){
   const a=sizes[j];if(!a.length)continue;
   const level=j%4;
   const exposure=waterLight?(j<4?.14+level*.16+.13*ink.light:.30+.17*level):lit?.35+.17*level+.08*ink.light:shimmer?.70+.10*level:1;
   c.globalAlpha=opacity*min(1,exposure+(j<4?.32:.23)*breath+.13*attack);
   c.lineWidth=(lit?.52+level*.14:shimmer?.60+level*.14:.63+level*.126)*k;
   c.beginPath();
   for(let i=0;i<a.length;i+=4){c.moveTo(a[i],a[i+1]);c.lineTo(a[i+2],a[i+3])}
   strokeWater(c,ink,shimmer&&j>=4)
 }
 c.globalAlpha=opacity;
 if(waterLight){
   sheetLight(c,p,ink,t/.75,labels,k,water.lean,vocal);
   for(let i=0;i<glints.length;i+=6){
     const x=glints[i],y=glints[i+1],r=glints[i+2],f=glints[i+3];
     const z=glints[i+4],spray=glints[i+5],wall=ink.at(x,y);
     reflection(c,x,y,r*(.7+.4*f),f,floor(5*((z*39.7)%1)),(z>.958&&!spray)?1:0,wall);
     if(f>.44&&z>(spray?.86:.91)){
       reflection(c,x,y,min(spray?.46:.38,r*.51),smooth(.44,.96,f),4,2,wall)
     }
   }
 }else if(lit){
   for(let i=0;i<glints.length;i+=8){
     const x=glints[i],y=glints[i+1],r=glints[i+2],f=glints[i+3],z=glints[i+4];
     const seed=glints[i+5],spray=glints[i+6],twinkle=glints[i+7],wall=ink.at(x,y);
     const hue=floor(z*4.999),wide=y<p.cy-crownRadius(p,0)-24;
     if(seed>(spray?.88:.73)){
       const soft=seed>.89;
       const size=r*(.21+.57*twinkle+.34*f);
       reflection(c,x,y,size,(.19+.59*twinkle)*(soft?.70:.93),hue,soft?1:0,wall)
     }
     if(f>.19&&seed>(spray?.78:.35)&&(!water.lean||f>.4)){
       lightCluster(c,x,y,r,min(1,f*1.06),z,t,wall,wide?62:spray?19:26,water.lean||spray)
     }
   }
 }else for(let i=0;i<glints.length;i+=5){
   const x=glints[i],y=glints[i+1],r=glints[i+2],f=glints[i+3];
   rippleLight(c,ink,x,y,r,f,glints[i+4]<.82)
 }
 c.restore()
}
function hollow(c,x,y,r,alpha,t){
 if(r<.8||alpha<.01)return;
 c.save();c.globalAlpha*=alpha;c.translate(x,y);
 if(!iridescentGlass){
   c.lineWidth=clamp(.72+.021*r,.78,1.14);c.strokeStyle='#fff';
   c.beginPath();c.arc(0,0,r,0,2*PI);c.stroke()
 }else membrane(c,r,t,0,x*.1);
 c.restore()
}
function floatRings(c,p,sec,labels,alpha,foam){
 const rings=foam.rings;
 const reply=labels.find(q=>q.replyPearl);
 for(let i=0;i<rings.length;i++){
   const [side,initial,r,lane,life]=rings[i];
   const f=(initial+sec/life)%1,width=side<0?p.cx-VIEW.left:VIEW.right-p.cx;
   const drift=7.2*sin(f*8.41+2.67*i)+3.8*sin(f*14.1-i*.61);
   const x=p.cx+side*clamp(mix(p.rx+r+9,width-r-6,lane)+drift,p.rx+r+6,width-r-4);
   const y=mix(491,55,f)+5*sin(7*f+.82*i)+clamp(p.cy-313,-62,87)*.16;
   const space=min(x-VIEW.left,VIEW.right-x,abs(x-p.cx)-p.rx);
   const scale=min(1,...labels.map(q=>smooth(1,r+5,Math.hypot(q.x-x,q.y-y)-q.r)));
   // Give the single echo its own breathing room. An ambient bubble
   // drifts past behind it, instead of forming a second vertical pair.
   const separation=reply?Math.hypot(x-reply.x,y-reply.y)-reply.r-r:Infinity;
   const free=reply?mix(1,smooth(7,43,separation),reply.a):1;
   hollow(c,x,y,min(r,space-2)*scale,free*alpha*smooth(0,.09,f)*(1-smooth(.91,1,f)),sec)
 }
 const lead=labels.find(q=>q.lead||q.lane===0);
 if(!lead||warmRoom&&iridescentGlass)return;
 const z=smooth(.11,1.18,lead.age)*lead.a;
 for(let i=0;i<2;i++){
   const theta=.31*sin(sec*1.72-i*.3)+.11*lead.side;
   const d=lead.r+11+12*i;
   hollow(c,lead.x+d*sin(theta),lead.y+d*cos(theta),z*(i?2.8:5.2),alpha,sec)
 }
}
// Names and meters are painted after the membrane so they stay legible
// during the elastic landing, even against the dark side of the room.
function chorusPearl(c,person,point,sec,energy,personal,light){
 const {x,y,r,squash,age,k,a}=point;
 c.save();c.globalAlpha*=a;c.translate(x,y);
 c.strokeStyle=c.fillStyle='#fff';c.lineJoin=c.lineCap='round';
 const swell=energy*(.065+.015*sin(sec*4+k));
 const size=min(r*(1+swell),(min(x-VIEW.left,VIEW.right-x)-1.5)/(1+squash));
 c.save();c.scale(1+squash,1/(1+squash));
 if(!iridescentGlass){
   c.lineWidth=personal?1.65:1.21+.15*energy;
   c.beginPath();c.arc(0,0,size,0,PI*2);c.stroke();
   if(personal){
     const arc=-2.62+.25*sin(1.5*age);
     c.lineWidth=1.7;c.beginPath();c.arc(0,0,size-3.7,arc,arc+.48);c.stroke()
   }
 }else if(warmRoom){
   membrane(c,size,sec,3,k,personal||point.lead&&point.lane==null)
 }else{
   membrane(c,size,sec,3,k);
   if(personal)veilStar(c,.71*size,-size*.68,6.3,.83,-.17);
   c.fillStyle='#172c6036';c.beginPath();c.arc(0,0,.92*r,0,2*PI);c.fill()
 }
 c.restore();
 // A little shade only under the lettering on a light wall. Keep the
 // iridescent rim transparent, including the moving reflection.
 if(light&&max(...light)>.05){
   const level=mix(light[+(x>240)*2],light[1],1-smooth(140,285,y));
   const shade=c.createRadialGradient(0,0,.24*r,0,0,.87*r);
   shade.addColorStop(0,'rgba(31,40,99,'+(.24*level)+')');
   shade.addColorStop(1,'rgba(31,40,99,0)');
   c.save();c.fillStyle=shade;c.fillRect(-r,-r,2*r,2*r);c.restore()
 }
 c.shadowColor='rgba(26,15,9,.63)';c.shadowBlur=2.5;
 lettering(c,{x:0,y:0,glyphSize:r*(1+.014*energy),phase:sec+k,voice:energy},person.name);
 c.restore()
}
function ensembleScene(c,p,g,role){
 const sec=g.elapsed,end=g.chorusEnd,host=role==='host',q=g.q;
 // The plate belongs to the room. Changing who holds a card cannot
 // change the order of the strokes, the portrait or the visible names.
 if(g.lockedGlass){
   steamFinish(c,p,q.glass,4+g.mistAge,q.signers[0].name);
   return
 }
 const energy=g.audioAvailable?g.pressure:.17+.82*demoLevel(sec+.12);
 const finish=1-smooth(end-.56,end,sec);
 const notes=chorusLayout(p,g,role);
 if(q.response)q.response.labels=notes;
 const age=q.sent?sec-q.releasedSec:-1;
 const response=age<0?0:smooth(0,.38,age)*(1-smooth(1.39,2.14,age));
 c.save();c.globalAlpha*=finish;
 const strength=host?.74:1;
 if(warmRoom)tide.stage(c,p,g,notes[0],strength,notes);
 if(warmRoom){
   fallLines(c,p,g.water,notes,strength*(1-.80*response)*(.45+.55*smooth(0,.35,sec))*(1-smooth(4.82,5.95,sec)))
 }else{
   c.save();c.globalAlpha*=.72*strength*(1-.83*response);
   g.water.paint(c,p,'',energy,true,notes);c.restore()
 }
 floatRings(c,p,sec,notes,strength*.90*(1-.65*response),g.water.foam);
 if(q.sent){
   c.save();c.globalAlpha*=strength;
   if(warmRoom)roomAnswer(c,p,notes,g,age*.80);
   else drawEchoRoom(c,p,notes,{...q,sent:true,age:age*1.3});
   c.restore()
 }
 if(warmRoom)resonance.paint(c,p,g,notes,strength);
 for(const note of notes){
   c.save();if(host)c.globalAlpha*=.94;
   chorusPearl(c,note.person,note,sec,energy,note.personal,p.light);c.restore()
 }
 c.restore()
}
// Pin the wave to the pose at release. Its arc leaves the shoulder and
// travels around the head, so the interior stays open even on a seek.
function roomAnswer(c,p,notes,g,age){
 const q=g.q;
 if(!g.rippleGain||tide.enabled()&&typeof document!=='undefined')return;
 if(age<0||age>=1.90)return;
 const echo=q.echo||(q.echo={sent:true,at:q.at,start:q.releasedSec,mode:q.mode,perimeter:true,trace:q.trace.slice()});
 if(q.releaseSpot&&!waveOrigins.has(echo)){echo.age=0;drawReplyWave(null,p,[q.releaseSpot],echo)}
 echo.age=age;c.save();c.globalAlpha*=g.rippleGain;drawReplyWave(c,p,notes,echo);c.restore()
}
// The moving glint on the film leads into the tiny splash at contact.
// It shares the shower's measured wall light, with no new overlay or cue.
function contactLight(c,p,g,b){
 if(!iridescentGlass||!sparkleEnabled||!naturalGleam)return;
 const t=g.elapsed,s=b.side,wall=p.light?.[s<0?0:2]||0;
 if(t<.57){
   const angle=-2.49+1.82*smooth(0,.55,t),f=sin(PI*t/.57)**2;
   lightCluster(c,b.x+.94*b.r*cos(angle),b.y+.94*b.r*sin(angle),1.35,f,.17,t,wall,33,g.lean)
 }
 if(!g.q.caught||tide.enabled())return;
 const dt=g.q.airTime;
 if(dt>=.61)return;
 const site=g.q.splash||(g.q.splash={x:(b.x-p.cx)/p.rx,r:b.r});
 const hit=silkContact(new Side(p,s),p.cx+site.x*p.rx,site.r,0);
 const u=smooth(0,.08,dt)*(1-smooth(.08,.39,dt));
 lightCluster(c,hit.x,hit.y-2,1.65,u,.85,t,wall,47,g.lean);
 for(let i=0;i<(g.lean?7:13);i++){
   const seed=(.33+i*.618034)%1;
   const a=dt-.085*seed,life=.28+.24*((7*i%13)/13);
   if(a<=0||a>=life)continue;
   const x=hit.x+s*(seed-.39)*174*a;
   const y=hit.y-(56+(i*29%87))*a+258*a*a;
   if(x<40||x>440||y>hit.y+2)continue;
   const f=sin(PI*a/life)**.74;
   reflection(c,x,y,(.46+seed*.83)*f,.93*f,i%5,i%4===1?1:0,wall)
 }
}
function whiteSolo(c,p,g){
 const q=g.q,t=g.clock,sec=g.elapsed,age=q.sent?sec-q.releasedSec:-1;
 const strength=g.audioAvailable?g.pressure:.14+.85*demoLevel(sec+.12);
 const tier=g.tier,remain=q.sent?g.finishDuration-q.age:10;
 const end=smooth(0,tier===1?.67:1,remain);
 const clear=g.canSign?1-smooth(ECHO_OVERLAP,ECHO_OVERLAP+.65,q.age):1;
 const fade=(q.sent?clear:1)*end;
 if(fade<=.001)return;
 const h=ensembleHero(p,g),idle=g.water.previewSeconds;
 const time=sec+(idle||0);
 if(idle!=null){
   h.x=clamp(h.x-h.side*(5+5*sin(idle*2.4)),VIEW.left+h.r+4,VIEW.right-h.r-4);
   h.y-=40+22*sin(idle*1.85)+5*sin(idle*3.25);
   h.squash=.025*cos(2.5*idle)
 }
 if(q.approach&&sec<.38){
   const k=smooth(0,.38,sec);
   h.x=mix(q.approach.x,h.x,k);h.y=mix(q.approach.y,h.y,k);h.r=mix(q.approach.r,h.r,k)
 }
 const pos=adjustFilm(h.x,h.y,h.r,'main');
 const note={...h,age:sec,k:0,lead:true,a:1,label:true,x:pos.x,y:pos.y,squash:h.squash+pos.squash};
 if(t>=1.44&&!q.sent)noteFilm('main',pos.x,pos.y,h.r);
 const reply=replyPearl(p,g,note);
 const labels=reply?[note,reply]:[note];
 c.save();c.globalAlpha*=fade;
 tide.stage(c,p,g,note,1,labels);
 if(q.response)q.response.labels=labels;
 const quiet=age<0?0:smooth(.01,.31,age)*(1-smooth(1.23,1.86,age));
 fallLines(c,p,g.water,labels,1-(.84-.46*(g.water.vocal?.level||0))*quiet);
 floatRings(c,p,time,labels,.93-.55*quiet,g.water.foam);
 if(tier>=3&&q.sent)roomAnswer(c,p,labels,g,g.canSign?q.age*.99:tier===3?q.age*.79:age);
 responses.halo(c,note,g,p.light,false);
 if(reply)responses.halo(c,reply,g,p.light,true);
 if(reply)paintReplyPearl(c,reply,g.audioAvailable?(q.response?.level??strength):.14+.85*demoLevel(reply.phase+.12),p.light);
 chorusPearl(c,{name:g.name},note,time,strength,false,p.light);
 if(g.direct)contactLight(c,p,g,note);
 c.restore()
}

// A water drop has two visible faces. The shaded edge is displaced from
// the pin light, so neither side cancels the other against a pale wall.
// These optical samples contain no camera imagery.
const rainGlass=(()=>{
 const sheets=new Map();
 function streak(tone,lavender){
   const key=tone*2+Number(lavender);
   if(sheets.has(key))return sheets.get(key);
   const sprite=document.createElement('canvas');sprite.width=48;sprite.height=128;
   const m=sprite.getContext('2d'),light=tone/4;
   m.scale(8,8);m.translate(3,0);
   const ramp=(color,low,high)=>{
     const g=m.createLinearGradient(0,0,0,16);
     for(const [v,a] of [[0,0],[.21,.24],[.58,.75],[.85,1],[.94,.87],[1,0]])
       g.addColorStop(v,'rgba('+color+','+a*mix(low,high,light)+')');
     return g
   };
   const slash=(x,w,fill)=>{
     m.fillStyle=fill;m.beginPath();m.moveTo(x-w*.32,0);
     m.bezierCurveTo(x-w*.33,5,x-w*.29,11,x-w*.39,13.15);
     m.bezierCurveTo(x-w*.54,15.76,x+w*.54,15.76,x+w*.39,13.15);
     m.bezierCurveTo(x+w*.30,11,x+w*.33,5,x+w*.32,0);m.closePath();m.fill()
   };
   const shadow=lavender?'69,67,122':'32,83,121';
   slash(.22,3.3,ramp(shadow,.06,.17));
   slash(.30,1.7,ramp(shadow,.26,.84));
   slash(-.08,1.56,ramp(lavender?'196,192,255':'132,226,255',.88,.80));
   slash(-.45,.95,ramp('253,255,255',1,.96));
   m.fillStyle='#ffffff';m.beginPath();m.ellipse(-.25,13.82,.54,.76,0,0,PI*2);m.fill();
   sheets.set(key,sprite);return sprite
 }
 function run(c,b,p,x,y,ink,k,tail,opening,speck,crest,lean){
   const wall=ink.at(x,y),mode=b.mode,sliding=mode===2||mode===3||mode===7;
   const hero=sliding&&b.npts>=2;
   const light=clamp(.18+.65*speck+.17*crest+.16*opening);
   if(!mode){
     // Fine, sparse columns of varying exposure; the denser end leads.
     const mass=clamp(.64*speck+.36*(b.r-.32)/1.14);
     const length=k*(5+18*mass**2+2.4*opening)*(1+.08*crest);
     const width=clamp(k*(.52+.43*mass+.19*wall),.68,1.27);
     c.globalAlpha=tail*(.26+.74*smooth(.13,.66,speck))*clamp(.22+.70*light+.24*wall);
     const stamp=streak(Math.round(4*wall),(b.seed*51.8)%1<.34);
     const edge=y+.36*k;
     c.drawImage(stamp,x-width*3,edge-.93*length,6*width,length);
     if(mass>.70){
        tide.liquid(c,x,edge,k*(.75+mass),.90,wall,b.angle,1.66);
     }
     return
   }
   // On the crown water gathers into points, not upright dash marks.
   const pin=mode===1||mode===4;
   const tone=(b.seed*5.71)%1;
   c.globalAlpha=tail*(pin?.30:hero?1:.68)*clamp(light+.06+.22*wall);
   if(hero){
     const track=b.track;
     c.save();c.lineCap=c.lineJoin='round';
     const length=b.npts,alpha=tail*clamp(.57+.37*light+.14*wall);
     let px=x,py=y;
     for(let i=0;i<length;i++){
       const tx=p.cx+track[2*i]*p.rx,ty=p.cy+track[2*i+1]*p.ry;
       const f=1-i/length;
       if((tx-px)**2+(ty-py)**2>144*k*k)break;
       if(i>0||abs(tx-px)+abs(ty-py)>.1){
         const width=k*(.32+1.06*f)*(.63+.37*b.r);
         const shade=ink.at(tx,ty);
         if(shade>.06){
           c.globalAlpha=alpha*f*shade*.85;c.lineWidth=min(1.92,width+.67);
           c.strokeStyle=tone<.4?'#534c95':'#18578a';
           c.beginPath();c.moveTo(px+.48,py+.28);c.lineTo(tx+.48,ty+.28);c.stroke()
         }
         c.globalAlpha=alpha*f**.78;
         c.lineWidth=min(width,1.6);c.strokeStyle=f>.60?'#faffff':tone<.4?'#d5ceff':'#93eaff';
         c.beginPath();c.moveTo(px,py);c.lineTo(tx,ty);c.stroke()
       }
       px=tx;py=ty
     }
     c.restore();c.globalAlpha=tail;
     const size=k*(1.27+1.04*b.r+.43*opening);
     tide.liquid(c,x,y,size,.98,wall,b.angle,1.33);
     if(!lean&&crest>.56)reflection(c,x-.38*size,y-.45*size,.29+.28*light,(crest-.56)*1.8,4,0,wall)
   }else{
     const radius=k*(.33+b.r*(pin?.49:.62)+.12*opening);
     if(!lean&&light>.58){
       tide.liquid(c,x,y,radius,.98,wall,b.angle,sliding?1.84:1.06)
     }else{
       c.fillStyle=wall>.48?(tone<.41?'#6067a1':'#226e9c'):'#e2faff';
       c.beginPath();c.arc(x,y,radius,0,2*PI);c.fill()
     }
   }
 }
 return {run}
})();
