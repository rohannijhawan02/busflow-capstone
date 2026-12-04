export const HANDOFF = 'BusFlow / CPG 2026-50\ndeploy/raspberry_pi/README.md\nreport/main.tex';

export function httpUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value, location.href);
    const isHttp = url.protocol === 'https:' || url.protocol === 'http:';
    return isHttp && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function publishedDemoUrl(value) {
  return /^https?:\/\//i.test(value ?? '') ? httpUrl(value) : null;
}
