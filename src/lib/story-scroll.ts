export function stageAt(offset: number, stride: number) {
  return Math.max(0, Math.min(3, Math.round(offset / stride)));
}

// Null hands scrolling back to the browser before and after the walkthrough.
export function stepTarget(offset: number, delta: number, stride: number) {
  if (stride <= 0 || !delta) return null;
  if (offset < -1) return offset + delta >= 0 ? 0 : null;
  if (offset > 3 * stride + 1) return offset + delta <= 3 * stride ? 3 * stride : null;
  const next = stageAt(offset, stride) + Math.sign(delta);
  return next < 0 || next > 3 ? null : next * stride;
}
