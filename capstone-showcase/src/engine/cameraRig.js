import * as THREE from 'three';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.fromPos = new THREE.Vector3(0, 2.1, 9.2);
    this.toPos = new THREE.Vector3(0, 2.1, 9.2);
    this.fromTarget = new THREE.Vector3(0, 1.4, 0);
    this.toTarget = new THREE.Vector3(0, 1.4, 0);
    this.fromFov = 42;
    this.toFov = 42;

    this.tweenElapsed = 1;
    this.tweenDuration = 1;
    this.activePos = this.toPos.clone();
    this.activeTarget = this.toTarget.clone();

    this.pointerNDC = new THREE.Vector2(0, 0);
    this.smoothPointer = new THREE.Vector2(0, 0);
    this.parallaxScale = 1.0;

    // Reusable scratch vectors to avoid per-frame GC allocations
    this._offset = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._right = new THREE.Vector3();
    this._finalPos = new THREE.Vector3();
  }

  setPointer(ndcX, ndcY) {
    this.pointerNDC.set(
      THREE.MathUtils.clamp(ndcX, -1, 1),
      THREE.MathUtils.clamp(ndcY, -1, 1)
    );
  }

  setStoryPoint({ pos, target, fov = 42, duration = 1.05, instant = false, parallaxScale = 1.0 }) {
    this.parallaxScale = parallaxScale;
    if (instant || duration <= 0) {
      this.toPos.set(pos[0], pos[1], pos[2]);
      this.toTarget.set(target[0], target[1], target[2]);
      this.fromPos.copy(this.toPos);
      this.fromTarget.copy(this.toTarget);
      this.activePos.copy(this.toPos);
      this.activeTarget.copy(this.toTarget);
      this.fromFov = fov;
      this.toFov = fov;
      this.tweenDuration = 1;
      this.tweenElapsed = 1;
      if (Math.abs(this.camera.fov - fov) > 0.01) {
        this.camera.fov = fov;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    this.fromPos.copy(this.activePos);
    this.fromTarget.copy(this.activeTarget);
    this.fromFov = this.camera.fov;
    this.toPos.set(pos[0], pos[1], pos[2]);
    this.toTarget.set(target[0], target[1], target[2]);
    this.toFov = fov;
    this.tweenDuration = Math.max(0.05, duration);
    this.tweenElapsed = 0;
  }

  isTweening() {
    return this.tweenElapsed < this.tweenDuration;
  }

  update(dt) {
    if (this.tweenElapsed < this.tweenDuration) {
      this.tweenElapsed = Math.min(this.tweenDuration, this.tweenElapsed + dt);
      const u = easeInOutCubic(this.tweenElapsed / this.tweenDuration);
      this.activePos.lerpVectors(this.fromPos, this.toPos, u);
      this.activeTarget.lerpVectors(this.fromTarget, this.toTarget, u);
      const newFov = THREE.MathUtils.lerp(this.fromFov, this.toFov, u);
      if (Math.abs(newFov - this.camera.fov) > 0.01) {
        this.camera.fov = newFov;
        this.camera.updateProjectionMatrix();
      }
    } else {
      this.activePos.copy(this.toPos);
      this.activeTarget.copy(this.toTarget);
    }

    const damp = 1 - Math.exp(-8 * dt);
    this.smoothPointer.lerp(this.pointerNDC, damp);

    const yaw = -this.smoothPointer.x * THREE.MathUtils.degToRad(3.6) * this.parallaxScale;
    const pitch = this.smoothPointer.y * THREE.MathUtils.degToRad(1.9) * this.parallaxScale;

    this._offset.subVectors(this.activePos, this.activeTarget);
    this._offset.applyAxisAngle(this._up, yaw);
    this._right.crossVectors(this._up, this._offset).normalize();
    if (this._right.lengthSq() > 0.0001) {
      this._offset.applyAxisAngle(this._right, pitch);
    }

    this._finalPos.addVectors(this.activeTarget, this._offset);
    this.camera.position.copy(this._finalPos);
    this.camera.lookAt(this.activeTarget);
  }
}
