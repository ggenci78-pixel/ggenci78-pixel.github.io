export function wheelDistance(event, pageSize) {
  const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? pageSize : 1;
  return Math.max(-pageSize * .7, Math.min(pageSize * .7, delta * unit));
}
