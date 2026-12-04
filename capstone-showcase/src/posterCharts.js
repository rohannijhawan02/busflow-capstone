import { projectData } from './data/projectData.js';

const { visionBenchmarks } = projectData;
const { video5Crossing, throughputAndTests } = visionBenchmarks;

const detectorBenchmarks = [
  {
    title: 'Public benchmark',
    sample: '216 images · 640 px',
    scores: visionBenchmarks.public216_640px,
  },
  {
    title: 'SCUT-HEAD Part B',
    sample: '500 images · 416 px',
    scores: visionBenchmarks.partB500_416px,
  },
];

function renderAxis(maximum) {
  return `<span class="poster-chart__axis" aria-hidden="true"><span>0</span><span>${maximum}</span></span>`;
}

function renderBar(value, maximum, series) {
  return `<span class="poster-chart__track" aria-hidden="true">
    <span class="poster-chart__bar poster-chart__bar--${series}" style="width: ${(100 * value) / maximum}%"></span>
  </span>`;
}

function renderDetectorBenchmark({ title, sample, scores }) {
  const rows = ['v6', 'v7'].map((version, index) => {
    const { mAP50 } = scores.find(({ model }) => model.startsWith(`${version} `));
    const series = index === 0 ? 'navy' : 'green';
    return `<tr><th scope="row">${version}</th><td>${renderBar(mAP50, 1, series)}</td><td>${mAP50.toFixed(4)}</td></tr>`;
  });

  return `<table class="poster-chart__detector">
    <caption><strong>${title}</strong><span>${sample}</span></caption>
    <colgroup><col class="poster-chart__detector-model"><col><col class="poster-chart__value"></colgroup>
    <thead class="poster-chart__sr-only">
      <tr><th scope="col">Model</th><th scope="col">Bar from 0 to 1</th><th scope="col">mAP50 score</th></tr>
    </thead>
    <tbody>${rows.join('')}</tbody>
    <tfoot aria-hidden="true"><tr><td></td><td>${renderAxis(1)}</td><td>mAP50</td></tr></tfoot>
  </table>`;
}

function renderCrossingTimeline() {
  const { finalV6Frames, manualTruthIn, manualTruthOut, emptyControlEvents, reversedControlOut } = video5Crossing;
  // Truncate the horizontal axis after the last forward crossing to show the individual events.
  const frameLimit = 750;
  const frameTicks = [0, 250, 500, frameLimit];
  const breakpoints = [0, ...finalV6Frames, frameLimit];
  const steps = breakpoints.slice(0, -1).map((start, count) => {
    const left = (100 * start) / frameLimit;
    const width = (100 * (breakpoints[count + 1] - start)) / frameLimit;
    const bottom = (100 * count) / finalV6Frames.length;
    return `<span class="poster-crossing-step" style="left:${left}%; width:${width}%; bottom:${bottom}%"></span>`;
  });

  return `<div class="poster-chart">
    <figure class="poster-crossing">
      <figcaption><strong>Cumulative Boardings — Reference Replay</strong></figcaption>
      <p class="poster-crossing-y-title">Cumulative boardings</p>
      <div class="poster-crossing-plot" aria-hidden="true">
        <div class="poster-crossing-y"><span>${manualTruthIn}</span><span>${manualTruthIn / 2}</span><span>0</span></div>
        <div class="poster-crossing-grid" style="--crossing-count:${finalV6Frames.length}">
          ${steps.join('')}
          <span class="poster-crossing-arrowheads"></span>
        </div>
        <div class="poster-crossing-x">${frameTicks.map((frame) => `<span style="left:${(100 * frame) / frameLimit}%">${frame}</span>`).join('')}</div>
      </div>
      <p class="poster-crossing-axis">Source frame — first 750</p>
    </figure>
    <p>Final v6 PyTorch and ONNX: ${finalV6Frames.length} boardings</p>
    <p>Counted at frames: ${finalV6Frames.join(', ')}</p>
    <p class="poster-chart__note"><strong>${manualTruthIn} IN / ${manualTruthOut} OUT</strong> — manual reference</p>
    <p>${emptyControlEvents === 0 ? 'No empty false crossings' : `Empty false crossings: ${emptyControlEvents}`} · Reversed clip: ${reversedControlOut} OUT</p>
  </div>`;
}

function renderThroughput() {
  const { onnxProcessingFps, onnxEndToEndFps, pytestPassed, pytestTotal } = throughputAndTests;
  const maximum = 12;
  return `<div class="poster-chart">
    <table class="poster-chart__throughput">
      <caption><strong>Windows i7-12700H · v6 ONNX</strong></caption>
      <colgroup><col class="poster-chart__throughput-label"><col><col class="poster-chart__throughput-value"></colgroup>
      <thead class="poster-chart__sr-only">
        <tr><th scope="col">Timing scope</th><th scope="col">Bar from 0 to 12 FPS</th><th scope="col">Frames per second</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Processing</th><td>${renderBar(onnxProcessingFps, maximum, 'navy')}</td><td>${onnxProcessingFps.toFixed(2)} FPS</td></tr>
        <tr><th scope="row">End-to-end</th><td>${renderBar(onnxEndToEndFps, maximum, 'green')}</td><td>${onnxEndToEndFps.toFixed(2)} FPS</td></tr>
      </tbody>
      <tfoot aria-hidden="true"><tr><td></td><td>${renderAxis(maximum)}</td><td></td></tr></tfoot>
    </table>
    <p class="poster-chart__note"><strong>${pytestPassed}/${pytestTotal} edge tests passed.</strong></p>
    <p>Mounted Pi FPS unmeasured.</p>
    <p class="poster-chart__note">Host replay performance does not represent Raspberry Pi performance.</p>
  </div>`;
}

export function mountPosterCharts() {
  document.getElementById('poster-crossing-chart').innerHTML = renderCrossingTimeline();
  document.getElementById('poster-vision-chart').innerHTML = `<div class="poster-chart">
    <div class="poster-chart__detectors">${detectorBenchmarks.map(renderDetectorBenchmark).join('')}</div>
    <p>v7 improves performance on SCUT-HEAD Part B, while v6 performs slightly better on the public benchmark.</p>
    <p class="poster-chart__note">Public split: ${visionBenchmarks.publicSharedSourceGroups} video groups; train/test overlap noted.</p>
  </div>`;
  document.getElementById('poster-throughput-chart').innerHTML = renderThroughput();
}
