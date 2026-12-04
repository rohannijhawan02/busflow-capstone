import QRCode from 'qrcode';
import { projectData } from '../data/projectData.js';
import { HANDOFF, httpUrl, publishedDemoUrl } from '../data/handoff.js';

const DESTINATIONS = [[8, 'Architecture'], [11, 'Doorway replay'], [12, 'ETA'], [14, 'Results'], [2, 'Route map']];

export function createSlide17Launchpad({ goToSlide, onClose }) {
  const { meta } = projectData;
  const params = new URLSearchParams(location.search);
  const manualCapture = params.get('capture') === '1' && params.get('manualCapture') === '1';
  const feed = manualCapture ? null : httpUrl(params.get('liveFeedUrl') || meta.liveFeedUrl);
  const demoVideo = publishedDemoUrl(params.get('demoVideoUrl') || meta.demoVideoUrl);
  const embedded = params.get('liveFeedMode') === 'embed';
  const app = document.getElementById('app');
  const section = document.createElement('section');
  section.className = 's17-launchpad';
  section.hidden = true;
  section.setAttribute('role', 'dialog');
  section.setAttribute('aria-modal', 'true');
  section.setAttribute('aria-labelledby', 's17-launch-heading');
  section.innerHTML = `
    <div class="s17-launch-content">
      <button class="s17-launch-close" type="button">Close (L)</button>
      <h1 id="s17-launch-heading">BusFlow Q&amp;A</h1>
      <p>${meta.cpgGroup} · ${meta.university}</p>
      <div class="s17-launch-body">
        <div class="s17-feed-panel">
          <p class="s17-feed-status" aria-live="polite"></p>
          <div class="s17-feed-frame" hidden></div>
        </div>
        <figure class="s17-handoff-qr">
          <canvas width="144" height="144" role="img"></canvas>
          <figcaption></figcaption>
        </figure>
      </div>
      <nav aria-label="Showcase chapters">
        ${DESTINATIONS.map(([id, label]) => `<button type="button" data-jump="${id}">${label}</button>`).join('')}
      </nav>
    </div>`;
  const close = section.querySelector('.s17-launch-close');
  const cameraBox = section.querySelector('.s17-feed-frame');
  const status = section.querySelector('.s17-feed-status');
  const qr = section.querySelector('canvas');
  const caption = section.querySelector('figcaption');
  caption.textContent = demoVideo ? 'Demo video' : 'Scan for repo paths';
  qr.setAttribute('aria-label', demoVideo ? `Demo video: ${demoVideo}` : HANDOFF);
  let media = null;
  let deadline;
  let returnFocus = null;
  let wasInert = false;
  let qrReady = false;

  close.addEventListener('click', onClose);
  const lastShortcut = section.querySelector('nav').lastElementChild;
  section.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const boundary = event.shiftKey ? close : lastShortcut;
    if (document.activeElement === boundary) {
      event.preventDefault();
      (event.shiftKey ? lastShortcut : close).focus({ preventScroll: true });
    }
  });
  for (const jump of section.querySelectorAll('[data-jump]')) {
    jump.addEventListener('click', () => goToSlide(Number(jump.dataset.jump)));
  }

  function stopPreview() {
    window.clearTimeout(deadline);
    window.removeEventListener('message', confirmEmbeddedPreview);
    if (media) {
      media.onload = media.onerror = null;
      media.removeAttribute('src');
      media.remove();
      media = null;
    }
    cameraBox.hidden = true;
  }

  function previewReady() {
    window.clearTimeout(deadline);
    status.textContent = embedded ? 'Configured camera viewer' : 'Camera preview';
    cameraBox.hidden = false;
  }

  function confirmEmbeddedPreview(event) {
    // Iframes can fire load for a network error page. The sandboxed viewer
    // sends readiness after it has a camera preview to display.
    if (!media || event.source !== media.contentWindow || event.origin !== 'null' || event.data !== 'busflow:camera-ready') return;
    window.removeEventListener('message', confirmEmbeddedPreview);
    previewReady();
  }

  function showPreview() {
    if (!feed) {
      status.textContent = 'Camera preview unavailable';
      return;
    }
    status.textContent = 'Opening the configured camera preview…';
    media = document.createElement(embedded ? 'iframe' : 'img');
    media.referrerPolicy = 'no-referrer';
    if (embedded) {
      media.title = 'Configured camera viewer';
      media.setAttribute('sandbox', 'allow-scripts');
      window.addEventListener('message', confirmEmbeddedPreview);
    } else {
      media.alt = 'Configured Raspberry Pi camera preview';
      media.onload = previewReady;
    }
    const unavailable = () => {
      stopPreview();
      status.textContent = 'Camera preview unavailable';
    };
    media.onerror = unavailable;
    cameraBox.append(media);
    deadline = window.setTimeout(unavailable, 5000);
    media.src = feed;
  }

  return {
    mount() { document.body.append(section); },
    setOpacity(value) { section.style.opacity = String(value); },
    show() {
      if (!section.hidden) return;
      returnFocus = document.activeElement;
      wasInert = app.inert;
      app.inert = true;
      section.hidden = false;
      if (!qrReady) {
        qrReady = true;
        QRCode.toCanvas(qr, demoVideo ?? HANDOFF, { width: 144, margin: 4 }, (error) => {
          if (!error) return;
          qr.hidden = true;
          caption.textContent = demoVideo ?? 'deploy/raspberry_pi/README.md · report/main.tex';
        });
      }
      showPreview();
      close.focus({ preventScroll: true });
    },
    hide() {
      if (section.hidden) return;
      const wasFocused = section.contains(document.activeElement);
      section.hidden = true;
      app.inert = wasInert;
      stopPreview();
      if (wasFocused && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      returnFocus = null;
    },
    dispose() {
      if (!section.hidden) app.inert = wasInert;
      stopPreview();
      section.remove();
    },
  };
}
