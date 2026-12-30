// The second bubble is a reflection of the same gift. It has no sender,
// receipt, gesture target or voice capture of its own.
let duetEnabled=true;
function replyPearl(p,g,lead){
 if(!duetEnabled||!warmRoom||!iridescentGlass||g.ensemble)return null;
 const sec=g.elapsed,birth=sec-.21;
 if(birth<=0)return null;
 const side=-lead.side;
 const space=(side<0?p.cx-VIEW.left:VIEW.right-p.cx)-p.rx;
 // Make room for the head and the bright rim, including lateral sway.
 // When the performer is right against an edge, let the reflection go.
 const room=smooth(27,53,space);
 if(room<=.001)return null;
 const age=g.q.sent?max(0,sec-g.q.releasedSec):0;
 const release=g.tier===1?smooth(.025,.35,age):g.canSign?smooth(.12,.55,age):smooth(.23,.88,age);
 if(release>=.999)return null;
 const t=sec+(g.water.previewSeconds||0);
 const appear=smooth(0,.32,birth);
 const float=1-(1-clamp(birth/1.74))**2;
 const follow=smooth(1.73,3.03,sec);
 const rx=clamp(p.ry,76,139);
 const bounceTime=max(0,sec-(g.q.landedSec??sec)-.12);
 const lift=20*sin(5.2*bounceTime)*exp(-1.75*bounceTime);
 const idle=g.water.previewSeconds;
 const drift=idle!=null?18*sin(1.51*idle+1.9):0;
 const e=g.q.response;
 const pulse=e?.accent||0,level=e?.level||0;
 const lean=e?.tilt,{lean:move,hop}=responses.deflection(g,side);
 const answer=g.tier===3?responses.envelope(sec-(g.q.landedSec??100)-.62,.13,.23,.47):0;
 const offsetY=move*(side===lean?.dir?87:-72)-hop*89-24*level-24*pulse-32*answer;
 const y=offsetY+drift+lift-48*smooth(.48,1.73,sec)-19*smooth(1.7,2.75,sec)+p.cy+rx*(.77-.77*float-.51*follow)+6.4*sin(2.68*t+.07)+3.6*cos(1.4*t+.22)-25*release;
 const r0=min(21.4,.59*clamp(.5*(side>0?p.cx-p.rx-VIEW.left:VIEW.right-p.cx-p.rx)-3,23,36),.34*space);
 const bounce=exp(-5.1*birth)*sin(12.2*birth);
 const r=min(space*.42,lead.r*(.635+.16*max(level,pulse,move)),r0*(1+.37*level+.22*pulse+.23*answer+.18*move)*(.38+.62*appear+.13*bounce+.024*sin(2.93*t+.58))*(1-.44*release));
 const squash=-.095*bounce+.018*sin(3.17*t)-.11*pulse+.069*answer;
 const margin=r*(1+abs(squash))+4;
 const sway=move*(side===lean?.dir?14:-15)+13.6*sin(2.76*t+.86)+4.1*cos(4.49*t-.37);
 const offset=.5*space+sway*clamp((.5*space-margin)/16);
 const x=p.cx+side*(p.rx+offset);
 return {x,y:clamp(y,70+margin,520-margin),r,squash,side,phase:t,
   a:room*smooth(0,.22,birth)*(1-release),release,label:false,replyPearl:true}
}
function paintReplyPearl(c,b,energy,light){
 const {x,y,r,squash,phase:t}=b;
 const wall=light?light[b.side<0?0:2]:0;
 c.save();c.globalAlpha*=b.a;c.translate(x,y);c.scale(1+squash,1/(1+squash));
 // Same iridescent film as the signed gift, with one small moving reflection.
 const shade=c.createRadialGradient(0,0,.18*r,0,0,.92*r);
 shade.addColorStop(0,'rgba(39,41,92,'+(.14+wall*.23)+')');
 shade.addColorStop(1,'rgba(68,64,128,0)');
 c.fillStyle=shade;c.fillRect(-r,-r,2*r,2*r);
 giftLens(c,r,false,sin(1.8*t+2.3));
 c.save();c.rotate(.13*sin(1.86*t));
 giftStar(c,.98*r,t+.63);c.restore();
 if(sparkleEnabled)filmLights(c,r,t,2.6,true);
 // A single five-bar voice mark. Only the large bubble carries a name.
 c.scale(r/18.4,r/17.3);
 giftMeter(c,{voice:energy,phase:t},-.22,false);
 c.restore()
}
