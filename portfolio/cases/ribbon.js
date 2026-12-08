function ribbonEdge(x) {
  const t = Math.max(0, Math.min(1, x));
  const scale = 0.92 + 0.32 * t ** 3;
  const position = 0.92 * t + 0.08 * t ** 4 + (x - t) * scale;
  return {scale, position};
}
export function mountRibbon(root,openImage) {
  const items = [...root.querySelectorAll('[data-stack-item]')];
  const viewport = root.querySelector('.stack-scroll,.ribbon-scroll');
  const caption = root.querySelector('[data-stack-current]');
  const status = root.querySelector('[data-stack-status]');
  let current = 0;
  let frame, displayed = -1;
  let bounds = [];
  function measure() {
    bounds = items.map(button => {
      const cell = button.parentElement;
      return {left:cell.offsetLeft, width:cell.offsetWidth};
    });
    schedule();
  }
  function draw() {
    frame = 0;
    const width = viewport.clientWidth;
    const offset = viewport.scrollLeft;
    const end = offset + width >= viewport.scrollWidth - 1;
    let closest = Infinity;
    items.forEach((button, index) => {
      const cell = bounds[index];
      const x = (cell.left + cell.width / 2 - offset) / width;
      // Project both edges onto one curved ribbon so neighbouring prints share a vanishing line.
      if (x > -1 && x < 2) {
        const left = cell.left - offset;
        const right = left + cell.width;
        const near = ribbonEdge(left / width);
        const far = ribbonEdge(right / width);
        const shift = near.position * width - left;
        const depth = near.scale / far.scale;
        const stretch = ((far.position * width - left) * depth - shift) / cell.width;
        const perspective = (depth - 1) / cell.width;
        button.style.transform = `matrix3d(${stretch},0,0,${perspective},0,${near.scale},0,0,0,0,1,0,${shift},0,0,1)`;
      } else {
        button.style.transform = '';
      }
      const distance = Math.abs(x - 0.44);
      if (distance < closest) { closest = distance; current = index; }
    });
    if (offset < 1) current = 0;
    if (end) current = items.length - 1;
    if (displayed === current) return;
    displayed = current;
    caption.querySelector('span').textContent = items[current].dataset.label;
    status.textContent = (current + 1) + ' / ' + items.length;
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(draw); };
  viewport.addEventListener('scroll', schedule, {passive:true});
  const resize=new ResizeObserver(measure);resize.observe(viewport);
  items.forEach(item=>resize.observe(item.parentElement));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let glide = 0, destination = 0;
  function stopGlide() {
    cancelAnimationFrame(glide);
    glide = 0;
  }
  function glideTo(target) {
    destination = Math.max(0, Math.min(viewport.scrollWidth - viewport.clientWidth, target));
    if (reduced.matches) { viewport.scrollLeft = destination; return; }
    if (glide) return;
    let last = performance.now(), position = viewport.scrollLeft;
    function advance(now) {
      const delta = destination - position;
      if (Math.abs(delta) < 0.6) {
        viewport.scrollLeft = destination;
        glide = 0;
        return;
      }
      position += delta * (1 - Math.exp(-Math.max(1, now-last) / 74));
      last = now;
      viewport.scrollLeft = position;
      glide = requestAnimationFrame(advance);
    }
    glide = requestAnimationFrame(advance);
  }
  viewport.addEventListener('keydown',stopGlide);
  let pointer;
  let moved = false;
  viewport.addEventListener('pointerdown', event => {
    stopGlide();
    moved = false;
    if (event.pointerType === 'mouse' && event.button === 0)
      pointer = {x:event.clientX, left:viewport.scrollLeft, prev:event.clientX, time:performance.now(), speed:0};
  });
  viewport.addEventListener('pointermove', event => {
    if (!pointer || !event.buttons) { pointer = null; return; }
    const delta = event.clientX - pointer.x;
    if (Math.abs(delta) > 5 && !moved) {
      moved = true;
      viewport.setPointerCapture(event.pointerId);
    }
    if (moved) {
      const now = performance.now();
      const speed = (pointer.prev - event.clientX) / Math.max(8, now - pointer.time);
      pointer.speed = 0.45 * pointer.speed + 0.55 * speed;
      pointer.time = now;
      pointer.prev = event.clientX;
      viewport.scrollLeft = pointer.left - delta;
    }
  });
  viewport.addEventListener('pointerup', () => {
    if (pointer && moved && performance.now() - pointer.time < 70)
      glideTo(viewport.scrollLeft + Math.max(-3, Math.min(3, pointer.speed)) * 95);
    pointer = null;
  });
  viewport.addEventListener('pointercancel', () => { pointer = null; });
  viewport.addEventListener('wheel', event => {
    if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) { stopGlide(); return; }
    const step = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? viewport.clientWidth : 1);
    const target = Math.max(0, Math.min(viewport.scrollWidth - viewport.clientWidth, (glide ? destination : viewport.scrollLeft) + step));
    if (Math.abs(target - viewport.scrollLeft) < 1) return;
    event.preventDefault();
    glideTo(target);
  }, {passive:false});
  viewport.addEventListener('click', event => {
    const button = event.target.closest('[data-stack-item]');
    if (button && (!moved || event.detail === 0)) openImage(items,button.dataset.stackItem);
  });
  caption.onclick = () => openImage(items,items[current].dataset.stackItem);
  measure();
  return ()=>{resize.disconnect();cancelAnimationFrame(frame);stopGlide()};
}
