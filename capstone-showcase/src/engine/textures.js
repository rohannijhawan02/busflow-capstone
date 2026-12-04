import * as THREE from 'three';
import rough from 'roughjs';
import QRCode from 'qrcode';
import { captureImage } from './captureImages.js';

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function createCanvasTexture(width, height, drawFn, { anisotropy = 4, srgb = true } = {}) {
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const rc = rough.canvas(canvas);

  function draw() {
    ctx.save();
    try {
      ctx.clearRect(0, 0, width, height);
      ctx.beginPath();
      drawFn(ctx, width, height, rc);
    } finally {
      ctx.restore();
    }
  }

  draw();
  const texture = new THREE.CanvasTexture(canvas);
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;

  return {
    texture,
    canvas,
    ctx,
    redraw() {
      draw();
      texture.needsUpdate = true;
    },
  };
}

export function drawPencilCard(ctx, w, h, rc, {
  fill = '#FAF6EE', border = '#222222', accent = '#00B4D8', tape = true,
} = {}) {
  const unit = Math.min(w, h) / 100;
  const inset = 3 * unit;

  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(0, 0, w, h);
  rc.rectangle(inset, inset, w - 2 * inset, h - 2 * inset, {
    seed: 29, stroke: border, strokeWidth: 0.36 * unit, roughness: 0.85,
  });
  rc.line(8 * unit, 8 * unit, 23 * unit, 8 * unit, {
    seed: 31, stroke: accent, strokeWidth: 0.7 * unit, roughness: 0.65,
  });

  if (tape) {
    const corners = [[6 * unit, 4 * unit, -0.35], [w - 6 * unit, h - 4 * unit, -0.35]];
    for (const [x, y, angle] of corners) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      rc.polygon([
        [-6 * unit, -2 * unit], [6 * unit, -2.2 * unit], [5.5 * unit, -0.8 * unit],
        [6 * unit, 2 * unit], [-6 * unit, 2.2 * unit], [-5.5 * unit, 0.6 * unit],
      ], {
        seed: 37, fill: '#EBD8A7', fillStyle: 'solid', stroke: '#AB8D5E',
        strokeWidth: 0.16 * unit, roughness: 0.6,
      });
      ctx.restore();
    }
  }
  ctx.restore();
}

export function createCardboardEdgeTexture() {
  const { texture } = createCanvasTexture(256, 64, (ctx, w, h) => {
    const kraft = ctx.createLinearGradient(0, 0, 0, h);
    kraft.addColorStop(0, '#EEDBB8');
    kraft.addColorStop(0.5, '#C4A171');
    kraft.addColorStop(1, '#E7CDA3');
    ctx.fillStyle = kraft;
    ctx.fillRect(0, 0, w, h);

    // The flutes repeat horizontally between the two outer liners.
    ctx.beginPath();
    for (let x = 0; x <= w; x += 1) {
      const y = h * (0.5 - 0.29 * Math.cos(x * Math.PI / 8));
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#8F6742';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#E2BF91';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#AC8254';
    ctx.fillRect(0, 0, w, 3);
    ctx.fillRect(0, h - 3, w, 3);
  });
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function createCrayonHatchTexture(baseHex, strokeHex) {
  const { texture } = createCanvasTexture(256, 256, (ctx, w, h, rc) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    ctx.globalAlpha = 0.25;
    rc.rectangle(-5, -5, w + 10, h + 10, {
      seed: 43, fill: strokeHex, fillStyle: 'cross-hatch', stroke: 'none',
      hachureAngle: -36, hachureGap: 6, fillWeight: 1.1, roughness: 1.8,
    });

    // A fixed grain pattern keeps the texture consistent between captures.
    ctx.fillStyle = strokeHex;
    ctx.globalAlpha = 0.13;
    let seed = 47;
    for (let i = 0; i < 800; i += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      ctx.fillRect((seed >>> 8) % w, (seed >>> 20) % h, 1 + seed % 3, 1);
    }
  });
  return texture;
}

export function loadAssetTexture(url, { width = 960, height = 600, anisotropy = 4, fallbackTitle = 'Asset Preview', contain = false, bg = '#FAF6EE' } = {}) {
  const { texture, canvas, ctx } = createCanvasTexture(width, height, (c, w, h, rc) => {
    c.fillStyle = '#112B3F';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#20465D';
    c.lineWidth = 1;
    c.beginPath();
    for (let x = 0; x < w; x += 24) {
      c.moveTo(x, 0);
      c.lineTo(x, h);
    }
    for (let y = 0; y < h; y += 24) {
      c.moveTo(0, y);
      c.lineTo(w, y);
    }
    c.stroke();

    const ink = { seed: 53, stroke: '#73D7ED', strokeWidth: 2, roughness: 0.7 };
    rc.rectangle(42, 42, w - 84, h - 84, ink);
    rc.rectangle(w / 2 - 96, 136, 192, 124, ink);
    rc.circle(w / 2 + 51, 168, 22, ink);
    rc.linearPath([[w / 2 - 95, 229], [w / 2 - 33, 179], [w / 2 + 18, 222],
      [w / 2 + 48, 200], [w / 2 + 96, 236]], ink);

    c.textAlign = 'center';
    c.fillStyle = '#E8F9FC';
    c.font = '600 48px system-ui';
    c.fillText(fallbackTitle, w / 2, 347, w - 140);
    c.fillStyle = '#A0CDDA';
    c.font = '24px monospace';
    c.fillText('Preview placeholder', w / 2, 394);
  }, { anisotropy });

  if (!url) return texture;

  const drawImage = (image) => {
    if (!image.naturalWidth || !image.naturalHeight) return;
    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (contain) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const scale = Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
      const dw = image.naturalWidth * scale;
      const dh = image.naturalHeight * scale;
      ctx.drawImage(image, (canvas.width - dw) * 0.5, (canvas.height - dh) * 0.5, dw, dh);
    } else {
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    }
    ctx.restore();
    texture.needsUpdate = true;
  };
  const decoded = captureImage(url);
  if (decoded) drawImage(decoded);
  else {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    texture.addEventListener('dispose', () => { image.onload = null; });
    image.onload = () => drawImage(image);
    image.src = url;
  }
  return texture;
}

export function createQRCodeTexture(url, size = 256, anisotropy = 4) {
  const { texture, canvas, ctx } = createCanvasTexture(size, size, (context, w, h) => {
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, w, h);
  }, { anisotropy });
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;

  QRCode.toCanvas(canvas, url, { width: size, margin: 4 }, (error) => {
    if (error) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#222222';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${Math.max(10, Math.round(size / 12))}px system-ui`;
      ctx.fillText('QR code unavailable', size / 2, size / 2, size * 0.9);
    }
    texture.needsUpdate = true;
  });
  return texture;
}
