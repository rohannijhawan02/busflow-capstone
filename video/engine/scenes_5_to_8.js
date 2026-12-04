(() => {
  'use strict';

  const scenes = window.BUSFLOW_SCENES = window.BUSFLOW_SCENES || {};
  const crops = '../ppt/assets/crops/';
  const clamp01 = value => Math.max(0, Math.min(1, value));
  const ease = value => 1 - (1 - clamp01(value)) ** 3;
  const html = String.raw;
  const styles = html`
    .bf-motion {
      --ink: #edf7ff; --muted: #adc2d9; --cyan: #72f1df;
      --line: #34516b;
      isolation: isolate; position: relative; width: 1152px; height: 1080px;
      overflow: hidden; color: var(--ink); text-align: left;
      font: 23px/1.35 var(--sans, 'Segoe UI', Arial, sans-serif);
      background:
        radial-gradient(ellipse at 79% 2%, #0c353c 0%, transparent 62%),
        linear-gradient(150deg, #081726, #071422);
    }
    .bf-motion *, .bf-motion *::before, .bf-motion *::after { box-sizing: border-box; }
    .bf-motion::before {
      content: ''; position: absolute; inset: 0; z-index: -1;
      background-image: linear-gradient(#7f9ec010 1px, transparent 1px),
        linear-gradient(90deg, #7f9ec010 1px, transparent 1px);
      background-size: 36px 36px;
      mask-image: linear-gradient(160deg, transparent, black 30%, black 70%, transparent);
    }
    .bf-motion h1, .bf-motion h2, .bf-motion h3, .bf-motion p { margin: 0; color: inherit; }
    .bf-motion h1 { font-size: 68px; line-height: 1.06; letter-spacing: -.045em; font-weight: 750; }
    .bf-motion h2 { font-size: 34px; line-height: 1.12; letter-spacing: -.025em; }
    .bf-motion h3 { font-size: 25px; line-height: 1.15; }
    .bf-motion code, .bf-motion .bf-mono {
      font: 650 17px/1.4 Consolas, 'Courier New', monospace; letter-spacing: .07em;
    }
    .bf-motion code { color: var(--cyan); letter-spacing: 0; font-size: .96em; }
    .bf-motion .bf-kicker { color: var(--cyan); text-transform: uppercase; margin-bottom: 14px; }
    .bf-motion .bf-head { position: absolute; inset: 52px 56px auto; }
    .bf-motion .bf-sub { margin-top: 14px; color: var(--muted); font-size: 24px; }
    .bf-motion .bf-panel {
      background: linear-gradient(150deg, #16283b, #0a1422 76%);
      border: 1px solid var(--line); border-radius: 20px; padding: 24px 26px;
    }
    .bf-motion .bf-footer {
      position: absolute; inset: auto 56px 39px; display: flex; align-items: center;
      gap: 20px; color: var(--muted); border-top: 1px solid var(--line); padding-top: 15px;
      text-transform: uppercase;
    }
    .bf-motion [hidden] { display: none !important; }
    .bf-motion .bf-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
    .bf-motion .bf-beat { position: absolute; inset: 245px 56px auto; }
    .bf-motion .bf-atom { color: var(--cyan); }
    .bf-motion .bf-stack { display: grid; gap: 18px; }
    .bf-motion .bf-badge {
      display: inline-flex; align-items: center; justify-content: center; gap: 10px;
      border: 1px solid #427780; border-radius: 100px; padding: 7px 14px;
      color: var(--cyan); background: #112e36; white-space: nowrap;
    }
    .bf-motion .bf-credit { margin-left: auto; text-transform: none; }
    .bf-motion .bf-metric {
      color: var(--cyan); font-size: 48px; font-weight: 750;
      letter-spacing: -.04em; font-variant-numeric: tabular-nums;
    }
    .bf-motion .bf-parity-row {
      display: grid; grid-template-columns: 112px 1fr; align-items: center; gap: 10px;
      margin-top: 12px;
    }
    .bf-motion .bf-event-ticks { display: flex; justify-content: space-between; gap: 9px; }
    .bf-motion .bf-event-ticks > span {
      width: 3px; height: 19px; border-radius: 2px;
      background: currentColor; box-shadow: 0 0 9px currentColor;
    }
    .bf-motion .bf-portals { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
    .bf-motion .bf-portals .bf-badge { padding: 17px; box-shadow: 0 0 24px #72f1df26; }
  `;

  function mount(container, label, content) {
    container.innerHTML = `<style>${styles}</style><section class="bf-motion" aria-label="${label}">${content}</section>`;
  }

  const header = (kicker, title, sub = '') => html`
    <header class="bf-head">
      <p class="bf-kicker bf-mono">${kicker}</p>
      <h1>${title}</h1>
      ${sub ? `<p class="bf-sub">${sub}</p>` : ''}
    </header>`;
  const footer = label => html`<footer class="bf-footer bf-mono">${label}</footer>`;

  function reveal(element, progress, distance = 22) {
    const amount = ease(progress);
    element.style.opacity = amount;
    element.style.transform = `translateY(${(1 - amount) * distance}px)`;
  }

  function showBeat(container, index, elapsed) {
    const sections = container.querySelectorAll('[data-bf-beat]');
    sections.forEach((section, i) => { section.hidden = i !== index; });
    sections[index].querySelectorAll('[data-bf-reveal]').forEach((item, i) => {
      reveal(item, (elapsed - i * 0.17 + 0.14) / 0.8);
    });
    return sections[index];
  }

  function connector(path, color, dashed = false) {
    return html`<g data-bf-flow fill="none">
      <path d="${path}" stroke="${color}" stroke-opacity=".62" stroke-width="3" ${dashed ? 'stroke-dasharray="7 6"' : ''} marker-end="url(#bf-workflow-arrow)"/>
      <circle r="13" fill="${color}" opacity=".15"/>
      <circle r="5" fill="${color}"/>
      <circle r="2" fill="#fff"/>
    </g>`;
  }

  const workflow = [
    { x: 56, y: 245, tag: '01 / Onboard inputs', title: 'Camera + GNSS', lines: [
      'Overhead doorway camera · 1920 × 1080',
      'GNSS receiver · <code>gpsd</code> UTC fix',
      'Position uses an independent HTTPS path',
    ] },
    { x: 624, y: 245, tag: '02 / Count on the bus', title: 'Raspberry Pi ARM64', lines: [
      'YOLOv8n ONNX → ByteTrack',
      'Finite A ↔ B gate → directional crossings',
      'MQTT <code>bus/door/counts</code> JSON · zero video',
    ] },
    { x: 624, y: 535, height: 226, tag: '03 / Central service design', title: 'NestJS · PostgreSQL', lines: [
      'Delhi OTD GTFS-RT + GNSS over HTTPS',
      'Proposed HTTP bridge for MQTT counts',
      'Route map-match → time KF + spatial pace KF',
      'Versioned snapshot · optional Redis',
    ] },
    { x: 56, y: 535, height: 226, tag: '04 / Publish updates', title: 'Role portals', lines: [
      'Socket.IO <code>bus:update</code>',
      'Passenger / Driver / Authority',
      'Position, ETA and occupancy keep separate times',
    ] },
  ];

  const operations = [
    ['Verify SHA-256 &amp; install', 'Check the manifest. Install from the offline ARM64 wheelhouse.'],
    ['Calibrate gate &amp; start', 'Set the finite gate and verify the initial onboard count.'],
    ['Live monitor / replay', 'Compare HUD crossings with JSON output and replay the reference clip.'],
    ['Safe stop &amp; troubleshoot', 'Stop capture and check camera, fix and uplink. Read the ETA state: live, degraded live, schedule or unavailable.'],
  ];

  scenes.scene_05 = {
    init(container, helpers) {
      mount(container, 'Workflow Diagram', html`
        ${header('System workflow', 'From doorway to dashboard', 'Onboard counting feeds a shared transit snapshot.')}
        <svg width="1152" height="1080" viewBox="0 0 1152 1080" style="position:absolute;inset:0;pointer-events:none" aria-hidden="true">
          <defs>
            <marker id="bf-workflow-arrow" viewBox="0 0 10 10" markerWidth="13" markerHeight="13"
              markerUnits="userSpaceOnUse" refX="10" refY="5" orient="auto">
              <path d="M 0 0 L 10 5 L 0 10 Z" fill="context-stroke"/>
            </marker>
          </defs>
          ${connector('M 528 345 C 568 345 584 369 624 369', '#72f1df')}
          ${connector('M 878 449 C 878 481 830 501 830 535', '#72f1df', true)}
          ${connector('M 624 637 C 585 637 567 666 528 666', '#63e5f6')}
          ${connector('M 290 449 C 290 492 670 480 670 535', '#63e5f6', true)}
        </svg>
        ${workflow.map(({ x, y, height = 204, tag, title, lines }) => html`
          <article data-bf-stage class="bf-panel" style="position:absolute;left:${x}px;top:${y}px;width:472px;height:${height}px">
            <p class="bf-kicker bf-mono" style="margin-bottom:9px">${tag}</p>
            <h2>${title}</h2>
            <div style="display:grid;gap:5px;margin-top:12px;color:var(--muted);font-size:19px">
              ${lines.map(line => `<div>${line}</div>`).join('')}
            </div>
          </article>`).join('')}
        <div style="position:absolute;inset:790px 56px auto">
          <p class="bf-kicker bf-mono">Operational execution</p>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">
            ${operations.map(([title], i) => html`
              <div data-bf-operation class="bf-panel" style="padding:13px 14px 17px;position:relative;overflow:hidden">
                <span class="bf-mono bf-atom">${i + 1}</span>
                <h3 style="font-size:20px;margin-top:3px">${title}</h3>
                <span data-bf-fill style="position:absolute;inset:auto 0 0;height:3px;background:var(--cyan);transform-origin:left"></span>
              </div>`).join('')}
          </div>
          <p data-bf-instruction style="margin-top:14px;font-size:20px;color:var(--muted)"></p>
        </div>
        ${footer('BusFlow / Deployment workflow')}`);
    },
    render(tLocal, duration, container, helpers) {
      const focus = Math.min(3, Math.floor(clamp01(tLocal / duration) * 4));
      container.querySelectorAll('[data-bf-stage]').forEach((card, i) => {
        reveal(card, (tLocal - i * 0.28 + 0.22) / 0.85);
        card.style.borderColor = i === focus ? 'var(--cyan)' : 'var(--line)';
        card.style.boxShadow = i === focus ? '0 0 28px #72f1df24' : 'none';
      });
      container.querySelectorAll('[data-bf-flow]').forEach((flow, i) => {
        const path = flow.firstElementChild;
        const phase = (tLocal * 0.45 + i * 0.22) % 1;
        const point = path.getPointAtLength(path.getTotalLength() * phase);
        flow.querySelectorAll('circle').forEach(pulse => {
          pulse.setAttribute('cx', point.x);
          pulse.setAttribute('cy', point.y);
        });
      });
      container.querySelectorAll('[data-bf-operation]').forEach((card, i) => {
        card.style.borderColor = i === focus ? 'var(--cyan)' : 'var(--line)';
        card.querySelector('[data-bf-fill]').style.transform =
          `scaleX(${clamp01(tLocal / duration * 4 - i)})`;
      });
      container.querySelector('[data-bf-instruction]').textContent = operations[focus][1];
    },
  };

  const footerWithPresenter = label => footer(
    `${label}<span data-bf-presenter class="bf-badge bf-credit"></span>`
  );

  function showPresenter(container, helpers, name) {
    const badge = container.querySelector('[data-bf-presenter]');
    if (badge.textContent === name) return;
    badge.textContent = name;

    // The split player initializes its speaker panel once per scene.
    const panel = container.parentElement?.querySelector('#speaker-panel');
    const person = helpers.team[name];
    if (!panel || !person) return;
    panel.querySelector('#speaker-name').textContent = name;
    panel.querySelector('#speaker-roll').textContent = `Roll ${person.roll}`;
    panel.querySelector('#speaker-role').textContent = person.shortRole;
  }

  const demo = [
    { start: 0, end: 30, presenter: 'Rohan Nijhawan', title: 'Raspberry Pi / Edge Doorway Counter',
      shots: ['fig_19a_rgb_tracking.png'], steps: [
        'Open the live camera HUD or replay with review_bus.ps1.',
        'Show a confirmed crossing (or live IN / OUT on camera) and its counter increment.',
        'Show the JSON stdout or MQTT delta. Confirm zero video uplink.',
      ] },
    { start: 30, end: 55, presenter: 'Piyush Raj', title: 'Passenger Portal',
      shots: ['fig_20a_passenger_search.png', 'fig_20b_passenger_tracking.png'], steps: [
        'Search for a stop and select the bus from the results.',
        'Show the moving marker, Next Stop, ETA (or N/A) and Occupancy.',
        'Verify the portal displays the active bus telemetry clearly.',
      ] },
    { start: 55, end: 80, presenter: 'Piyush Raj', title: 'Driver Portal',
      shots: ['fig_20c_driver_dashboard.png'], steps: [
        'Reconcile the onboard count with the manual + / − controls.',
        'Bring the count to zero and show that Remove is disabled.',
        'Trigger the sandbox emergency alert (or walkthrough) on a demo bus.',
      ] },
    { start: 80, end: 105, presenter: 'Piyush Raj', title: 'Authority Portal',
      shots: ['fig_20d_authority_fleet_map.png'], steps: [
        'Open the fleet map and filter to the demo route.',
        'Select a bus marker to show the OTD updated source/age line.',
        'Toggle Show last-known positions (stale) and review alerts.',
      ] },
  ];
  const shots = demo.flatMap(beat => beat.shots);
  const timecode = seconds =>
    `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;

  scenes.scene_06 = {
    init(container, helpers) {
      mount(container, 'Live Demo Capture Placeholder', html`
        <header style="position:absolute;inset:42px 56px auto">
          <div style="display:flex;align-items:center;gap:14px;border-bottom:1px solid var(--line);padding-bottom:12px">
            <span data-bf-rec style="width:13px;height:13px;border-radius:50%;background:#ff6f82;box-shadow:0 0 16px #ff6f82"></span>
            <div>
              <p class="bf-mono" style="font-size:20px">LIVE DEMO SLOT — DROP RECORDING HERE (1152×1080)</p>
              <p class="bf-mono" style="color:var(--muted);margin-top:5px">FRAMES 7008–9528 · 2,520f @ 24fps</p>
            </div>
            <span data-bf-presenter class="bf-badge bf-mono" style="margin-left:auto"></span>
          </div>
          <div style="display:flex;gap:10px;margin-top:10px">
            ${demo.map(({ start, end }, i) => html`
              <span data-bf-pill class="bf-mono" style="border:1px solid var(--line);border-radius:100px;padding:7px 16px;position:relative;overflow:hidden">
                <span data-bf-fill style="position:absolute;inset:0;background:#72f1df28;transform-origin:left"></span>
                <span style="position:relative">BEAT ${i + 1} / ${timecode(start)}–${timecode(end)}</span>
              </span>`).join('')}
          </div>
        </header>
        <div style="position:absolute;left:56px;top:170px;width:1040px;height:585px;border:2px dashed var(--cyan);border-radius:24px;overflow:hidden;box-shadow:0 0 32px #72f1df26;background:#0a1729;isolation:isolate">
          ${shots.map((shot, i) => html`
            <img data-bf-shot="${i}" src="${crops + shot}" alt=""
              style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;filter:saturate(.68)">`).join('')}
          <div style="position:absolute;inset:0;background:radial-gradient(ellipse,#081322ed 0%,#08132236 64%,#08132288 100%);display:grid;place-items:center;text-align:center">
            <div style="max-width:850px;padding:28px 38px;border:1px solid #72f1df70;border-radius:20px;background:#0b1725ec;box-shadow:0 16px 70px #0008">
              <p data-bf-replace class="bf-kicker bf-mono" style="font-size:20px"></p>
              <h2 data-bf-demo-title style="font-size:49px"></h2>
            </div>
          </div>
          <p class="bf-mono" style="position:absolute;left:21px;bottom:17px;color:var(--muted);background:#081322;padding:6px 12px;border-radius:6px">ARCHIVED PREVIEW / 16:9 CAPTURE AREA</p>
        </div>
        <div style="position:absolute;inset:785px 56px auto">
          <p class="bf-kicker bf-mono">Record these actions</p>
          <ol style="list-style:none;padding:0;margin:0;display:grid;gap:10px">
            ${[0, 1, 2].map(i => html`
              <li data-bf-demo-step style="display:flex;align-items:baseline;gap:14px">
                <span data-bf-check class="bf-mono" style="color:var(--cyan);border:1px solid var(--line);border-radius:5px;min-width:32px;text-align:center">0${i + 1}</span>
                <span data-bf-step-text></span>
              </li>`).join('')}
          </ol>
        </div>
        ${footer('Capture checklist / BusFlow Capstone')}`);
    },
    render(tLocal, duration, container, helpers) {
      const index = tLocal < 30 ? 0 : tLocal < 55 ? 1 : tLocal < 80 ? 2 : 3;
      const beat = demo[index];
      showPresenter(container, helpers, beat.presenter);
      const elapsed = tLocal - beat.start;
      const progress = clamp01(elapsed / (beat.end - beat.start));
      container.querySelector('[data-bf-rec]').style.opacity = 0.65 + 0.35 * Math.cos(tLocal * 5);
      container.querySelector('[data-bf-replace]').textContent = `REPLACE WITH LIVE CAPTURE: BEAT ${index + 1}/4`;
      container.querySelector('[data-bf-demo-title]').textContent = beat.title;
      container.querySelectorAll('[data-bf-pill]').forEach((pill, i) => {
        pill.style.color = i === index ? 'var(--cyan)' : 'var(--muted)';
        pill.style.borderColor = i === index ? 'var(--cyan)' : 'var(--line)';
        pill.querySelector('[data-bf-fill]').style.transform = `scaleX(${i < index ? 1 : i === index ? progress : 0})`;
      });
      const blend = ease((progress - 0.43) * 7);
      container.querySelectorAll('[data-bf-shot]').forEach((shot, i) => {
        const shotIndex = beat.shots.indexOf(shots[i]);
        const amount = beat.shots.length === 1 ? 1 : shotIndex === 0 ? 1 - blend : blend;
        shot.style.opacity = shotIndex < 0 ? 0 : amount * 0.31;
      });
      container.querySelectorAll('[data-bf-demo-step]').forEach((step, i) => {
        const offset = elapsed - i * 0.24;
        step.querySelector('[data-bf-step-text]').textContent = beat.steps[i];
        step.querySelector('[data-bf-check]').style.background = progress >= i / 3 ? '#72f1df28' : 'transparent';
        reveal(step, (offset + 0.16) / 0.72);
      });
    },
  };

  function chart(title, context, rows, max, ticks) {
    const labelWidth = 255;
    const plotWidth = 607;
    return html`<article class="bf-panel" style="padding:22px 23px 16px">
      <h3>${title}</h3>
      <p style="font-size:20px;color:var(--muted);margin-top:5px">${context}</p>
      <svg width="992" height="${rows.length * 34 + 24}" viewBox="0 0 992 ${rows.length * 34 + 24}" role="img" aria-label="${title}, ${context}">
        ${ticks.map(tick => {
          const x = labelWidth + tick / max * plotWidth;
          return html`<line x1="${x}" x2="${x}" y1="23" y2="${rows.length * 34 + 21}" stroke="#34516b"/>
            <text x="${x}" y="17" fill="#adc2d9" text-anchor="middle" font-size="15">${tick}</text>`;
        }).join('')}
        ${rows.map(([name, display, color = '#72f1df'], i) => {
          const y = 29 + i * 34;
          const width = plotWidth * Number(display) / max;
          return html`<text x="0" y="${y + 16}" fill="#edf7ff" font-size="17">${name}</text>
            <rect data-bf-bar="${width}" x="${labelWidth}" y="${y}" width="0" height="19" rx="5" fill="${color}"/>
            <text x="${labelWidth + width + 13}" y="${y + 16}" fill="${color}" font-family="Consolas, monospace" font-size="18">${display}</text>`;
        }).join('')}
      </svg>
    </article>`;
  }

  function textCard(title, body) {
    return html`<article data-bf-reveal class="bf-panel">
      <h2>${title}</h2>
      <p style="margin-top:12px;color:var(--muted)">${body}</p>
    </article>`;
  }

  const resultsBeats = [
    { start: 0, presenter: 'Yash Agarwal', cue: 'Automated tests and crossing parity' },
    { start: 13, presenter: 'Yash Agarwal', cue: 'Detector benchmarks' },
    { start: 28, presenter: 'Yash Agarwal', cue: 'ETA evidence and count telemetry' },
    { start: 39, presenter: 'Rohan Nijhawan', cue: 'Host FPS and release verification' },
    { start: 50, presenter: 'Piyush Raj', cue: 'Frontend production build' },
  ];

  function parityCard(title, tally) {
    return html`<article data-bf-reveal class="bf-panel">
      <h2>${title}</h2>
      <p class="bf-metric">${tally}</p>
      ${['PyTorch', 'ONNX'].map(backend => html`
        <div class="bf-parity-row">
          <span class="bf-mono">${backend}</span>
          <span class="bf-event-ticks bf-atom" aria-label="Six matched crossing events">
            ${'<span></span>'.repeat(6)}
          </span>
        </div>`).join('')}
    </article>`;
  }

  scenes.scene_07 = {
    beats: resultsBeats,
    init(container, helpers) {
      mount(container, 'Results & Outcomes', html`
        ${header('Prototype evaluation', 'Results &amp; outcomes')}
        <div class="bf-beat bf-stack" data-bf-beat style="top:205px">
          <article data-bf-reveal class="bf-panel">
            <p class="bf-kicker bf-mono">Automated test suite</p>
            <p class="bf-metric">83 / 83</p>
            <p class="bf-sub" style="margin-top:0">Tests passed in <code>4.67 s</code></p>
          </article>
          <h2 data-bf-reveal>PyTorch → ONNX crossing parity</h2>
          <div class="bf-grid">
            ${parityCard('Forward', '6 IN / 0 OUT')}
            ${parityCard('Cached Reversed', '6 OUT')}
          </div>
          <p data-bf-reveal class="bf-sub" style="margin-top:0">Same reference trajectories. Each tick represents one confirmed crossing.</p>
        </div>
        <div class="bf-beat bf-stack" data-bf-beat hidden style="top:205px">
          ${chart('Detector mAP50', 'Public 640 px · Test split', [
            ['Original', '0.677'], ['v2', '0.732'], ['v4', '0.755'], ['v6 · selected', '0.7665', '#63e5f6'],
          ], 1, [0, 0.25, 0.5, 0.75, 1])}
          <div class="bf-panel" style="padding:14px 24px;display:flex;align-items:center;gap:38px">
            <strong>Selected v6</strong><span>Precision <code>0.7878</code></span><span>Recall <code>0.7064</code></span>
          </div>
          ${chart('Detector mAP50', 'SCUT-HEAD Part B 416 px', [
            ['v6', '0.5729'], ['v7', '0.7874', '#63e5f6'],
          ], 1, [0, 0.25, 0.5, 0.75, 1])}
          <p style="color:var(--muted)">Reference crossing performance guided the selection of v6 for release.</p>
        </div>
        <div class="bf-beat bf-stack" data-bf-beat hidden style="top:205px">
          <div data-bf-reveal>
            <h2>ETA evidence</h2>
            <p class="bf-sub">Structural comparison across separate targets/horizons</p>
          </div>
          <div class="bf-grid">
            ${textCard('Chennai', 'Spatial Kalman field evaluation')}
            ${textCard('Delhi Route 1', 'Masked CNN <code>30.40 s</code> vs LSTM <code>38.59 s</code>')}
          </div>
          <h2 data-bf-reveal style="margin-top:14px">Privacy-first count telemetry</h2>
          <div class="bf-grid">
            ${textCard('Compact MQTT counts', 'Doorway frames stay onboard. Compact JSON sends numeric counts and deltas on the uplink.')}
            ${textCard('Continuous video uplink', 'Streaming sends doorway frames over the network and requires sustained bandwidth.')}
          </div>
        </div>
        <div class="bf-beat bf-stack" data-bf-beat hidden style="top:205px">
          ${chart('Host throughput · FPS', 'Windows i7-12700H · ONNX Runtime vs PyTorch', [
            ['ONNX processing', '10.71'], ['ONNX end-to-end', '9.22', '#63e5f6'],
            ['PyTorch + density', '2.39', '#9db3ce'],
          ], 12, [0, 3, 6, 9, 12])}
          <article data-bf-reveal class="bf-panel">
            <h2>Offline ARM64 release</h2>
            <p class="bf-metric" style="margin-top:12px">36 / 36</p>
            <p>SHA-256 manifest hashes matched</p>
            <p class="bf-sub">ONNX model <code>12,141,553</code> bytes · Offline ARM64 wheelhouse ZIP</p>
          </article>
        </div>
        <div class="bf-beat bf-stack" data-bf-beat hidden style="top:205px">
          <article data-bf-reveal class="bf-panel">
            <p class="bf-kicker bf-mono">Frontend production build</p>
            <h2>Vite 6.3.5 built in <span class="bf-atom">8.31 s</span></h2>
            <p class="bf-sub"><code>272.62 kB</code> gzip JS · <code>133.91 kB</code> CSS</p>
          </article>
          <div class="bf-portals" aria-label="BusFlow portals">
            ${[['Passenger', 'people'], ['Driver', 'bus'], ['Authority', 'map']].map(([name, icon]) => html`
              <span data-bf-reveal class="bf-badge">${helpers.icon(icon, 26)}${name}</span>`).join('')}
          </div>
          <article data-bf-reveal class="bf-panel">
            <h2>Operational implications</h2>
            <p class="bf-sub">Counts can leave the bus as compact MQTT messages. A verified offline ARM64 bundle supports deployment, and the three portals align around the specified snapshot contract.</p>
          </article>
        </div>
        ${footerWithPresenter('Evidence / Capstone report §§ 5.1–5.7 and 6.2')}`);
    },
    render(tLocal, duration, container, helpers) {
      const index = helpers.beatAt(resultsBeats, tLocal);
      const { start, presenter } = resultsBeats[index];
      const elapsed = tLocal - start;
      const section = showBeat(container, index, elapsed);
      showPresenter(container, helpers, presenter);
      section.querySelectorAll('[data-bf-bar]').forEach((bar, i) => {
        const amount = ease((elapsed - i * 0.11 + 0.25) / 1.25);
        bar.setAttribute('width', Number(bar.dataset.bfBar) * amount);
      });
    },
  };

  const takeaways = [
    ['Doorway Count', 'Head tracking and a finite gate turn completed crossings into directional count events.'],
    ['Traceable ETA', 'Stop predictions include a source, observation time and fallback.'],
    ['Shared Fleet View', 'Passenger, Driver and Authority portals align around the specified snapshot of count, timed position and stop ETA.'],
  ];

  const future = [
    ['Multi-door fusion', 'Synchronize crossings across doors.'],
    ['TensorRT / NPU acceleration', 'Benchmark on-device inference.'],
    ['ConvLSTM / GNN ETA', 'Compare against matched arrival targets.'],
    ['Dynamic headway dispatch', 'Evaluate spacing-aware interventions.'],
    ['Corridor emissions study', 'Measure changes in service and emissions.'],
  ];

  const conclusionBeats = [
    { start: 0, presenter: 'Rohan Nijhawan', cue: 'Takeaways and onboard research' },
    { start: 18, presenter: 'Piyush Raj', cue: 'Research and acknowledgements' },
  ];

  scenes.scene_08 = {
    beats: conclusionBeats,
    init(container, helpers) {
      mount(container, 'Conclusion & Acknowledgements', html`
        <div data-bf-beat>
          ${header('Conclusion', 'What BusFlow delivers')}
          <div class="bf-beat bf-stack" style="top:205px">
            <h2 data-bf-reveal>Key takeaways</h2>
            <div class="bf-stack" style="gap:12px">
              ${takeaways.map(([title, body]) => html`
                <article data-bf-reveal class="bf-panel" style="padding:15px 23px">
                  <h3>${title}</h3>
                  <p style="margin-top:5px;color:var(--muted)">${body}</p>
                </article>`).join('')}
            </div>
            <div data-bf-reveal style="display:flex;align-items:center;gap:18px;margin-top:12px">
              <h2>Future onboard hardware</h2>
              <span class="bf-badge bf-mono">FUTURE WORK</span>
            </div>
            <div class="bf-grid">
              ${future.slice(0, 2).map(([title, body]) => textCard(title, body)).join('')}
            </div>
          </div>
        </div>
        <div data-bf-beat hidden>
          <div data-bf-research style="position:absolute;inset:0">
            ${header('Future scope', 'The next route')}
            <svg width="1040" height="550" viewBox="0 0 1040 550" style="position:absolute;left:56px;top:245px" aria-hidden="true">
              <path d="M 72 80 V 452 Q 72 524 150 524 H 968" fill="none" stroke="#34516b" stroke-width="5"/>
              <path data-bf-horizon d="M 72 80 V 452 Q 72 524 150 524 H 968" fill="none" stroke="#72f1df" stroke-width="5"/>
            </svg>
            <div style="position:absolute;inset:245px 56px auto 107px;display:grid">
              ${future.slice(2).map(([title, body], i) => html`
                <div data-bf-future style="display:flex;gap:28px;align-items:center;height:160px">
                  <span style="width:42px;height:42px;display:grid;place-items:center;border-radius:50%;background:#102e36;border:2px solid var(--cyan);box-shadow:0 0 18px #72f1df50" class="bf-atom">
                    ${helpers.icon(['clock', 'route', 'bus'][i], 24)}
                  </span>
                  <article class="bf-panel" style="flex:1;padding:20px 24px">
                    <h2>${title}</h2><p style="color:var(--muted);margin-top:8px">${body}</p>
                  </article>
                </div>`).join('')}
            </div>
          </div>
          <div data-bf-closing hidden style="position:absolute;inset:0">
            <div style="position:absolute;inset:62px 56px auto">
              <div>
                <p class="bf-kicker bf-mono">CPG 2026-50 / December 2026</p>
                <h1 style="font-size:126px">Bus<span style="color:var(--cyan)">Flow</span></h1>
                <p class="bf-sub" style="max-width:755px;font-size:27px">Smart Bus Monitoring and Camera-Based Occupancy Intelligence System</p>
              </div>
              <div class="bf-panel" style="margin-top:46px;padding:32px">
                <p class="bf-kicker bf-mono">Acknowledgements</p>
                <div class="bf-grid" style="margin-top:20px">
                  <div>
                    <p class="bf-mono" style="color:var(--muted);margin-bottom:6px">MENTOR</p>
                    <h3>Dr. Sumit Kumar Aggarwal</h3>
                  </div>
                  <div>
                    <p class="bf-mono" style="color:var(--muted);margin-bottom:6px">CO-MENTOR</p>
                    <h3>Dr. Jyoti Maggu</h3>
                  </div>
                </div>
                <div style="margin-top:28px;padding-top:23px;border-top:1px solid var(--line)">
                  <p class="bf-mono" style="color:var(--muted);margin-bottom:6px">HEAD OF DEPARTMENT · CSED</p>
                  <h3>Dr. Neeraj Kumar</h3>
                </div>
              </div>
              <div style="margin-top:47px">
                <h2>Thapar Institute of Engineering &amp; Technology</h2>
                <p class="bf-sub">Computer Science and Engineering Department · Patiala</p>
              </div>
            </div>
          </div>
        </div>
        ${footerWithPresenter('BusFlow / CPG 2026-50')}`);
    },
    render(tLocal, duration, container, helpers) {
      const index = helpers.beatAt(conclusionBeats, tLocal);
      const { start, presenter } = conclusionBeats[index];
      const elapsed = tLocal - start;
      const section = showBeat(container, index, elapsed);
      showPresenter(container, helpers, presenter);
      if (index === 0) return;

      const research = section.querySelector('[data-bf-research]');
      const closing = section.querySelector('[data-bf-closing]');
      const fade = ease((tLocal - 29) / 1.4);
      research.hidden = fade === 1;
      research.style.opacity = 1 - fade;
      closing.hidden = tLocal < 29;
      reveal(closing, (tLocal - 29) / 1.4, 14);

      const path = research.querySelector('[data-bf-horizon]');
      const length = path.getTotalLength();
      path.style.strokeDasharray = length;
      path.style.strokeDashoffset = length * (1 - clamp01(elapsed / 7));
      research.querySelectorAll('[data-bf-future]').forEach((node, i) => {
        reveal(node, (elapsed - i * 0.9 + 0.18) / 0.85, 16);
      });
    },
  };
})();
