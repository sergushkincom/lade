// Files are already in this browser. The timing is only the on-screen feedback.

const MIN_MS = 1000;
const MAX_MS = 1800;

export function downloadDuration(bytes: number) {
  const size = Number.isFinite(bytes) && bytes > 0 ? bytes : 0;
  const extra = Math.min(MAX_MS - MIN_MS, size / 100_000);
  return Math.round(MIN_MS + extra);
}

export function downloadStatus(label: string, value: number) {
  const percent = clampPercent(value);
  if (percent >= 100) return `Downloaded ${label}`;
  const step = Math.floor(percent / 25) * 25;
  if (step <= 0) return `Downloading ${label}`;
  return `Downloading ${label}, ${step} percent`;
}

function clampPercent(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}
