import * as THREE from 'three';
import { createStaticCanvasMaterial } from './shaders.js';
import { createCanvasTexture, createCardboardEdgeTexture } from './textures.js';

export function createPaperCutout(drawCanvasFn, w, h, {
  thickness = 0.032,
  canvasW = 1024,
  canvasH = 768,
  anisotropy = 4,
  doubleSided = false,
  backDrawFn = null,
  edgeColor = '#D4B98C',
} = {}) {
  const front = createCanvasTexture(canvasW, canvasH, drawCanvasFn, { anisotropy });
  const back = backDrawFn ? createCanvasTexture(canvasW, canvasH, backDrawFn, { anisotropy }) : null;
  const edgeTexture = createCardboardEdgeTexture();
  edgeTexture.anisotropy = anisotropy;

  const side = doubleSided ? THREE.DoubleSide : THREE.FrontSide;
  const frontMaterial = createStaticCanvasMaterial(front.texture, { transparent: false, side });
  const backMaterial = new THREE.MeshBasicMaterial({
    map: back?.texture ?? null,
    color: back ? '#FFFFFF' : edgeColor,
    toneMapped: false,
    side,
  });
  const edgeMaterial = new THREE.MeshBasicMaterial({ map: edgeTexture, color: edgeColor, toneMapped: false });

  const geometry = new THREE.BoxGeometry(w, h, Math.max(0.025, thickness));
  const uv = geometry.getAttribute('uv');
  const normals = geometry.getAttribute('normal');
  // BoxGeometry maps the left and right edges with U running across the thickness.
  // Swap axes there so the cardboard flutes run along all four edges.
  for (let i = 0; i < uv.count; i += 1) {
    if (normals.getX(i) !== 0) uv.setXY(i, uv.getY(i), uv.getX(i));
  }

  const mesh = new THREE.Mesh(geometry, [
    edgeMaterial, edgeMaterial, edgeMaterial, edgeMaterial, frontMaterial, backMaterial,
  ]);
  mesh.position.y = h / 2;

  const hingePivot = new THREE.Group();
  hingePivot.add(mesh);
  const springState = { angle: 0, velocity: 0 };
  let disposed = false;

  return {
    group: hingePivot,
    mesh,
    frontTexture: front.texture,
    backTexture: back?.texture ?? null,
    redrawFront: front.redraw,
    springState,
    setHingeAngle(rad) {
      hingePivot.rotation.x = rad;
      springState.angle = rad;
      springState.velocity = 0;
    },
    springTo(targetAngle, dt, stiffness = 200, damping = 15) {
      let angle = hingePivot.rotation.x;
      if (!(dt > 0)) return angle;
      let velocity = springState.velocity;

      // Small integration steps keep the spring stable across slow frames.
      const elapsed = Math.min(dt, 0.1);
      const steps = Math.ceil(elapsed * 120);
      const step = elapsed / steps;
      for (let i = 0; i < steps; i += 1) {
        velocity += ((targetAngle - angle) * stiffness - velocity * damping) * step;
        angle += velocity * step;
      }

      hingePivot.rotation.x = angle;
      springState.angle = angle;
      springState.velocity = velocity;
      return angle;
    },
    dispose() {
      if (disposed) return;
      disposed = true;

      hingePivot.removeFromParent();
      geometry.dispose();
      frontMaterial.dispose();
      backMaterial.dispose();
      edgeMaterial.dispose();
      front.texture.dispose();
      back?.texture.dispose();
      edgeTexture.dispose();
    },
  };
}
