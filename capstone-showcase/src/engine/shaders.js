import * as THREE from 'three';

export function createBoilingOutlineMaterial({
  color = 0x222222, thickness = 0.025, amplitude = 0.015, side = THREE.BackSide,
} = {}) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: {
      uTime: { value: 0 },
      uThickness: { value: thickness },
      uAmplitude: { value: amplitude },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uThickness;
      uniform float uAmplitude;
      float hash3(vec3 p) {
        p = fract(p * vec3(0.1031, 0.1030, 0.0973));
        p += dot(p, p.yxz + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      void main() {
        float boilStep = floor(uTime * 8.0);
        vec3 displaced = position + normal * (uThickness + hash3(position + boilStep) * uAmplitude);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function createBoilingCrayonMaterial({
  map = null, color = 0xffffff, uvJitter = 0.004, side = THREE.FrontSide,
  transparent = false, opacity = 1.0,
} = {}) {
  return new THREE.ShaderMaterial({
    side, transparent, depthWrite: !transparent,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uMap: { value: map },
      uHasMap: { value: map ? 1 : 0 },
      uUvJitter: { value: uvJitter },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      uniform sampler2D uMap;
      uniform float uHasMap;
      uniform float uUvJitter;
      uniform float uOpacity;
      varying vec2 vUv;
      vec2 hash2(vec2 p) {
        vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
        q += dot(q, q.yzx + 33.33);
        return fract((q.xx + q.yz) * q.zy);
      }
      void main() {
        float boilStep = floor(uTime * 8.0);
        vec2 offset = (hash2(floor(vUv * 8.0) + boilStep) - 0.5) * uUvJitter;
        vec4 pigment = vec4(uColor, uOpacity);
        if (uHasMap > 0.5) pigment *= texture2D(uMap, vUv + offset);
        gl_FragColor = pigment;
        #include <colorspace_fragment>
      }`,
  });
}

export function createStaticCanvasMaterial(texture, {
  transparent = true, side = THREE.FrontSide, opacity = 1.0,
} = {}) {
  return new THREE.MeshBasicMaterial({ map: texture, transparent, side, opacity, toneMapped: false });
}

export function createPaperGroundMesh(width = 140, height = 140) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(256, 256);
  let seed = 314159;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const tooth = (seed >>> 28) - 7;
    image.data[i] = 250 + tooth;
    image.data[i + 1] = 246 + tooth;
    image.data[i + 2] = 238 + tooth;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(width / 5, height / 5);
  map.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map,
      color: '#FAF6EE',
      toneMapped: false,
    }),
  );
  mesh.name = 'paperGround';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.02;
  mesh.receiveShadow = true;
  return mesh;
}

export function updateShaderTime(root, boilTime) {
  const time = boilTime % 3600.0;
  function update(material) {
    if (material?.uniforms?.uTime) material.uniforms.uTime.value = time;
  }
  root.traverse(({ material }) => {
    if (Array.isArray(material)) material.forEach(update);
    else update(material);
  });
}
