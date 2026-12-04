(() => {
  'use strict';

  const scenes = window.BUSFLOW_SCENES = window.BUSFLOW_SCENES || {};
  const get = (container, selector) => container.querySelector(selector);
  const all = (container, selector) => [...container.querySelectorAll(selector)];
  const states = new WeakMap();

  function sceneShell(h, label, title, subtitle, body) {
    return `<article class="bf-scene">
      <header class="bf-header"><div class="bf-kicker">${label}</div><h1>${title}</h1><p>${subtitle}</p></header>
      <div class="bf-body">${body}</div>
      <footer class="bf-foot">${h.icon('route', 27)}<span data-foot></span><span class="bf-label">BusFlow</span></footer>
    </article>`;
  }

  function smallCard(h, icon, title, text, extra = '') {
    return h.glassCard(`${h.icon(icon, 27)}<h3>${title}</h3><p>${text}</p>`, `bf-card ${extra}`);
  }

  function applyBeat(container, helpers, id, time, copy) {
    const state = states.get(container);
    const beats = helpers.meta[id].beats;
    const index = Math.max(helpers.beatAt(beats, time), 0);
    const local = time - beats[index].start;
    const pane = state.panes[index];
    if (state.index !== index) {
      state.panes.forEach((element, i) => { element.hidden = i !== index; });
      state.foot.textContent = copy[index];
      state.index = index;
    }
    const progress = helpers.easeOutCubic(local / .44);
    pane.style.opacity = .72 + .28 * progress;
    pane.style.transform = progress < 1 ? `translateY(${8 * (1 - progress)}px)` : '';
    return { index, local, pane };
  }

  function cacheBeats(container) {
    states.set(container, { panes: all(container, '.bf-beat'), foot: get(container, '[data-foot]'), index: -1 });
  }

  scenes.scene_01 = {
    init(container, h) {
      const members = Object.entries(h.team).map(([name, info]) => h.glassCard(
        `<strong>${name}</strong><span class="mono">${info.roll}</span><p>${info.shortRole}</p>`, 'team-card'
      )).join('');
      container.innerHTML = `<article class="bf-scene opening">
        <header class="opening-top">
          <div class="opening-institute"><div class="opening-logo"><img src="${h.asset('report/tiet_logo.png')}" alt="TIET logo"></div><div>Computer Science and Engineering Department<br>Thapar Institute of Engineering and Technology, Patiala</div></div>
          <span class="opening-date">December 2026</span>
        </header>
        <div class="opening-hero">
          <h1>Bus<span>Flow</span></h1>
          <p>Smart Bus Monitoring and Camera-Based Occupancy Intelligence System</p>
          <svg class="opening-route" viewBox="0 0 285 230" aria-hidden="true">
            <path d="M20 189h73c20 0 28-14 28-33v-12c0-18 8-31 28-31h79c17 0 30-14 30-31V22" fill="none" stroke="#244b60" stroke-width="2"/>
            <path data-trace d="M20 189h73c20 0 28-14 28-33v-12c0-18 8-31 28-31h79c17 0 30-14 30-31V22" fill="none" stroke="#2ecbdc" stroke-width="4"/>
            <path d="M52 40h55c18 0 24 8 24 20v19c0 12 9 23 25 23h60" fill="none" stroke="#236a69" stroke-width="2" stroke-dasharray="5 9"/>
            <circle cx="20" cy="189" r="7" fill="#081622" stroke="#6be3f0" stroke-width="3"/><circle cx="258" cy="22" r="9" fill="#10202d" stroke="#f5b54b" stroke-width="3"/>
            <circle class="telemetry-dot" r="5"/>
          </svg>
        </div>
        <div class="team-heading"><span class="bf-kicker">Group CPG 2026-50</span><span>BE Fourth Year · COE/ECE</span></div>
        <div class="team-grid">${members}</div>
        ${h.glassCard(`<div class="mentor-photo">${h.icon('image', 25)}<span>Mentor photo<br>frame</span></div>
         <div><span class="bf-label">Mentor</span><strong>Dr. Sumit Kumar Aggarwal</strong><p>Assistant Professor, CSED</p></div>
         <div><span class="bf-label">Co-mentor</span><strong>Dr. Jyoti Maggu</strong><p>Assistant Professor, CSED</p></div>`, 'mentor-card')}
        <footer class="bf-foot">${h.icon('route', 27)}<span>Capstone Project · End-Semester Evaluation</span><span class="bf-label">BusFlow</span></footer>
      </article>`;
    },
    render(time, duration, container, h) {
      const scene = get(container, '.opening');
      const path = get(container, '[data-trace]');
      scene.style.setProperty('--sweep-position', `${-380 + 1770 * time / duration}px`);
      scene.style.setProperty('--grid-shift', `${time * 2.4}px`);
      h.drawPath(path, .22 + .78 * h.easeInOutQuart(time / 5));
      h.telemetryDot(path, get(container, '.telemetry-dot'), .04 + .95 * h.easeInOutQuart(time / duration));
    },
  };

  const buildMap = () => `<svg viewBox="0 0 1048 485" aria-label="Illustrative route with two buses approaching each other while a downstream stop waits">
    <defs>
      <pattern id="city-grid" width="128" height="117" patternUnits="userSpaceOnUse" patternTransform="rotate(-13)">
        <path d="M0 0h128v117H0z" fill="#101e2c" stroke="#20364a" stroke-width="12"/>
        <path d="M18 17h37v34H18zm49 0h48v49H67zM16 67h47v37H16zm61 9h36v25H77z" fill="#162939" stroke="#293d4b" stroke-width="1"/>
      </pattern>
    </defs>
    <rect width="1048" height="485" fill="url(#city-grid)"/>
    <path d="M-44 305C177 273 258 418 494 397S838 227 1090 298" fill="none" stroke="#0c3447" stroke-width="57"/>
    <path d="M-44 305C177 273 258 418 494 397S838 227 1090 298" fill="none" stroke="#145268" stroke-width="2" stroke-dasharray="8 9"/>
    <path d="M37 215H206l56-66h153l67 86h186l61-79h236" fill="none" stroke="#061621" stroke-width="19" stroke-linejoin="round"/>
    <path data-route d="M37 215H206l56-66h153l67 86h186l61-79h236" fill="none" stroke="#41cbd7" stroke-width="6" stroke-linejoin="round"/>
    <g fill="#0e2332" stroke="#87eef1" stroke-width="4"><circle cx="102" cy="215" r="9"/><circle cx="333" cy="149" r="9"/><circle cx="566" cy="235" r="9"/></g>
    <circle data-wait-pulse cx="900" cy="156" r="25" fill="none" stroke="#ffc365" stroke-width="2"/>
    <circle cx="900" cy="156" r="9" fill="#ffc365"/>
    <g fill="#e0f2f6" font-size="23" font-weight="600">
      <text x="63" y="288">Depot</text><text x="291" y="89">Market</text><text x="521" y="310">Junction</text><text x="865" y="219" fill="#ffd28a">Campus</text>
    </g>
    <g data-map-bus="a"><rect x="-34" y="-46" width="68" height="32" rx="7" fill="#4ed7e7" stroke="#142735" stroke-width="2"/><path d="M-24-36h20v10h-20zm4 10v4m12-4v4m-12-10h12" fill="none" stroke="#05232d" stroke-width="2.3" stroke-linejoin="round"/><text x="14" y="-23" fill="#05232d" font-size="21" font-weight="700" text-anchor="middle">A</text><path d="M-6-15 0-5l6-10" fill="#4ed7e7"/></g>
    <g data-map-bus="b"><rect x="-34" y="15" width="68" height="32" rx="7" fill="#ffc465" stroke="#142735" stroke-width="2"/><path d="M-24 25h20v10h-20zm4 10v4m12-4v4m-12-10h12" fill="none" stroke="#342407" stroke-width="2.3" stroke-linejoin="round"/><text x="14" y="38" fill="#342407" font-size="21" font-weight="700" text-anchor="middle">B</text><path d="M-6 16 0 6l6 10" fill="#ffc465"/></g>
    <path d="M792 219l20-32h18" fill="none" stroke="#ffca73" stroke-width="2" stroke-dasharray="5 4"/>
    <g transform="translate(658 311)"><circle cx="24" cy="-16" r="9" fill="#f0ce91"/><path d="M24-5v23m-10 15 10-15 10 15m-24-24 14-11 14 9" fill="none" stroke="#f0ce91" stroke-width="5" stroke-linecap="round"/><path d="M58 33v-49h56v49m-62-50h68M64 15h45" fill="none" stroke="#9ec4d1" stroke-width="4"/></g>
    <text x="813" y="308" fill="#ffd28a" font-size="23">Waiting passengers</text>
    <text x="813" y="338" fill="#a8bfcf" font-size="20">Downstream gap grows</text>
    <g data-headway hidden stroke="#ffd28a" stroke-width="2">
      <line data-headway-bracket y1="72" y2="72"/>
      <line data-headway-guide stroke-dasharray="4 5" y1="72"/><line data-headway-guide stroke-dasharray="4 5" y1="72"/>
      <text data-headway-label y="55" fill="#ffd28a" stroke="none" text-anchor="middle" font-size="22">Headway</text>
    </g>
  </svg>`;

  scenes.scene_02 = {
    init(container, h) {
      const meter = (icon, title, detail) => h.glassCard(`${h.icon(icon, 26)}<h3>${title}</h3><div class="meter-rail"><i></i></div><p>${detail}</p>`, 'bf-card');
      container.innerHTML = sceneShell(h, 'Problem definition', 'The gap at the bus stop', 'In Indian cities, mixed traffic and variable stop dwell can stretch gaps between buses.', `
        <figure class="bf-figure glass-card problem-map">${buildMap()}
          <span class="map-legend"><strong>A + B</strong> · Illustrative service pattern</span>
          <section class="problem-joint" hidden>
            <span class="bf-label">${h.icon('route', 27)} One bus run</span><h2>Three decisions</h2>
            <div class="bf-columns">
              ${smallCard(h, 'people', 'Passenger', 'Check the stop ETA and crowding before boarding.')}
              ${smallCard(h, 'bus', 'Driver', 'Check and correct the onboard count after a boarding rush.')}
              ${smallCard(h, 'map', 'Authority', 'Check fleet spacing and the age of each position update.')}
            </div>
          </section>
        </figure>
        <div class="bf-columns problem-metrics">
          ${h.glassCard(`${h.icon('clock', 27)}<div class="wait-value mono" data-wait>00:00</div><p>Illustrative time waiting</p>`, 'bf-card')}
          ${meter('pin', 'Timetable and map', 'See a planned arrival and the bus’s last reported position.')}
          ${meter('people', 'Is there space inside?', 'Crowding stays unknown at the stop.')}
        </div>
        <div class="tag-line"><span>Mixed vehicle speeds</span><span>Intersection queues</span><span>Variable boarding dwell</span></div>`);
      const state = { path: get(container, '[data-route]'), dot: document.createElementNS('http://www.w3.org/2000/svg', 'circle'),
        buses: all(container, '[data-map-bus]'), wait: get(container, '[data-wait]'),
        pulse: get(container, '[data-wait-pulse]'), bars: all(container, '.meter-rail i'),
        headway: get(container, '[data-headway]'), bracket: get(container, '[data-headway-bracket]'),
        guides: all(container, '[data-headway-guide]'), headwayLabel: get(container, '[data-headway-label]'),
        joint: get(container, '.problem-joint'), foot: get(container, '[data-foot]') };
      states.set(container, state);
    },
    render(time, duration, container, h) {
      const state = states.get(container);
      const beats = h.meta.scene_02.beats;
      const index = h.beatAt(beats, time);
      const bunchingStart = beats[1].start;
      const jointStart = beats[2].start;
      const compression = h.easeInOutQuart(h.progressBetween(time, bunchingStart + 3, jointStart - 4));
      const advance = h.progressBetween(time, 0, duration);
      const lead = .37 + .20 * h.progressBetween(time, 0, bunchingStart + 6);
      const points = [lead, lead - .29 + .24 * compression].map((position, i) => {
        const point = h.telemetryDot(state.path, state.dot, position);
        state.buses[i].setAttribute('transform', `translate(${point.x} ${point.y})`);
        return point;
      });
      state.headway.toggleAttribute('hidden', index !== 1);
      if (index === 1) {
        points.forEach(({ x, y }, i) => {
          state.bracket.setAttribute(`x${i + 1}`, x);
          state.guides[i].setAttribute('x1', x);
          state.guides[i].setAttribute('x2', x);
          state.guides[i].setAttribute('y2', y - (i === 0 ? 49 : 7));
        });
        state.headwayLabel.setAttribute('x', (points[0].x + points[1].x) / 2);
        state.headwayLabel.textContent = compression > .85 ? 'Compressed headway' : 'Headway';
      }
      const pulse = (time / 2.4) % 1;
      state.pulse.setAttribute('r', 13 + 28 * pulse);
      state.pulse.setAttribute('opacity', .9 - .75 * pulse);
      h.counter(state.wait, 0, 535, advance, value => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`);
      state.bars.forEach((bar, i) => { bar.style.transform = `scaleX(${.14 + .72 * h.easeOutCubic(h.progressBetween(time, i * 8, jointStart))})`; });
      state.joint.hidden = time < jointStart;
      state.joint.style.opacity = .82 + .18 * h.easeOutCubic((time - jointStart) / .45);
      state.foot.textContent = [
        'Riders need to know when the bus will arrive and whether they can board.',
        'As buses bunch, downstream stops can see longer gaps.',
        'ETA, occupancy and position freshness support different decisions.',
      ][index];
    },
  };

  function networkGraphic() {
    return `<svg viewBox="0 0 1048 426" aria-label="Illustrative GNSS multipath and bandwidth comparison">
      <path d="M40 350H1008M516 32V386" stroke="#365264" stroke-width="2" stroke-dasharray="6 9"/>
      <text x="39" y="60" fill="#63e5f6" font-size="22" class="mono">GNSS MULTIPATH</text>
      <g transform="translate(119 95)" fill="none" stroke="#a7e3ef" stroke-width="4"><rect x="-7" y="-15" width="14" height="28" rx="3" transform="rotate(30)"/><path d="M-8-9l-20-11-8 12 20 12m24 5 20 12 8-12L16-3m-13 21c12-2 18-10 20-17"/></g>
      <path d="M113 114 298 178 410 292" fill="none" stroke="#f3b252" stroke-width="4" stroke-dasharray="8 7"/>
      <path d="M113 114 410 292" fill="none" stroke="#54d9ed" stroke-width="3" stroke-dasharray="6 8"/>
      <path d="M52 347v-79h67v79M236 347V177h65v170m18 0V230h53v117" fill="#193549" stroke="#3a637b" stroke-width="2"/>
      <path d="M252 203h33m-33 24h33m-33 24h33m-33 24h33m-33 24h33" stroke="#557a90" stroke-width="3"/>
      <path d="M381 278h104m-104 48h104" stroke="#497486" stroke-width="11" stroke-linecap="round"/>
      <circle cx="419" cy="326" r="9" fill="#66e7e8"/><circle data-jitter cx="410" cy="278" r="9" fill="#ffd17c" stroke="#411f08" stroke-width="2"/>
      <text x="349" y="382" fill="#bcdae2" font-size="22">Parallel streets</text>
      <text x="556" y="60" fill="#63e5f6" font-size="22" class="mono">CELLULAR UPLINK</text>
      <text x="556" y="118" fill="#f2f8ff" font-size="26">Continuous video</text>
      <rect x="556" y="140" width="420" height="27" rx="5" fill="#432c23"/><rect data-band="video" x="556" y="140" width="411" height="27" rx="5" fill="#e2a44b"/>
      <text x="556" y="241" fill="#f2f8ff" font-size="26">Count and position messages</text>
      <rect x="556" y="263" width="420" height="27" rx="5" fill="#163945"/><rect data-band="counts" x="556" y="263" width="58" height="27" rx="5" fill="#5ddedb"/>
      <g data-packets fill="#5ddedb">
        <circle cx="570" cy="326" r="6"/><circle cx="610" cy="326" r="6"/><circle cx="650" cy="326" r="6"/>
        <circle cx="730" cy="326" r="6"/><circle cx="770" cy="326" r="6"/><circle cx="850" cy="326" r="6"/>
        <circle cx="890" cy="326" r="6"/><circle cx="930" cy="326" r="6"/><circle cx="970" cy="326" r="6"/>
      </g>
      <text x="556" y="382" fill="#bcdae2" font-size="22">Intermittent 4G · delayed reports</text>
    </svg>`;
  }

  function doorwayConditionsGraphic() {
    return `<svg viewBox="0 0 644 478" aria-label="Illustrated overhead doorway with a covered head, carried toddler, backpack and shoulder bag">
      <rect width="644" height="478" fill="#071925"/>
      <path d="M62 91v316m520-316v316M62 291h520M62 344h520" fill="none" stroke="#2c5668" stroke-width="3"/>
      <path d="M75 316h494" stroke="#56b7c8" stroke-width="3" stroke-dasharray="8 8"/>
      <g transform="translate(285 245)">
        <ellipse rx="108" ry="73" fill="#244c61" stroke="#71aabe" stroke-width="3"/>
        <path d="M-57 38Q-53-87 0-86Q50-84 52 3L34 61Q7 15-57 38Z" fill="#a8485d"/>
        <circle cy="-31" r="28" fill="#cb9174"/><path d="M-29-36q29-27 57 0" fill="none" stroke="#cb6577" stroke-width="13"/>
        <rect data-condition="scarf" x="-43" y="-75" width="86" height="85" rx="8" fill="none" stroke="#72f1e8" stroke-width="3"/>
      </g>
      <g data-condition="child">
        <g data-child-head><ellipse cx="375" cy="252" rx="28" ry="22" fill="#b07e58"/><circle cx="382" cy="223" r="22" fill="#ebc08e"/><rect x="355" y="196" width="54" height="54" rx="7" fill="none" stroke="#ffd085" stroke-width="3" stroke-dasharray="7 5"/></g>
        <path data-occluding-arm d="M334 267Q365 230 411 244" fill="none" stroke="#618396" stroke-width="25" stroke-linecap="round"/>
        <path d="M413 205l45-38h101" fill="none" stroke="#ffd085" stroke-width="2"/>
        <text x="455" y="158" fill="#ffd085" font-size="22">Carried toddler</text>
      </g>
      <g data-condition="bags">
        <rect x="91" y="189" width="81" height="99" rx="20" fill="#453852" stroke="#c4ace6" stroke-width="3"/>
        <path d="M103 218h57m-43-31v-9h29v9M164 252l36 25" fill="none" stroke="#c4ace6" stroke-width="3"/>
        <text x="74" y="165" fill="#d6bcef" font-size="22">Backpack</text>
        <path d="M451 250q-21-25-39-58m32 72 55 8 8 53-89-8Z" fill="#533e28" stroke="#f2bd78" stroke-width="3"/>
        <text x="434" y="370" fill="#ffd085" font-size="22">Shoulder bag</text>
      </g>
      <text x="66" y="403" fill="#c0d4e0" font-size="22">Doorway threshold</text>
    </svg>`;
  }

  scenes.scene_03 = {
    init(container, h) {
      const auditCrop = file => h.asset(`review/investigation/red_dupatta_regression/${file}`);
      container.innerHTML = sceneShell(h, 'Challenges', 'Where the inputs get messy', 'Doorway imagery, mobile hardware and regional data each introduce uncertainty.', `
        <section class="bf-beat">
          <div class="challenge-vision">
            <figure class="bf-figure glass-card challenge-frame">
              ${doorwayConditionsGraphic()}<div class="challenge-light"></div>
              <figcaption style="top:17px;bottom:auto">Illustrated overhead doorway</figcaption>
            </figure>
            <div class="challenge-cards">
              ${smallCard(h, 'people', 'Dupatta / headscarf', 'Fabric and adjacent riders obscure the head contour.')}
              ${smallCard(h, 'bag', 'Children and bags', 'Children can be hidden. Shoulder bags can resemble heads.')}
              ${smallCard(h, 'sun', 'Glare and low light', 'Sunlight can wash out detail. Evening crowds reduce visibility.')}
            </div>
          </div>
          ${h.glassCard('<span class="bf-label">Doorway case</span><strong data-case-title></strong><p data-case-text></p>', 'bf-card challenge-detail')}
        </section>
        <section class="bf-beat" hidden>
          <div class="bf-kicker" style="margin-bottom:12px">Frame 250 · Annotation audit</div>
          <div class="bf-columns bf-duo">
            <figure class="bf-figure glass-card" data-audit-crop style="height:412px;border-color:#d6a866">
              <img src="${auditCrop('frame250_label.jpg')}" alt="Frame 250 close-up of the bag originally labelled as a head" style="height:100%;object-fit:cover">
              <svg viewBox="0 0 350 280" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="position:absolute;inset:0;height:100%">
                <rect x="64" y="48" width="106" height="119" rx="6" fill="none" stroke="#ffce78" stroke-width="3" stroke-dasharray="7 4"/>
              </svg>
              <figcaption>Bag mislabelled as a head · Hard negative</figcaption>
            </figure>
            <figure class="bf-figure glass-card" data-audit-crop style="height:412px;border-color:#63dcd6">
              <img src="${auditCrop('frame250_red.jpg')}" alt="Frame 250 close-up of the corrected head in a red dupatta" style="height:100%;object-fit:cover">
              <svg viewBox="0 0 350 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true" style="position:absolute;inset:0;height:100%">
                <rect x="77" y="90" width="205" height="166" rx="6" fill="none" stroke="#70f4ea" stroke-width="3"/>
              </svg>
              <figcaption>Corrected target · Head in red dupatta</figcaption>
            </figure>
          </div>
          ${h.glassCard(`<h3 style="margin-top:0">Source-video overlap</h3>
            <svg viewBox="0 0 980 105" width="100%" height="105" aria-label="The same source-video group supplied frames to both train and test sets">
              <path d="M270 52h130m180 0h130" stroke="#ffd28a" stroke-width="3" stroke-dasharray="7 6"/>
              <g fill="#112b3a" stroke="#5a8b9b"><rect x="30" y="24" width="240" height="56" rx="8"/><rect x="400" y="24" width="180" height="56" rx="8"/><rect x="710" y="24" width="240" height="56" rx="8"/></g>
              <g fill="#d8f2f7" text-anchor="middle" font-size="23"><text x="150" y="60">Train frames</text><text x="490" y="60">Same video</text><text x="830" y="60">Test frames</text></g>
            </svg>`, 'bf-card challenge-detail')}
        </section>
        <section class="bf-beat challenge-network" hidden>
          <figure class="bf-figure glass-card">${networkGraphic()}</figure>
          <div class="bf-columns">
            ${smallCard(h, 'satellite', 'GNSS in street canyons', 'Reflected signals can move the apparent fix off the road or onto an adjacent segment.')}
            ${smallCard(h, 'signal', 'Cellular bandwidth', 'Compact position and count messages fit a constrained uplink more readily than continuous video.')}
            ${smallCard(h, 'chip', 'Offline ARM64 wheels', 'Match aarch64, CPython 3.13 and the cp313 wheel ABI for an offline install.')}
          </div>
        </section>
        <section class="bf-beat" hidden>
          <div class="bf-kicker">Same occupancy value · Two interpretations</div>
          <div class="occupancy-compare">
            ${h.glassCard('<span class="bf-label">Passenger display</span><strong class="occupancy-unit">25%</strong><p>Raw value treated as a percentage.</p>', 'bf-card')}
            ${h.glassCard('<span class="bf-label">Staff display</span><strong class="occupancy-unit">25/50</strong><p>Raw value treated as a headcount.</p>', 'bf-card')}
          </div>
          ${h.glassCard('25 people with capacity 50 means <strong>50% occupancy</strong>.', 'occupancy-correct')}
          <figure class="bf-figure glass-card challenge-otd"><svg viewBox="0 0 1048 264" aria-label="Approximate stop times and missing supplied route shape">
            <text x="28" y="43" fill="#64e8f3" font-size="22" class="mono">DELHI OTD STATIC DATA</text>
            <text x="553" y="43" fill="#ffcb77" font-size="21" class="mono">shapes.txt omitted from principal list</text>
            <path d="M75 138 265 85 462 161 660 105 910 156" fill="none" stroke="#eab35f" stroke-width="3" stroke-dasharray="9 9"/>
            <path data-road d="M75 138h57l57-53h76l106 14 91 62h83l45-56h70l84 8 55 43h111" fill="none" stroke="#47d6e7" stroke-width="5" stroke-linejoin="round"/>
            <g fill="#103242" stroke="#a5f4fa" stroke-width="3"><circle cx="75" cy="138" r="8"/><circle cx="265" cy="85" r="8"/><circle cx="462" cy="161" r="8"/><circle cx="660" cy="105" r="8"/><circle cx="910" cy="156" r="8"/></g>
            <text x="30" y="224" fill="#dcecf4" font-size="23">Approximate stop times</text><text x="373" y="224" fill="#ffcb77" font-size="23">Dashed · Stop-to-stop sketch</text><text x="735" y="224" fill="#8ceef5" font-size="23">Solid · Approved route</text>
          </svg></figure>
        </section>`);
      cacheBeats(container);
    },
    render(time, duration, container, h) {
      const { index, local, pane } = applyBeat(container, h, 'scene_03', time, [
        'Occlusion and lighting can hide the features that head tracking relies on.',
        'Group frames by source video when evaluating on a held-out split.',
        'Keep counting available offline and send compact telemetry when connected.',
        'Delhi OTD lists approximate stop times and omits shapes.txt from its principal static files.',
      ]);
      if (index === 0) {
        const current = Math.min(3, Math.floor(local / 3.75));
        const child = current === 1;
        const cards = all(pane, '.challenge-cards .bf-card');
        cards.forEach((card, i) => card.classList.toggle('is-active', i === (current === 0 ? 0 : current === 3 ? 2 : 1)));
        const blink = .5 + .5 * Math.sin(local * 5);
        get(pane, '[data-condition="bags"]').style.opacity = current === 2 ? 1 : .42;
        get(pane, '[data-condition="scarf"]').style.opacity = current === 0 ? .55 + .45 * blink : .35;
        get(pane, '[data-condition="child"]').toggleAttribute('hidden', !child);
        get(pane, '.challenge-frame svg').style.filter = current === 3 && local >= 13 ? 'brightness(.58)' : '';
        get(pane, '.challenge-light').style.opacity = current === 3 && local < 13 ? .8 : 0;
        if (child) {
          const overlap = .5 - .5 * Math.cos((local - 3.75) * Math.PI / 1.8);
          get(pane, '[data-child-head]').setAttribute('transform', `translate(${-38 * overlap} ${12 * overlap})`);
          get(pane, '[data-child-head]').style.opacity = 1 - .6 * overlap;
          get(pane, '[data-occluding-arm]').setAttribute('transform', `rotate(${-18 * overlap} 337 263)`);
        }
        const details = [
          ['Occluded head contours', 'Red fabric, partial views and nearby riders make stable head association harder.'],
          ['A carried child can disappear behind the adult', 'From overhead, both head contours can briefly merge as the adult turns.'],
          ['Backpacks and shoulder bags', 'A bag near the doorway can resemble a head when riders overlap.'],
          ['Lighting changes across the doorway', 'Backlight and dim evening footage can hide the same features a tracker relies on.'],
        ];
        get(pane, '[data-case-title]').textContent = details[current][0];
        get(pane, '[data-case-text]').textContent = details[current][1];
      } else if (index === 1) {
        const [original, corrected] = all(pane, '[data-audit-crop]');
        const correction = h.easeOutCubic(h.progressBetween(local, 2, 4));
        original.style.opacity = 1 - .16 * correction;
        corrected.style.opacity = .48 + .52 * correction;
      } else if (index === 2) {
        const dot = get(pane, '[data-jitter]');
        dot.setAttribute('cx', 428 + 22 * Math.sin(local * 2.9));
        dot.setAttribute('cy', Math.floor(local / 1.1) % 2 ? 278 : 326);
        get(pane, '[data-band="video"]').setAttribute('width', 360 + 43 * Math.sin(local * 1.5) ** 2);
        get(pane, '[data-band="counts"]').setAttribute('width', 42 + 16 * Math.sin(local * 2.5) ** 2);
        all(pane, '[data-packets] circle').forEach((packet, i) => {
          packet.style.opacity = i <= Math.floor(local * 4) % 11 ? 1 : .15;
        });
      } else {
        h.drawPath(get(pane, '[data-road]'), h.easeOutCubic(h.progressBetween(local, .65, 3.4)));
      }
    },
  };

  const edgeDevice = (h, icon, name, port) => `<div class="edge-device">${h.icon(icon, 32)}<div><strong>${name}</strong><small>${port}</small></div></div>`;

  function gateGraphic() {
    return `<svg viewBox="0 0 681 467" aria-label="Animated calibrated doorway gate with boarding, alighting and a cancelled U-turn">
      <defs><linearGradient id="gate-vignette" x2="0" y2="1"><stop stop-color="#041822" stop-opacity=".79"/><stop offset=".50" stop-color="#062431" stop-opacity=".29"/><stop offset="1" stop-color="#040a16" stop-opacity=".75"/></linearGradient></defs>
      <rect width="681" height="467" fill="url(#gate-vignette)"/>
      <rect x="66" y="183" width="548" height="107" fill="#0c627650" stroke="#5ce4ec" stroke-width="2" stroke-dasharray="9 6"/>
      <path d="M66 236h548" stroke="#67e9ee" stroke-width="4"/>
      <path d="M66 182v108m548-108v108" stroke="#fac96e" stroke-width="6"/>
      <g fill="none" stroke-width="4">
        <path d="M525 258v-48m-7 8 7-8 7 8" stroke="#81ffe4"/>
        <path d="M585 211v48m-7-8 7 8 7-8" stroke="#ffd28a"/>
      </g>
      <g font-size="18" font-weight="700"><text x="515" y="280" fill="#81ffe4">IN</text><text x="568" y="202" fill="#ffd28a">OUT</text></g>
      <g fill="#edfbff" font-size="22" font-weight="700" stroke="#071018" paint-order="stroke" stroke-width="7">
        <text x="70" y="139">B · Interior</text><text x="70" y="331">A · Exterior</text><text x="78" y="223">Calibrated strip</text>
      </g>
      <g fill="none" stroke-width="4">
        <path data-gate-path d="M341 386Q301 330 332 279T368 218Q388 182 405 87" stroke="#80fae0"/>
        <path data-gate-path d="M405 87Q388 182 368 218T332 279Q301 330 341 386" stroke="#ffd28a" hidden/>
        <path data-gate-path d="M341 386Q299 325 332 271Q362 218 399 248Q442 294 397 383" stroke="#b9a5ec" hidden/>
      </g>
      <g fill="#102333" stroke="#f6f7e9" stroke-width="2">
        <circle data-gate-observation r="6"/><circle data-gate-observation r="6"/>
      </g>
      <circle data-gate-point class="telemetry-dot" r="7"/>
      <g data-head><rect x="-26" y="-26" width="52" height="52" fill="#57f1d325" stroke="#83fce5" stroke-width="3" rx="5"/><text x="36" y="8" fill="#9bfae6" paint-order="stroke" stroke="#071018" stroke-width="5" class="mono" font-size="21">Head track</text></g>
      <g opacity=".8"><path d="M498 308q29-27 55 2" fill="none" stroke="#a6baff" stroke-width="3" stroke-dasharray="4 6"/><rect x="538" y="296" width="33" height="37" rx="4" fill="none" stroke="#a6baff" stroke-width="2"/></g>
    </svg>`;
  }

  function ingestGraphic() {
    return `<svg viewBox="0 0 681 467" aria-label="Count-only MQTT and a separate position stream from onboard GNSS and Delhi OTD">
      <defs>
        <marker id="ingest-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 10 5 0 10Z" fill="context-stroke"/></marker>
      </defs>
      <g fill="#122a3b" stroke="#49798f" stroke-width="2">
        <rect x="24" y="80" width="240" height="80" rx="12"/><rect x="410" y="80" width="246" height="80" rx="12" stroke="#d6a55f"/>
        <rect x="24" y="256" width="240" height="67" rx="12"/><rect x="24" y="348" width="240" height="84" rx="12"/>
        <rect x="410" y="295" width="246" height="92" rx="12" stroke="#56bac3"/>
      </g>
      <g fill="none" stroke-width="3" marker-end="url(#ingest-arrow)">
        <path data-ingest-path d="M264 120h144" stroke="#efb66a"/>
        <path data-ingest-path d="M264 289h77v43h67" stroke="#53d9ef"/>
        <path data-ingest-path d="M264 390h77v-44h67" stroke="#53d9ef"/>
      </g>
      <g><circle data-ingest-dot r="6" fill="#ffd28a"/><circle data-ingest-dot r="6" fill="#60e4ed"/><circle data-ingest-dot r="6" fill="#60e4ed"/></g>
      <path d="M24 195h632" stroke="#365566" stroke-dasharray="7 9"/>
      <g font-size="21" class="mono"><text x="24" y="52" fill="#ffd28a">COUNT STREAM</text><text x="24" y="230" fill="#8ef0f6">POSITION STREAM</text></g>
      <g fill="#f3f9fe" font-size="24" font-weight="700">
        <text x="40" y="114">Doorway counter</text><text x="427" y="114">Count-only MQTT</text>
        <text x="40" y="284">Onboard GNSS</text><text x="40" y="378">Delhi OTD</text><text x="427" y="332">Position ingestion</text>
      </g>
      <g fill="#bad1e0" font-size="19">
        <text x="40" y="140">Pi occupancy process</text><text x="427" y="140">IN, OUT, occupancy</text>
        <text x="40" y="307">gpsd · WGS-84 + UTC</text><text x="40" y="408">GTFS-RT + static catalog</text><text x="427" y="361">Source-scoped fixes</text>
      </g>
    </svg>`;
  }

  function kalmanGraphic() {
    return `<svg viewBox="0 0 1048 367" aria-label="An observed location projects to a directed route, with time-domain progress and speed traces">
      <defs><pattern id="kf-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#264355" stroke-width="1"/></pattern></defs>
      <rect width="1048" height="367" fill="url(#kf-grid)"/>
      <rect x="24" y="62" width="606" height="273" rx="12" fill="#0c1d2ae6" stroke="#43687b"/>
      <rect x="649" y="62" width="373" height="273" rx="12" fill="#0c1d2ae6" stroke="#43687b"/>
      <text x="28" y="41" fill="#7de7f2" font-size="21" class="mono">ROUTE-CONSTRAINED MATCH</text>
      <text x="654" y="41" fill="#7de7f2" font-size="21" class="mono">FILTERED STATE</text>
      <path data-snap-route d="M53 255h87l65-38 72-3 66-69 93-27 72 48h89" fill="none" stroke="#50cddd" stroke-width="7" stroke-linejoin="round"/>
      <path d="M75 154h71l58-27h75m56 157h83l81-36h87" fill="none" stroke="#365165" stroke-width="4" stroke-linecap="round"/>
      <g fill="#0d2734" stroke="#8af2f6" stroke-width="3"><circle cx="140" cy="255" r="7"/><circle cx="277" cy="214" r="7"/><circle cx="436" cy="118" r="7"/><circle cx="597" cy="166" r="7"/></g>
      <path data-projection fill="none" stroke="#ffd180" stroke-width="3" stroke-dasharray="6 7"/>
      <circle data-snap-raw r="8" fill="#ffd180"/><circle data-snap-dot r="9" class="telemetry-dot"/>
      <g font-size="20"><text x="50" y="308" fill="#ffd180">● GNSS fix</text><text x="212" y="308" fill="#8ceef5">● Projected progress</text></g>
      <g fill="#e6f6fc" font-size="22"><text x="669" y="102">Progress over time</text><text x="669" y="222">Speed over time</text></g>
      <g fill="none" stroke="#40586a" stroke-width="2"><path d="M670 121v58h327"/><path d="M670 244v62h327"/></g>
      <path data-state-path d="M674 172 724 164 772 161 835 140 887 143 934 124 992 122" fill="none" stroke="#75eaf0" stroke-width="4"/>
      <path data-state-path d="M674 275 737 270 789 281 836 262 882 268 931 285 992 275" fill="none" stroke="#facd7a" stroke-width="4"/>
    </svg>`;
  }

  function dwellGraphic() {
    return `<svg viewBox="0 0 1048 300" aria-label="Spatial pace by route link, with dwell at the intermediate stop before the target stop">
      <text x="32" y="46" fill="#79e7f2" font-size="22" class="mono">SPATIAL PACE KF · pᵢ = mᵢ + rᵢ · ℓ = 800 m</text>
      <path d="M116 155h824" stroke="#3e657b" stroke-width="7" stroke-linecap="round"/>
      <path data-dwell-route d="M116 155h824" stroke="#64e4ed" stroke-width="5" stroke-linecap="round"/>
      <g fill="#1e3442" stroke="#79e7f2" stroke-width="3"><circle cx="116" cy="155" r="9"/><circle cx="562" cy="155" r="9"/><circle cx="940" cy="155" r="9"/></g>
      <path d="M562 140v-35" stroke="#ffd28a" stroke-width="2" stroke-dasharray="4 5"/>
      <text x="562" y="89" fill="#ffd28a" text-anchor="middle" font-size="22">Intermediate stop dwell</text>
      <circle data-dwell-dot class="telemetry-dot" r="6"/>
      <g fill="#c4e8f3" font-size="21" text-anchor="middle">
        <text x="116" y="195">Bus now</text><text x="940" y="195">Target stop</text>
        <text x="528" y="195">Remaining metres × pace for each link</text>
      </g>
      <text x="524" y="263" fill="#f4fbff" text-anchor="middle" font-size="27" font-weight="700">Stop ETA = remaining running time + intermediate dwell</text>
    </svg>`;
  }

  const portals = [
    { role: 0, title: 'Passenger · Stop search', caption: 'Search for a stop and review matching buses.', file: 'fig_20a_passenger_search.png' },
    { role: 0, title: 'Passenger · Live tracking', caption: 'Follow the bus, see the next stop and check ETA availability.', file: 'fig_20b_passenger_tracking.png' },
    { role: 1, title: 'Driver · Dashboard', caption: 'Adjust the passenger count and access emergency actions.', file: 'fig_20c_driver_dashboard.png' },
    { role: 2, title: 'Authority · Fleet map', caption: 'Review fleet positions and freshness across the network.', file: 'fig_20d_authority_fleet_map.png' },
  ];

  scenes.scene_04 = {
    init(container, h) {
      container.innerHTML = sceneShell(h, 'Proposed solution', 'From doorway to dashboard', 'Four layers connect onboard observations to role-specific decisions.', `
        <section class="bf-beat">
          <div class="eta-states" style="margin:0 0 15px" aria-label="Solution layers">
            <span>1 · Doorway</span><span>2 · Position</span><span>3 · Processing</span><span>4 · Portals</span>
          </div>
          <div class="solution-edge">
            <div class="challenge-cards">
              ${smallCard(h, 'camera', 'YOLOv8n · ONNX', 'Detect heads and link strong and matching weaker detections with ByteTrack-style association.')}
              ${smallCard(h, 'route', 'Calibrated gate', 'Require strip traversal and two observations on the opposite side.')}
              ${smallCard(h, 'check', 'Crossing confirmation', 'Increment IN or OUT on confirmation. Cancel U-turns before the count changes.')}
            </div>
            <figure class="bf-figure glass-card" data-calibrated-gate><img src="${h.crop('fig_19a_rgb_tracking.png')}" alt="Prototype camera replay behind the gate illustration">${gateGraphic()}
              <span class="solution-count">Onboard <span data-gate-count>0</span></span><figcaption>Illustration · <span data-gate-state>Track in A</span></figcaption>
            </figure>
          </div>
        </section>
        <section class="bf-beat" hidden>
          <div class="solution-edge">
            ${h.glassCard(`<span class="bf-label">Raspberry Pi hardware rig</span>
              <div class="edge-network">
                <svg viewBox="0 0 304 381" aria-hidden="true">
                  <defs><marker id="wiring-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 10 5 0 10Z" fill="#60e4ed"/></marker></defs>
                  <g fill="none" stroke="#60e4ed" stroke-width="2" marker-end="url(#wiring-arrow)">
                    <path class="edge-wire" d="M20 68v130h27"/><path class="edge-wire" d="M47 116H34v100h13"/><path class="edge-wire" d="M157 244v33"/>
                  </g>
                </svg>
                ${edgeDevice(h, 'camera', 'RGB camera', 'CSI / USB')}
                ${edgeDevice(h, 'satellite', 'GNSS receiver', 'UART / USB via gpsd')}
                ${edgeDevice(h, 'chip', 'Raspberry Pi 4 / 5', '5 V power · ARM64')}
                ${edgeDevice(h, 'signal', 'Network uplink', 'MQTT and HTTPS')}
              </div>`, 'edge-wiring')}
            <figure class="bf-figure glass-card">${ingestGraphic()}</figure>
          </div>
          <div class="bf-columns edge-notes bf-duo">
            ${smallCard(h, 'satellite', 'Receiver time', 'Onboard GNSS supplies UTC fixes independently of camera inference.')}
            ${smallCard(h, 'layers', 'Feed and static catalog', 'Join authorized observations with versioned trips, stops and stop times.')}
          </div>
        </section>
        <section class="bf-beat solution-kalman" hidden>
          <figure class="bf-figure glass-card">${kalmanGraphic()}</figure>
          <div class="bf-columns">
            ${smallCard(h, 'server', 'NestJS backend', 'Normalize source-scoped fixes. Use PostgreSQL for durable records and optional Redis for recent state.')}
            ${smallCard(h, 'map', 'Metric map matching', 'Score lateral distance, heading and continuity on the directed route.')}
            ${smallCard(h, 'pulse', 'Time-domain Kalman filter', 'Update route progress and speed as new fixes arrive.')}
          </div>
        </section>
        <section class="bf-beat" hidden>
          <figure class="bf-figure glass-card">${dwellGraphic()}</figure>
          <div class="eta-states"><span>live</span><span>degraded_live</span><span>schedule</span><span>unavailable</span></div>
          ${h.glassCard(`<h3 style="margin-top:0">Versioned bus snapshot</h3>
            <p>Proposed MQTT-to-HTTP bridge supplies occupancy alongside the position and ETA feeds.</p>
            <div class="bf-columns" style="margin-top:15px" aria-label="Illustrative independent UTC timestamps">
              <div><span class="bf-label">Position time</span><p class="mono">10:24:05Z</p></div>
              <div><span class="bf-label">ETA computed at</span><p class="mono">10:24:07Z</p></div>
              <div><span class="bf-label">Occupancy time</span><p class="mono">10:23:54Z</p></div>
            </div>`, 'bf-card challenge-detail')}
        </section>
        <section class="bf-beat" hidden>
          <div class="bf-kicker" style="margin-bottom:12px">React 18 + Leaflet · REST and Socket.IO</div>
          <div class="bf-columns portal-roles">
            ${h.glassCard(`${h.icon('people', 25)}<h3>Passenger</h3>`, 'bf-card')}
            ${h.glassCard(`${h.icon('bus', 25)}<h3>Driver</h3>`, 'bf-card')}
            ${h.glassCard(`${h.icon('map', 25)}<h3>Authority</h3>`, 'bf-card')}
          </div>
          <figure class="bf-figure glass-card portal-view">
            ${portals.map(portal => `<img src="${h.crop(portal.file)}" alt="BusFlow ${portal.title} archive" hidden>`).join('')}
            <figcaption data-portal-caption></figcaption>
          </figure>
          ${h.glassCard(`${h.icon('shield', 26)}<span>Privacy-first uplink · Camera frames stay onboard. The uplink carries numeric counts, IN/OUT deltas and timestamped fixes.</span>`, 'privacy-card')}
        </section>`);
      cacheBeats(container);
    },
    render(time, duration, container, h) {
      const { index, local, pane } = applyBeat(container, h, 'scene_04', time, [
        'Confirm a crossing only after the track reaches the opposite side twice.',
        'Counts and positions enter through independent streams.',
        'Project each normalized fix onto the directed route and filter progress and speed.',
        'Arrival forecasts carry their source state and independent timestamps.',
        'Shared telemetry supports the Passenger, Driver and Authority portals.',
      ]);
      if (index === 0) {
        const spotlight = h.easeOutCubic(h.progressBetween(local, 1.5, 3));
        const gate = get(pane, '[data-calibrated-gate]');
        gate.style.borderColor = spotlight > .5 ? '#64dbe4' : '';
        get(gate, 'img').style.transform = `scale(${1 + .1 * spotlight})`;
        get(pane, '.eta-states span').classList.toggle('is-active', spotlight > .5);
        const walking = Math.max(0, local - 2.5);
        const example = Math.min(2, Math.floor(walking / 7.5));
        const phase = (walking - example * 7.5) / 7.5;
        const progress = h.progressBetween(phase, .06, .79);
        const tracks = all(pane, '[data-gate-path]');
        const track = tracks[example];
        tracks.forEach((path, i) => path.toggleAttribute('hidden', i !== example));
        h.drawPath(track, progress);
        const head = h.telemetryDot(track, get(pane, '[data-gate-point]'), progress);
        get(pane, '[data-head]').setAttribute('transform', `translate(${head.x} ${head.y})`);
        const returning = example === 2;
        const confirmed = progress >= .90 && !returning;
        const origin = example === 1 ? 'B' : 'A';
        const destination = example === 1 ? 'A' : 'B';
        all(pane, '[data-gate-observation]').forEach((dot, i) => {
          const at = [.74, .90][i];
          dot.toggleAttribute('hidden', returning || progress < at);
          h.telemetryDot(track, dot, at);
        });
        get(pane, '[data-gate-count]').textContent = Number(example === 0 ? confirmed : example === 1 && !confirmed);
        let status = `Track on side ${origin}`;
        if (confirmed) status = `Observation 2 · ${example === 0 ? 'IN +1' : 'OUT +1'}`;
        else if (returning && progress >= .72) status = 'U-turn · Crossing cancelled';
        else if (!returning && progress >= .74) status = `Observation 1 on side ${destination}`;
        else if (progress >= .31) status = 'Traversing the strip';
        get(pane, '[data-gate-state]').textContent = status;
      } else if (index === 1) {
        const paths = all(pane, '[data-ingest-path]');
        const dots = all(pane, '[data-ingest-dot]');
        paths.forEach((path, i) => h.telemetryDot(path, dots[i], (local / 2.8 + .47 * i) % 1));
        all(pane, '.edge-wire').forEach((wire, i) => { wire.style.opacity = .36 + .64 * (.5 + .5 * Math.sin(local * 3 - i)); });
      } else if (index === 2) {
        const route = get(pane, '[data-snap-route]');
        const position = .1 + .8 * h.progressBetween(local, 0, 19);
        const point = h.telemetryDot(route, get(pane, '[data-snap-dot]'), position);
        const rawX = point.x + 16 * Math.cos(local * 1.8);
        const rawY = point.y + 38 * Math.sin(local * 1.4) + 13 * Math.cos(local * 3.7);
        get(pane, '[data-snap-raw]').setAttribute('cx', rawX);
        get(pane, '[data-snap-raw]').setAttribute('cy', rawY);
        get(pane, '[data-projection]').setAttribute('d', `M${rawX} ${rawY} ${point.x} ${point.y}`);
        all(pane, '[data-state-path]').forEach((path, i) => h.drawPath(path, .2 + .8 * h.easeOutCubic(h.progressBetween(local, i * 1.1, 15))));
      } else if (index === 3) {
        const route = get(pane, '[data-dwell-route]');
        const progress = .54 * h.progressBetween(local, 0, 6) + .46 * h.progressBetween(local, 9, 17);
        h.drawPath(route, progress);
        h.telemetryDot(route, get(pane, '[data-dwell-dot]'), progress);
        all(pane, '.eta-states span').forEach((element, i) => element.classList.toggle('is-active', i === Math.min(3, Math.floor(local / 4.5))));
      } else {
        const slice = 4.5;
        const current = Math.min(portals.length - 1, Math.floor(local / slice));
        all(pane, '.portal-view img').forEach((image, i) => {
          image.hidden = i !== current;
          if (!image.hidden) image.style.opacity = .72 + .28 * h.easeOutCubic((local - current * slice) / .45);
        });
        all(pane, '.portal-roles .bf-card').forEach((card, i) => card.classList.toggle('is-active', i === portals[current].role));
        get(pane, '[data-portal-caption]').textContent = `${portals[current].title} · ${portals[current].caption}`;
      }
    },
  };
})();
