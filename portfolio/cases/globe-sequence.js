(() => {
  const strip = document.querySelector('#flow .sequence');
  const nav = document.querySelector('.frame-nav');
  const frames = [...strip.children];
  const buttons = [...nav.querySelectorAll('button')];
  nav.hidden = false;
  const mark = i => buttons.forEach((b,j) => b.setAttribute('aria-pressed',String(j===i)));
  const nearest = () => Math.round(strip.scrollLeft / (frames[1].offsetLeft - frames[0].offsetLeft));
  function show(i, instant=false) {
    const index = Math.max(0,Math.min(i,frames.length-1));
    strip.scrollTo({left:frames[index].offsetLeft-frames[0].offsetLeft,
      behavior:instant || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant':'smooth'});
    mark(index);
  }
  document.querySelectorAll('[data-frame]').forEach(el=>el.addEventListener('click',()=>show(Number(el.dataset.frame),el.tagName==='A')));
  strip.addEventListener('scroll',()=>mark(nearest()),{passive:true});
  strip.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();show(nearest()+(e.key==='ArrowLeft'?-1:1));
  });
  mark(nearest());
})();
