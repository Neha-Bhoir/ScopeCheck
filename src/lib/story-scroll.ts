export function stageAt(offset: number, stride: number, count = 4) {
  if (stride <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(offset / stride)));
}

// Null hands scrolling back to the browser before and after the walkthrough.
export function stepTarget(offset: number, delta: number, stride: number, count = 4) {
  if (stride <= 0 || !delta) return null;
  if (offset < -1) return offset + delta >= 0 ? 0 : null;
  if (offset > (count - 1) * stride + 1) return offset + delta <= (count - 1) * stride ? (count - 1) * stride : null;
  const next = stageAt(offset, stride, count) + Math.sign(delta);
  return next < 0 || next >= count ? null : next * stride;
}
