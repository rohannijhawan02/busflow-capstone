import * as THREE from 'three';

const TRAVEL_SECONDS = 0.58;
const VIEWPORT_FIT = 0.82;
const FOCUS_DEPTH = 1.8;

export class BoardFocus {
  constructor(camera) {
    this.camera = camera;
    this.local = new THREE.Matrix4();
    this.target = new THREE.Matrix4();
    this.inverseParent = new THREE.Matrix4();
    this.position = new THREE.Vector3();
    this.orientation = new THREE.Quaternion();
    this.scale = new THREE.Vector3();
    this.targetPosition = new THREE.Vector3();
    this.targetOrientation = new THREE.Quaternion();
    this.targetScale = new THREE.Vector3();
    this.mesh = null;
    this.progress = 0;
    this.returning = false;
    this.returnQueued = false;
    this.dimensions = new THREE.Vector3();
    this.size = new THREE.Vector2();
  }

  open(mesh) {
    mesh.geometry.computeBoundingBox();
    mesh.geometry.boundingBox.getSize(this.dimensions);
    this.mesh = mesh;
    this.progress = 0;
    this.returning = false;
    this.returnQueued = false;
  }

  restore() {
    if (this.mesh && this.progress > 0) {
      this.local.decompose(this.mesh.position, this.mesh.quaternion, this.mesh.scale);
    }
  }

  clear() {
    this.restore();
    this.mesh = null;
    this.progress = 0;
    this.returning = false;
    this.returnQueued = false;
  }

  update(dt) {
    const mesh = this.mesh;
    if (!mesh?.parent) return false;
    this.progress = THREE.MathUtils.clamp(
      this.progress + dt / TRAVEL_SECONDS * (this.returning ? -1 : 1), 0, 1
    );
    if (this.returning && this.progress === 0) {
      this.clear();
      return true;
    }
    if (this.progress === 0) return false;

    // Blend from the board's live hinge pose. Restore before each slide update.
    mesh.updateWorldMatrix(true, false);
    this.local.copy(mesh.matrix);
    mesh.matrixWorld.decompose(this.position, this.orientation, this.scale);
    this.camera.updateWorldMatrix(true, false);
    this.camera.getViewSize(FOCUS_DEPTH, this.size);
    const fit = VIEWPORT_FIT * Math.min(
      this.size.x / this.dimensions.x, this.size.y / this.dimensions.y
    );
    this.targetScale.setScalar(fit);
    this.targetPosition.set(0, 0, -FOCUS_DEPTH).applyMatrix4(this.camera.matrixWorld);
    this.camera.getWorldQuaternion(this.targetOrientation);
    const t = THREE.MathUtils.smootherstep(this.progress, 0, 1);
    this.target.compose(
      this.position.lerp(this.targetPosition, t),
      this.orientation.slerp(this.targetOrientation, t),
      this.scale.lerp(this.targetScale, t)
    );
    this.inverseParent.copy(mesh.parent.matrixWorld).invert();
    this.target.premultiply(this.inverseParent).decompose(mesh.position, mesh.quaternion, mesh.scale);
    if (this.progress === 1 && this.returnQueued) this.returning = true;
    return false;
  }
}
