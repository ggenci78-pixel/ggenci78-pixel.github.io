import {mountRibbon} from './ribbon.js';
const dialog = document.querySelector('.stack-viewer');
const strip = dialog.querySelector('.viewer-strip');
const title = dialog.querySelector('.viewer-title');
let group = [];
function openImage(items, key) {
  group = items;
  strip.replaceChildren(...items.map(item => item.querySelector('img').cloneNode()));
  dialog.showModal();
  const index = items.findIndex(item => item.dataset.stackItem === key);
  strip.scrollLeft = index * strip.clientWidth;
  title.textContent = items[index].dataset.label;
  strip.focus();
}
strip.addEventListener('scroll', () => {
  const item = group[Math.round(strip.scrollLeft / strip.clientWidth)];
  if (item) title.textContent = item.dataset.label;
});
strip.addEventListener('wheel', event => {
  if (Math.abs(event.deltaY) <= Math.abs(event.deltaX) || event.ctrlKey) return;
  event.preventDefault();
  strip.scrollLeft += event.deltaY;
}, {passive:false});
dialog.querySelector('button').onclick = () => dialog.close();
dialog.addEventListener('close', () => strip.replaceChildren());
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
