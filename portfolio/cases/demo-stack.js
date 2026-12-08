import {mountRibbon} from './ribbon.js';
const dialog = document.querySelector('.stack-viewer');
const strip = dialog.querySelector('.viewer-strip');
const title = dialog.querySelector('.viewer-title');
let group = [];

// Fetch only nearby frames. Keep a complete image visible during slow transfers.
const nearby = new IntersectionObserver(entries => {
  for (const {target: image, isIntersecting} of entries) {
    if (!isIntersecting || !image.dataset.preview || !image.dataset.full) continue;
    nearby.unobserve(image);
    const preview = new Image();
    preview.fetchPriority = image.fetchPriority;
    preview.src = image.dataset.preview;
    preview.decode().then(() => {
      if (image.dataset.full) image.src = preview.src;
    }).catch(() => {
      image.title = '预览加载失败，点击查看原图';
    });
  }
}, {rootMargin: '100px 50%'});
function watchPreviews(container) {
  container.querySelectorAll('img[data-preview]').forEach(image => {
    if (image.getAttribute('src') !== image.dataset.preview) nearby.observe(image);
  });
}
watchPreviews(document);
// Keep the preview visible until the selected original has fully decoded.
function showOriginal(index) {
  const image = strip.children[index];
  if (!image?.dataset.full || image.dataset.pending) return;
  image.dataset.pending = 'true';
  const full = new Image();
  full.src = image.dataset.full;
  full.decode().then(() => {
    if (image.parentNode !== strip) return;
    image.src = full.src;
    delete image.dataset.full;
  }).catch(() => {
    delete image.dataset.pending;
    if (image.parentNode === strip) image.title = '高清图加载失败，当前显示预览图';
  });
}
function openImage(items, key) {
  group = items;
  strip.replaceChildren(...items.map(item => item.querySelector('img').cloneNode()));
  dialog.showModal();
  const index = items.findIndex(item => item.dataset.stackItem === key);
  strip.scrollLeft = index * strip.clientWidth;
  title.textContent = items[index].dataset.label;
  watchPreviews(strip);
  showOriginal(index);
  strip.focus();
}
strip.addEventListener('scroll', () => {
  const item = group[Math.round(strip.scrollLeft / strip.clientWidth)];
  if (item) title.textContent = item.dataset.label;
});
let settle;
strip.addEventListener('scroll', () => {
  clearTimeout(settle);
  settle = setTimeout(() => {
    if (dialog.open) showOriginal(Math.round(strip.scrollLeft / strip.clientWidth));
  }, 120);
}, {passive:true});
strip.addEventListener('wheel', event => {
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || event.ctrlKey) return;
  event.preventDefault();
  strip.scrollLeft += event.deltaY;
}, {passive:false});
dialog.querySelector('button').onclick = () => dialog.close();
dialog.addEventListener('close', () => {
  clearTimeout(settle);
  for (const image of strip.children) nearby.unobserve(image);
  strip.replaceChildren();
});
for(const root of document.querySelectorAll('.image-stack'))mountRibbon(root,openImage);
let drag;
strip.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'mouse' || event.button !== 0) return;
  event.preventDefault();
  strip.setPointerCapture(event.pointerId);
  drag = {x:event.clientX, left:strip.scrollLeft};
});
strip.addEventListener('pointermove', event => {
  if (drag) strip.scrollLeft = drag.left + drag.x - event.clientX;
});
strip.addEventListener('lostpointercapture', () => { drag = null; });
