// Keep both original figures readable when JavaScript is unavailable.
for (const pair of document.querySelectorAll('.compare-pair')) {
  const originals = [...pair.querySelectorAll('figure img')];
  if (originals.length !== 2) continue;
  const stage = document.createElement('div');
  stage.className = 'wipe';
  for (const original of originals) stage.append(original.cloneNode());
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.value = '50';
  slider.setAttribute('aria-label', '拖动比较左右两图');
  const divider = document.createElement('i');
  stage.append(divider, slider);
  const update = () => stage.style.setProperty('--split', slider.value + '%');
  slider.addEventListener('input', update);
  update();
  pair.prepend(stage);
  pair.classList.add('interactive');
}
