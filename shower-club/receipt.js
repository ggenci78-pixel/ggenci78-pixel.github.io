// Receipts are timed from the arrival of the individual event, even when
// the room already has a shared wave in progress.
function giftReceipt(c,icon,gift,p=photoPose()){
 if(!gift.active||!icon?.width)return;
 const latest=gift.lastReceipt;
 // An uninterruptible autograph does not suppress a new sender's receipt.
 // Draw it opposite the lettering. Do not announce an earned replay twice.
 if(latest?.queued&&(gift.q.shared||gift.direct||gift.lockedGlass||gift.mist)){
    const t=gift.elapsed-latest.received;
    if(t<2.25)receiptChip(c,icon,latest,t/1.8,gift.mist&&steamState.board?.below?-1:-2)
 }
 if(gift.lockedGlass||gift.mist)return;
 const people=gift.q.shared||[{name:gift.name,count:gift.count,received:latest?.queued?0:latest?.received}];
 // The single-view stream receives the same personal acknowledgement.
 if(gift.crowded){
    const viewer=gift.viewer,t=gift.elapsed-(viewer.ackAt??viewer.received);
    if(t<2.67)receiptChip(c,icon,viewer,t/2.14,-1,true);
    return
 }
 for(const [i,person] of people.entries()){
    const t=gift.elapsed-(person.ackAt??person.received??0);
    if(t<2.25)receiptChip(c,icon,person,t/1.8,people.length>1?i:-1)
 }
}
function receiptChip(c,icon,person,t,slot,personal=false){
 const alpha=(.88+.12*smooth(0,.13,t))*(1-smooth(.93,1.25,t));
 if(alpha<.005)return;
 c.save();c.globalAlpha*=alpha;
 c.font='600 14px -apple-system, Helvetica, Arial, sans-serif';
 const name=person.name,nick=min(slot<0?127:46,c.measureText(name).width),w=nick+81;
 const x=slot<0?53:49+(slot+.5)*127-w*.5;
 if(personal){c.translate(240-w*.67,75+5*(1-smooth(0,.22,t)));c.scale(1.34,1.34)}
 else c.translate(x,(slot===-2?518:73)+7*(1-smooth(0,.24,t)));
 const r=18,h=36;
 c.beginPath();c.arc(r,r,r,PI*.5,PI*1.5);c.arc(w-r,r,r,PI*1.5,PI*2.5);c.closePath();
 const fill=c.createLinearGradient(0,0,w,h);fill.addColorStop(0,'rgba(23,26,69,.86)');fill.addColorStop(1,'rgba(45,43,98,.7)');
 c.fillStyle=fill;c.fill();c.lineWidth=.78;c.strokeStyle='#dbeaff61';c.stroke();
 c.drawImage(icon,2,1,34,34);
 c.textAlign='left';c.textBaseline='middle';c.fillStyle='#fff';c.fillText(name,41,19,nick);
 c.font='italic 700 15px Helvetica, Arial, sans-serif';c.fillStyle='#b8f5ff';c.fillText('×'+person.count,48+nick,19);
 c.restore()
}
