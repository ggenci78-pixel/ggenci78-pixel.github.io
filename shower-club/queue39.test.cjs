const test=require('node:test');
const assert=require('node:assert/strict');
const {engine}=require('./build.cjs');
const {LiveGift,photoPose,giftReceipt}=engine();

function room(){
 const g=LiveGift.live(()=>.75),p=photoPose();
 g.timelineOnly=true;
 let seq=0;
 const send=(senderId,n,eventId=++seq,name=senderId)=>g.offer(n,name,{
   group:true,practice:true,direct:true,rare:false,senderId,eventId
 });
 const receipts=()=>{
   const labels=[];
   const canvas=new Proxy({
     globalAlpha:1,measureText:name=>({width:name.length*10}),
     createLinearGradient:()=>({addColorStop(){}}),
     fillText:value=>labels.push(value)
   },{get:(target,k)=>target[k]??(()=>{})});
   giftReceipt(canvas,{width:32},g,p);return labels
 };
 const events=[],mirrors=[];
 let last;
 const until=(stop=()=>g.done&&!g.queue.length)=>{
   for(let i=0;i<600;i++){
     if(stop())return;
     g.step(1/15,p);
     events.push(...g.hits.splice(0));
     if(g.mist&&g.q!==last){
       mirrors.push(g.groupSign?g.q.signers.map(s=>[s.key,s.name]):[[g.senderKey,g.name]]);last=g.q
     }
   }
   assert.fail('room did not settle within 40 s')
 };
 return {g,send,receipts,until,events,mirrors}
}

test('A5 B1 A5 upgrades A in place and writes just A without a replay',()=>{
 const {g,send,receipts,until,events,mirrors}=room();
 assert.equal(send('A',5),'start');
 assert.equal(send('B',1),'join');
 until(()=>g.q.sent);
 assert.deepEqual(receipts(),[]);
 const q=g.q;
 assert.equal(send('A',5,'again'),'combo');
 assert.equal(send('A',5,'again'),'duplicate');
 assert.equal(g.q,q);
 assert.deepEqual(receipts(),['A','×10']);
 assert.deepEqual(q.shared.map(p=>p.count),[10,1]);
 assert.deepEqual(g.queue,[]);assert.deepEqual(g.q.signers.map(s=>s.key),['id:A']);
 assert(!g.canSign);
 until(()=>g.lockedGlass&&g.mist);
 assert.deepEqual(receipts(),[]);
 until();
 assert.deepEqual(mirrors,[[['id:A','A']]]);
 for(const kind of ['send','dedicate','land'])assert.equal(events.filter(e=>e===kind).length,1);
 assert.equal(send('A',5,'again'),'duplicate')
});

test('identical names use account IDs and the room total never purchases a signature',()=>{
 const {g,send,until,mirrors}=room();
 send('A',5,1,'Luna');send('B',5,2,'Luna');
 assert.equal(g.queue.length,0);
 assert.equal(send('B',5,3,'Luna'),'combo');
 assert.equal(g.count,5);
 assert.equal(g.lastReceipt.count,10);
 assert.deepEqual(g.q.shared.map(p=>p.count),[5,10]);
 until();
 assert.deepEqual(mirrors,[[['id:B','Luna']]])
});

test('ten tens earn ten immediate personal receipts and a single shared glass plate',()=>{
 const {g,send,receipts,until,mirrors,events}=room();
 const users=Array.from({length:10},(_,i)=>'u'+i);
 for(const [i,name] of users.entries()){
   assert.equal(send(name,10),i?'join':'start');
   if(g.crowded)assert(g.viewAs('id:'+name));
   assert.deepEqual(receipts().slice(-2),[name,'×10'])
 }
 assert.equal(g.queue.length,0);assert.equal(g.q.signers.length,10);
 assert.equal(g.q.shared.reduce((n,p)=>n+p.count,0),100);
 until();
 assert.deepEqual(mirrors,[users.map(u=>['id:'+u,u])]);
 assert.equal(events.filter(e=>e==='dedicate').length,1);assert(g.elapsed<8);
 assert.equal(events.filter(e=>e==='send').length,1)
});

test('a second ten arriving during an autograph gets a receipt without taking over',()=>{
 const {g,send,receipts,until,mirrors}=room();
 send('A',10);until(()=>g.mist);
 const first=g.q;
 assert.equal(send('B',10),'queue');
 assert.deepEqual(receipts(),['B','×10']);
 assert.equal(g.q,first);assert.equal(g.name,'A');
 until();
 assert.deepEqual(mirrors,[[['id:A','A']],[['id:B','B']]])
});

test('personal overflow is conserved, signatures keep their order and reset cancels them',()=>{
 const {g,send,receipts}=room();
 send('A',5);send('B',10);send('A',10);
 assert.deepEqual(g.queue.map(j=>[j.key,j.count]),[['id:A',5]]);
 assert.equal(g.lastReceipt.overflow,5);assert.deepEqual(g.q.signers.map(s=>s.key),['id:B','id:A']);
 assert.equal(g.queue.concat(g.q.shared).reduce((n,j)=>n+j.count,0),25);
 g.reset();
 assert.deepEqual(receipts(),[]);
 assert.deepEqual(g.queue,[]);assert.equal(g.lastReceipt,null)
});
test('a late ten gets its own card, and cannot overwrite a public mirror',()=>{
 const {g,send,until,mirrors}=room();
 send('A',10);send('B',10);
 until(()=>g.lockedGlass);
 assert.equal(send('C',10),'queue');assert.equal(g.lastReceipt.key,'id:C');assert(g.lastReceipt.signature);
 assert.equal(g.q.signers.length,2);until();
 assert.deepEqual(mirrors,[[['id:A','A'],['id:B','B']],[['id:C','C']]])
});
test('a duplicate cannot produce two dedications and a room total is never a personal ten',()=>{
 const {g,send,until,mirrors}=room();
 for(let i=0;i<10;i++)send('A'+i,5);
 assert(!g.groupSign);
 send('A2',5,88);assert.equal(send('A2',5,88),'duplicate');send('A8',5,89);
 until();assert.deepEqual(mirrors,[[['id:A2','A2'],['id:A8','A8']]])
})
