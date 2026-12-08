(() => {
  const mouse = matchMedia('(hover:hover) and (pointer:fine) and (forced-colors:none)');
  const badge = document.createElement('span');
  badge.className = 'portfolio-cursor';
  badge.setAttribute('aria-hidden','true');
  document.body.append(badge);

  const reduced = matchMedia('(prefers-reduced-motion:reduce)');
  let x=0, y=0, toX=0, toY=0, frame=0, lastFrame=0;
  function hide() {
    badge.classList.remove('visible');
    cancelAnimationFrame(frame);
    frame=0;
  }
  function move(time) {
    const blend = reduced.matches ? 1 : 1-Math.exp(-Math.min(64,time-lastFrame)/32);
    lastFrame=time;
    x+=(toX-x)*blend; y+=(toY-y)*blend;
    badge.style.translate=x+'px '+y+'px';
    frame=Math.abs(x-toX)+Math.abs(y-toY)>.15 ? requestAnimationFrame(move) : 0;
  }
  function follow(event) {
    const target=event.target;
    if (!mouse.matches || event.pointerType==='touch' || !target.closest ||
        target.closest('input,textarea,select,video,canvas,iframe,[contenteditable=true],dialog')) { hide(); return; }
    let label='';
    if (target.closest('.binding')) label=target.closest('.open')?'收起简介':'展开简介';
    else if (target.closest('a.info')) label='进入项目';
    else if (target.closest('[data-stack-item],[data-open-image],.plates a,figure a[href]')) label='查看大图';
    else if (target.closest('a[href$=".pdf"]')) label='查看 PDF';
    else if (target.closest('a[href^="mailto:"]')) label='发邮件';
    else if (target.closest('a[href*="prototype"]')) label='体验原型';
    const action=target.closest('a[href],button:not(:disabled),[role=button],summary');
    if (!action && !label) { hide(); return; }
    if (badge.textContent!==label) badge.textContent=label;
    badge.classList.toggle('compact',!label);
    badge.classList.toggle('pressed',!!event.buttons);
    toX=event.clientX; toY=event.clientY;
    if (!badge.classList.contains('visible')) {
      x=toX; y=toY; badge.style.translate=x+'px '+y+'px';
    }
    badge.classList.add('visible');
    if (!frame) {lastFrame=performance.now();frame=requestAnimationFrame(move);}
  }
  for (const type of ['pointermove','pointerover','pointerdown','pointerup']) document.addEventListener(type,follow,{passive:true});
  document.documentElement.addEventListener('pointerleave',hide);
  document.addEventListener('keydown',hide);
  document.addEventListener('scroll',() => {
    if (!badge.classList.contains('visible')) return;
    const target=document.elementFromPoint(toX,toY);
    if (target) follow({target,clientX:toX,clientY:toY,pointerType:'mouse',buttons:0});
    else hide();
  },{capture:true,passive:true});
  window.addEventListener('blur',hide);

  const main=document.querySelector('main') || document.body;
  if (!window.IntersectionObserver || reduced.matches) return;
  const opening = '.project-title > *, .opening .intro > *, .hero .intro > *, .cover-copy > *, .title > *, main > .lead';
  const blocks = [
    'main > .heading > h1', '.shelf .books',
    'main > h1', 'main > section:not([class]) > :is(h3,p,a)', 'main > section:not([class]):has(> a):not(:has(h2))',
    '.page-heading', '.kpi-band', '.trend-panel > header', '.ranking-panel > header', '.home-heading', '.section-heading',
    '.prototype-notice', '#app h1', '#app h2', '#main h1', '#main h2', 'main h1', '.workspace h2',
    'main > .screen', 'main > p', '.hero-art', '.story > div > dd', 'dl.brief > div > dd', '.brief .decisions', '.sources', 'main h2',
    '.image-stack', '.plates > figure', '.plate-row > figure', '.frames > figure', '.sequence > figure', '.gallery > figure',
    '.pair > figure', '.pairs > figure', '.photo-examples > article', '.evidence-row', '.process-line',
    '.production-stages li > div', '.method-table tbody tr', '.test-trio', '.pe-filmstrip', '.family-grid', '.disc-stage', '.player', '.comparison > .copy',
    '.research .research-intro', '.research .stack-stage', '.research .study-browser-heading'
  ].join(',');
  // Observe individual reading units so a chapter entering the viewport does
  // not reveal the paragraphs and captions further down the page.
  const casePage=main.hasAttribute('data-edition');
  const caseContent=[
    'h1','h2','h3','p','dt','dd','figcaption',
    'figure img','figure video',
    '.project-title .category-line','.editorial-flow li','.process-line li',
    '.method-table tbody tr','.plot-row'
  ].join(',');
  const selector=casePage ? caseContent : opening+', '+blocks;
  const interactiveMedia='dialog,.sample-plates,.sample-tray,.stack-scroll,.ribbon-scroll,.viewer-strip';
  const seen = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    const visible = entries.filter(e => e.isIntersecting);
    visible.forEach(({target}, index) => {
      observer.unobserve(target);
      target.style.setProperty('--reveal-delay', Math.min(index,3)*100+'ms');
      target.classList.add('portfolio-shown');
    });
  }, {rootMargin:casePage ? '0px 0px -56px 0px' : '0px 0px -32px 0px'});

  function register(element) {
    if (seen.has(element) || element.closest(interactiveMedia) || element.parentElement?.closest(selector)) return;
    seen.add(element);
    element.classList.add('portfolio-reveal');
    observer.observe(element);
  }
  function scan(container) {
    if (container.matches(selector)) register(container);
    container.querySelectorAll(selector).forEach(register);
  }
  scan(main);
  const dynamic=main.querySelector('#research-view') || (document.querySelector('.workspace,#app,#main') || (location.pathname.includes('/prototype') ? main : null));
  if (dynamic) new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) scan(node);
  }).observe(dynamic,{childList:true,subtree:true});
})();
