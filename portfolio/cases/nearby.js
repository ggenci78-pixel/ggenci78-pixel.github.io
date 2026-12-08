// Let the visible gallery finish before requesting distant sections.
const pending = document.querySelectorAll('img[data-nearby]');
function loadPicture(img) {
  const next = new Image();
  next.src = img.dataset.nearby;
  next.decode().then(() => { img.src = next.src; })
    .catch(() => { img.src = img.dataset.original || next.src; });
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      observer.unobserve(entry.target);
      loadPicture(entry.target);
    }
  }, {rootMargin:'320px 40%'});
  pending.forEach(img => observer.observe(img));
} else pending.forEach(loadPicture);
