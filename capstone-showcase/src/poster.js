import QRCode from 'qrcode';
import { HANDOFF, publishedDemoUrl } from './data/handoff.js';
import { projectData } from './data/projectData.js';
import { mountPosterCharts } from './posterCharts.js';

mountPosterCharts();

const params = new URLSearchParams(location.search);
const demoVideo = publishedDemoUrl(params.get('demoVideoUrl') || projectData.meta.demoVideoUrl);
const qr = document.getElementById('poster-qr');
const label = document.getElementById('poster-qr-label');
const printButton = document.getElementById('poster-print');
label.textContent = demoVideo ? 'Scan for demo video' : 'Scan for repo handoff';
qr.setAttribute('role', 'img');
qr.setAttribute('aria-label', demoVideo ? `Demo video: ${demoVideo}` : HANDOFF);

async function preparePoster() {
  await Promise.all([
    QRCode.toCanvas(qr, demoVideo ?? HANDOFF, { width: 384, margin: 4, errorCorrectionLevel: 'M' }),
    document.fonts.ready,
    ...[...document.images].map((image) => image.decode()),
  ]);
  // Keep the high-resolution backing pixels and let the sheet set the printed size.
  qr.style.removeProperty('width');
  qr.style.removeProperty('height');
  document.documentElement.dataset.posterReady = 'true';
  if (printButton) {
    printButton.disabled = false;
    printButton.addEventListener('click', () => window.print());
  }
}

preparePoster().catch((error) => console.error('Poster assets could not load.', error));
