import * as THREE from 'three';
import { projectData } from '../data/projectData.js';
import { createPaperCutout } from '../engine/paperCutout.js';
import { createCanvasTexture, drawPencilCard, loadAssetTexture } from '../engine/textures.js';

const { meta } = projectData;
const busX = 1670;
const busY = 853;
const maxShake = 8;

function drawClipartBus(ctx, offsetX = 0) {
  const x = busX + offsetX;

  ctx.fillStyle = '#888888';
  ctx.fillRect(x, busY, 132, 52);
  ctx.fillStyle = '#D8D8D8';
  for (let i = 0; i < 4; i += 1) {
    ctx.fillRect(x + 8 + i * 31, busY + 7, 24, 20);
  }

  ctx.fillStyle = '#595959';
  ctx.beginPath();
  ctx.arc(x + 24, busY + 52, 11, 0, Math.PI * 2);
  ctx.moveTo(x + 119, busY + 52);
  ctx.arc(x + 108, busY + 52, 11, 0, Math.PI * 2);
  ctx.fill();
}

/** Returns a CanvasTexture with a pixel-offset setter for the pre-tear bus shake. */
export function createBoring2009Texture(anisotropy = 4) {
  const { texture, ctx } = createCanvasTexture(1920, 1080, (c, w, h) => {
    c.fillStyle = '#FFFFFF';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#2B579A';
    c.fillRect(0, 0, w, 104);
    c.fillStyle = '#E1E1E1';
    c.fillRect(0, h - 62, w, 62);

    const titleLines = meta.title.split(' Occupancy ');
    c.fillStyle = '#252525';
    c.font = 'bold 68px "Times New Roman", serif';
    c.fillText(titleLines[0], 116, 246);
    c.fillText(`Occupancy ${titleLines[1]}`, 116, 325);

    c.fillStyle = '#666666';
    c.font = '42px Arial, sans-serif';
    const agenda = ['Problem Statement', 'Literature Survey', 'Proposed Architecture',
      'Implementation & Results', 'Conclusion'];
    agenda.forEach((item, i) => c.fillText(`• ${item}`, 144, 462 + i * 80));

    drawClipartBus(c);
    c.font = '26px Arial, sans-serif';
    c.fillStyle = '#555555';
    c.fillText('Slide 1 of 17', 116, 1057);
    c.textAlign = 'right';
    const university = meta.university.replace(', Patiala', '').replace(' and ', ' & ');
    c.fillText(`${university} · ${meta.cpgGroup}`, w - 116, 1057);
    c.fillStyle = '#787878';
    c.fillText('Press the right arrow to continue', w - 116, 980);
  }, { anisotropy });

  let clipartOffset = 0;
  texture.setClipartShake = (offsetX) => {
    if (!Number.isFinite(offsetX)) return;
    const nextOffset = Math.round(THREE.MathUtils.clamp(offsetX, -maxShake, maxShake));
    if (nextOffset === clipartOffset) return;

    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(busX - maxShake - 1, busY - 1, 134 + 2 * maxShake, 65);
    drawClipartBus(ctx, nextOffset);
    ctx.restore();
    clipartOffset = nextOffset;
    texture.needsUpdate = true;
  };

  return texture;
}

const cardWidth = 4.9;
const cardHeight = 3.6;
const cardThickness = 0.036;
const canvasW = 1280;
const canvasH = 940;
const crestX = 1092;
const crestY = 178;
const margin = 90;
const team = ['yash', 'manthan', 'rohan', 'piyush'].map(
  (id) => projectData.team.find((member) => member.id === id),
);

function drawTitleCard(ctx, w, h, rc, highlightProgress) {
  drawPencilCard(ctx, w, h, rc, { fill: '#EFE1C8', border: '#68543D', accent: '#00B4D8' });

  // The plane sits over this paper mount in the same canvas-relative position.
  rc.rectangle(crestX - 104, crestY - 96, 208, 192, {
    seed: 71, fill: '#FAF6EE', fillStyle: 'solid', stroke: '#927E60', strokeWidth: 2, roughness: 0.65,
  });

  const hud = '[ YOLOv8n ONNX · DUAL KALMAN ETA · 3-ROLE BUSFLOW ]';
  ctx.font = '600 27px "JetBrains Mono", monospace';
  ctx.beginPath();
  ctx.roundRect(margin, 89, ctx.measureText(hud).width + 44, 52, 26);
  ctx.fillStyle = '#9DEAF1';
  ctx.fill();
  ctx.fillStyle = '#164756';
  ctx.fillText(hud, margin + 22, 124);

  ctx.font = '700 154px "Caveat", "Segoe Print", "Comic Sans MS", cursive';
  const highlightWidth = ctx.measureText(meta.shortTitle).width + 20;
  if (highlightProgress > 0) {
    const left = margin - 6;
    const right = left + highlightWidth;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 3, 270, (highlightWidth + 6) * highlightProgress, 54);
    ctx.clip();
    rc.polygon([[left, 291], [right - 6, 282], [right, 305], [left + 8, 313]], {
      seed: 73, fill: '#F4C430', fillStyle: 'solid', stroke: 'none', roughness: 0.9,
    });
    ctx.restore();
  }
  ctx.fillStyle = '#252522';
  ctx.fillText(meta.shortTitle, margin, 290);

  const [titleStart, titleEnd] = meta.title.split(' Occupancy ');
  ctx.font = '58px "Patrick Hand", "Segoe Print", "Comic Sans MS", cursive';
  ctx.fillText(titleStart, margin, 400, w - 2 * margin);
  ctx.fillText(`Occupancy ${titleEnd}`, margin, 468, w - 2 * margin);

  const ruling = { seed: 79, stroke: '#BAA27D', strokeWidth: 2, roughness: 0.65 };
  rc.line(margin, 522, w - margin, 522, ruling);
  rc.line(margin, 746, w - margin, 746, ruling);

  ctx.font = '600 27px "JetBrains Mono", monospace';
  ctx.fillStyle = '#285360';
  ctx.fillText('Team Members', margin, 571);
  ctx.font = '600 37px Inter, Arial, sans-serif';
  ctx.fillStyle = '#252522';
  team.forEach(({ name, rollNo }, i) => {
    const x = margin + (i % 2) * 555;
    const y = 630 + Math.floor(i / 2) * 66;
    ctx.fillText(`${name} (${rollNo})`, x, y, 524);
  });

  ctx.font = '600 29px Inter, Arial, sans-serif';
  ctx.fillText(`Mentor: ${meta.mentor} · Co-Mentor: ${meta.coMentor}`, margin, 807, w - 2 * margin);
  ctx.font = '500 25px "JetBrains Mono", monospace';
  ctx.fillStyle = '#4E4639';
  const courseCode = meta.course.split(' ')[0];
  ctx.fillText(meta.university, margin, 852, w - 2 * margin);
  ctx.fillText(`${meta.cpgGroup} · ${courseCode} · CSED · ${meta.date}`, margin, 886, w - 2 * margin);
}

export function createSlide01TitleCard(anisotropy = 4) {
  let highlight = 0;
  let disposed = false;
  const cutout = createPaperCutout(
    (ctx, w, h, rc) => drawTitleCard(ctx, w, h, rc, highlight),
    cardWidth, cardHeight,
    { thickness: cardThickness, canvasW, canvasH, anisotropy },
  );

  cutout.group.position.set(2.15, 0, -0.35);
  cutout.group.rotation.y = -0.14;
  cutout.group.rotation.z = -0.025;

  const crestTexture = loadAssetTexture(projectData.assets.tietLogo, {
    width: 512,
    height: 468,
    anisotropy,
    contain: true,
    bg: '#FAF6EE',
    fallbackTitle: 'TIET',
  });
  const crest = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.62),
    new THREE.MeshBasicMaterial({ map: crestTexture, transparent: true, toneMapped: false }),
  );
  crest.position.set(
    (crestX / canvasW - 0.5) * cardWidth,
    (0.5 - crestY / canvasH) * cardHeight,
    cardThickness / 2 + 0.028,
  );
  cutout.mesh.add(crest);

  function setHighlightProgress(progress) {
    if (disposed || highlight === 1 || !Number.isFinite(progress)) return;
    const next = THREE.MathUtils.clamp(progress, 0, 1);
    if (next !== 1 && Math.abs(next - highlight) <= 0.05) return;
    highlight = next;
    cutout.redrawFront();
  }

  return {
    group: cutout.group,
    cutout,
    setHighlightProgress,
    update(_dt, highlightProgress) {
      setHighlightProgress(highlightProgress);
    },
    reset() {
      if (disposed || highlight === 0) return;
      highlight = 0;
      cutout.redrawFront();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      crest.removeFromParent();
      crest.geometry.dispose();
      crest.material.dispose();
      crestTexture.dispose();
      cutout.dispose();
    },
  };
}
