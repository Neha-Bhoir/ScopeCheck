// Keep the panel moving under the finger even while its section is sticky.
export function panelShift(offset: number, stride: number, count: number) {
  if (stride <= 0 || offset <= 0 || offset >= stride * (count - 1)) return 0;
  const phase = (offset / stride) % 1;
  return phase === 0 ? 0 : -Math.sin(phase * Math.PI * 2) * Math.min(28, stride * .04);
}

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

export type Story = { top: number; stride: number; count: number };

// Resolve against the position at touchstart, never the intermediate drag position.
function bounds(stories: Story[], start: number, direction: number) {
  let limit = direction * Infinity;
  let active: number | undefined;
  for (const { top, stride, count } of stories) {
    if (stride <= 0) continue;
    const last = top + (count - 1) * stride;
    const tolerance = Math.min(48, stride * .07);
    if (start >= top - tolerance && start <= last + tolerance) {
      const index = stageAt(start - top, stride, count);
      const anchor = top + index * stride;
      if (index + direction >= 0 && index + direction < count) {
        active = anchor;
        limit = anchor + direction * stride;
        break;
      }
    } else if (direction > 0 && top > start) {
      limit = Math.min(limit, top);
    } else if (direction < 0 && last < start) {
      limit = Math.max(limit, last);
    }
  }
  return { limit, active };
}

export function dragPosition(stories: Story[], start: number, distance: number) {
  if (!distance) return start;
  const { limit } = bounds(stories, start, Math.sign(distance));
  return distance > 0 ? Math.min(start + distance, limit) : Math.max(start + distance, limit);
}

export function swipeEnd(stories: Story[], start: number, distance: number, momentum = 0) {
  if (!distance) return start;
  const sign = Math.sign(distance);
  const { active, limit } = bounds(stories, start, sign);
  if (active !== undefined) return Math.abs(distance) >= 24 ? limit : active;
  const drift = sign * Math.max(0, sign * momentum);
  const end = start + distance + drift;
  // Land cleanly when a gesture finishes just short of the next pinned panel.
  return (limit - end) * sign < 64 ? limit : end;
}
