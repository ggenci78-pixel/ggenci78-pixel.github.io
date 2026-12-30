'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {src}=require('./build.cjs');
const api=()=>new Function(src+';return {LiveGift,photoPose,ensembleHero,replyPearl,VIEW,setPair(v){duetEnabled=v}}')();
test('a single gift opens one unlabelled reply on the opposite side, after the name',()=>{
 for(const count of [1,3,5,10]){
   const {LiveGift,photoPose,ensembleHero,replyPearl}=api(),p=photoPose(),g=LiveGift.live(()=>.75);
   g.offer(count,'Luna',{practice:true,rare:false});
   let shown=0,ended=false;
   for(let i=0;i<180&&g.active;i++){
     const main=ensembleHero(p,g);
     const b=replyPearl(p,g,main);
     if(i<=6)assert.equal(b,null);
     if(b){
       assert(!ended);assert(!b.label);assert.equal(b.side,1);
       assert(main.x<p.cx && b.x>p.cx+p.rx);
       assert(b.r<.64*main.r);
       if(i===53){assert(b.a>.98);assert(main.y-b.y>main.r*1.9);assert(b.r>.48*main.r)}
       if(b.a>.75)shown++;
       if(g.canSign)assert(g.mistAge<.3)
     }else if(shown)ended=true;
     g.step(1/30,p)
   }
   assert(shown>50);assert(ended);assert.equal(g.count,count)
 }
});
test('off-centre live poses leave room for the head, viewport and shadow',()=>{
 const {photoPose,ensembleHero,replyPearl,VIEW}=api();
 const g={clock:2.35,elapsed:1.82,water:{},q:{caught:false,sent:false}};
 for(const cx of [137,170,205,226,240,258,315,357])for(const rx of [70,93,110,141]){
   const p={...photoPose(),cx,rx};
   const main=ensembleHero(p,g);
   for(const t of [0,.57,1.21,2.08,3.75,9.11]){
     g.water.previewSeconds=t;
     const b=replyPearl(p,g,main);
     if(!b)continue;
     const r=b.r*(1+Math.abs(b.squash));
     assert.equal(b.side,-main.side);
     assert(b.x-r>=VIEW.left&&b.x+r<=VIEW.right);
     assert(Math.abs(b.x-cx)-r>=rx)
   }
 }
});
test('switching layouts is reversible, group lanes never gain a fifth bubble',()=>{
 const {photoPose,ensembleHero,replyPearl,setPair}=api(),p=photoPose();
 const g={clock:2.35,elapsed:1.82,water:{},q:{caught:false,sent:false}};
 const main=ensembleHero(p,g),b=replyPearl(p,g,main);
 setPair(false);assert.equal(replyPearl(p,g,main),null);
 setPair(true);assert.deepEqual(replyPearl(p,g,main),b);
 g.water.previewSeconds=.62;
 assert.notDeepEqual(replyPearl(p,g,main),b);
 assert.deepEqual(ensembleHero(p,g),main);
 g.ensemble=true;assert.equal(replyPearl(p,g,main),null)
});
