(() => {
  'use strict';

  window.BUSFLOW_SCENES = window.BUSFLOW_SCENES || {};

  const people = {
    'Yash Agarwal': { roll: '102306045', role: 'Edge computer vision and density research', shortRole: 'Edge vision & density research' },
    'Manthan Jain': { roll: '102353005', role: 'Backend/ETA architecture and Delhi OTD integration', shortRole: 'Backend, ETA & Delhi OTD' },
    'Rohan Nijhawan': { roll: '102303203', role: 'Raspberry Pi ARM64 packaging and GNSS/MQTT', shortRole: 'Raspberry Pi, GNSS & MQTT' },
    'Piyush Raj': { roll: '102303618', role: 'BusFlow frontend, testing and documentation', shortRole: 'Frontend, testing & documentation' },
  };
  window.BUSFLOW_TEAM = people;

  const presenter = speaker => ({ speaker, roll: people[speaker].roll, role: people[speaker].role });
  const scene = (duration, title, speaker, beats) => ({
    duration, title, ...presenter(speaker),
    beats: beats.map(([start, cue, beatSpeaker = speaker]) => ({ start, cue, ...presenter(beatSpeaker) })),
  });
  const meta = window.BUSFLOW_META = {
    scene_01: scene(12, 'Project & Team Details', 'Manthan Jain', [[0, 'Credits']]),
    scene_02: scene(75, 'Problem Definition', 'Manthan Jain', [
      [0, 'At the stop'], [25, 'Headway bunching'], [50, 'Three decisions'],
    ]),
    scene_03: scene(60, 'Challenges', 'Yash Agarwal', [
      [0, 'Doorway conditions'], [15, 'Frame 250 and split audit'],
      [30, 'GNSS, 4G and ARM64'], [45, 'Units and Delhi OTD'],
    ]),
    scene_04: scene(105, 'Proposed Solution', 'Yash Agarwal', [
      [0, 'Layer 1 · Doorway counter'],
      [25, 'Layer 2 · Hardware and inputs', 'Rohan Nijhawan'],
      [50, 'Layer 3 · Match and filter', 'Manthan Jain'],
      [69, 'Layer 3 · Dwell and ETA', 'Manthan Jain'],
      [87, 'Layer 4 · Role portals', 'Piyush Raj'],
    ]),
    scene_05: scene(40, 'Workflow Diagram', 'Rohan Nijhawan', [
      [0, 'Verify and install'], [10, 'Launch and check'], [20, 'Publish and join'], [30, 'Stop and replay'],
    ]),
    scene_06: scene(105, 'Live Demo', 'Rohan Nijhawan', [
      [0, 'Pi and doorway counter'],
      [30, 'Passenger stop search and tracking', 'Piyush Raj'],
      [55, 'Driver count correction and emergency', 'Piyush Raj'],
      [80, 'Authority fleet map and freshness', 'Piyush Raj'],
    ]),
    scene_07: scene(60, 'Results & Outcomes', 'Yash Agarwal', [
      [0, 'Automated tests and crossing parity'], [13, 'Detector benchmarks'],
      [28, 'ETA evidence and count telemetry'],
      [39, 'Host FPS and release verification', 'Rohan Nijhawan'],
      [50, 'Frontend production build', 'Piyush Raj'],
    ]),
    scene_08: scene(40, 'Conclusion', 'Rohan Nijhawan', [
      [0, 'Takeaways and onboard research'], [18, 'Research and acknowledgements', 'Piyush Raj'],
    ]),
  };

  const clamp01 = value => Math.min(1, Math.max(0, value));
  const easeOutCubic = x => 1 - (1 - clamp01(x)) ** 3;
  const easeInOutQuart = x => {
    const t = clamp01(x);
    return t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2;
  };
  const progressBetween = (time, start, end) => end > start ? clamp01((time - start) / (end - start)) : Number(time >= end);
  const stagger = (time, index, spacing = .12, duration = .55, start = 0) => {
    const offset = start + index * spacing;
    return progressBetween(time, offset, offset + duration);
  };
  const lerp = (a, b, progress) => a + (b - a) * progress;
  const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
  const asset = path => /^(?:[./]|[a-z]+:)/i.test(path) ? path : `../${path}`;
  const crop = name => asset(`ppt/assets/crops/${name}`);
  const figure = name => asset(`report/figures/${name}`);
  const pathLengths = new WeakMap();

  function drawPath(path, progress) {
    if (!pathLengths.has(path)) pathLengths.set(path, path.getTotalLength());
    const length = pathLengths.get(path);
    path.style.strokeDasharray = `${length} ${length}`;
    path.style.strokeDashoffset = (1 - clamp01(progress)) * length;
  }

  function telemetryDot(path, dot, fraction) {
    if (!pathLengths.has(path)) pathLengths.set(path, path.getTotalLength());
    const point = path.getPointAtLength(clamp01(fraction) * pathLengths.get(path));
    dot.setAttribute('cx', point.x);
    dot.setAttribute('cy', point.y);
    return point;
  }

  function counter(element, from, to, fraction, format = String) {
    const result = Math.round(lerp(from, to, clamp01(fraction)));
    element.textContent = format(result);
    return result;
  }

  const icons = {
    bus: '<rect x="4" y="3.5" width="16" height="15" rx="3"/><path d="M4 12.5h16M7 19v2m10-2v2M12 4v8.5M2 8v4m20-4v4"/><path d="M8 15.5h.1m7.9 0h.1"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    people: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2m2-14a3 3 0 0 1 0 6m1 2a4 4 0 0 1 3 4v2"/>',
    camera: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3"/>',
    pin: '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
    route: '<circle cx="6" cy="5" r="2"/><circle cx="18" cy="19" r="2"/><path d="M8 5h7a4 4 0 0 1 0 8H9a3 3 0 0 0 0 6h7"/>',
    signal: '<path d="M3 9a14 14 0 0 1 18 0m-15 3a9 9 0 0 1 12 0m-9 3a4 4 0 0 1 6 0m-3 4h.01"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 7.5h.01M7 16.5h.01m4-9h6m-6 9h6"/>',
    shield: '<path d="M12 3 4 6v5c0 5 3 8 8 10 5-2 8-5 8-10V6Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
    check: '<path d="m5 12 4 4 10-10"/>',
    pulse: '<path d="M2 12h5l3-7 4 14 3-7h5"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
    bag: '<rect x="5" y="7" width="14" height="14" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M5 12h14"/>',
    satellite: '<path d="m10 14 4-4m-7 5 2 2 8-8-2-2-8 8Zm10-9 2-2 2 2-2 2M4 18l2 2m-3-7a8 8 0 0 1 8 8"/>',
    map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m4 17 4-4 3 3 5-6 5 6"/>',
  };

  function icon(name, size = 24) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] || icons.route}</svg>`;
  }

  function glassCard(content, className = '') {
    return `<div class="glass-card ${className}">${content}</div>`;
  }

  function reveal(element, progress, distance = 16) {
    const amount = easeOutCubic(progress);
    element.style.opacity = amount;
    element.style.transform = `translateY(${(1 - amount) * distance}px)`;
  }

  function beatAt(beats, time) {
    return beats.findLastIndex(beat => time >= beat.start);
  }

  const helpers = {
    clamp01, easeOutCubic, easeInOutQuart, progressBetween, stagger, lerp,
    drawPath, animatePath: drawPath, telemetryDot, counter, animateCounter: counter,
    glassCard, icon, svgIcon: icon, asset, assetUrl: asset, crop, figure, reveal, beatAt, escapeHtml,
    team: people, meta,
  };
  window.BUSFLOW_HELPERS = helpers;
})();
