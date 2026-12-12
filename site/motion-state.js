export const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

export function pointerPose(dx, dy, speed) {
  if (speed > 1.8) return 'happy';
  if (Math.abs(dx) + Math.abs(dy) < 2) return 'gaze';
  if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'coming' : 'gaze';
  return dy < 0 ? 'thumbs' : 'paw';
}

export function scrollPose(delta, speed) {
  if (speed > 1.4) return 'happy';
  return delta > 0 ? 'coming' : 'paw';
}

export function followerPosition(x, y, width, height, size = 88) {
  const gap = 20;
  const nextX = x + gap + size > width ? x - size - gap : x + gap;
  const nextY = y + gap + size > height ? y - size - gap : y + gap;
  return {
    x: clamp(nextX, 8, Math.max(8, width - size - 8)),
    y: clamp(nextY, 8, Math.max(8, height - size - 8)),
  };
}
