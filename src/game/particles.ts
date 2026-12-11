import * as THREE from "three";

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _tmpQ = new THREE.Quaternion();

/** Writes (linear rgb * alpha) into an instanceColor buffer. */
function writeColor(
  arr: Float32Array,
  i: number,
  hex: number,
  alpha: number,
  tint = 1,
) {
  _c.setHex(hex, THREE.SRGBColorSpace);
  const a = alpha * tint;
  arr[i * 3 + 0] = _c.r * a;
  arr[i * 3 + 1] = _c.g * a;
  arr[i * 3 + 2] = _c.b * a;
}

/** Collapses an instance so it renders nothing (safely, whole 3x3 + position). */
function park(arr: Float32Array, i: number) {
  const o = i * 16;
  for (let k = 0; k < 12; k++) arr[o + k] = 0;
  arr[o + 12] = 1e6;
  arr[o + 13] = 1e6;
  arr[o + 14] = 1e6;
  arr[o + 15] = 1;
}

/**
 * Fire-and-forget billboard particles (sparks, embers, dust, debris, blood)
 * in ONE InstancedMesh → a single draw call no matter the count.
 * Additive blending with color-as-alpha gives free per-particle fading.
 */
export class Particles {
  mesh: THREE.InstancedMesh;
  private cap: number;
  private px: Float32Array;
  private py: Float32Array;
  private pz: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private vz: Float32Array;
  private life: Float32Array;
  private maxLife: Float32Array;
  private s0: Float32Array;
  private s1: Float32Array;
  private col: Float32Array;
  private grav: Float32Array;
  private drag: Float32Array;
  private spin: Float32Array;
  private rot: Float32Array;
  private dummy = new THREE.Object3D();
  private colors: Float32Array;
  private cursor = 0;
  private parked: Uint8Array;
  active = 0;

  constructor(scene: THREE.Scene, cap = 900) {
    this.cap = cap;
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(cap * 3),
      3,
    );
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.colors = this.mesh.instanceColor.array as Float32Array;
    scene.add(this.mesh);

    const f = () => new Float32Array(cap);
    this.px = f();
    this.py = f();
    this.pz = f();
    this.vx = f();
    this.vy = f();
    this.vz = f();
    this.life = f();
    this.maxLife = f();
    this.s0 = f();
    this.s1 = f();
    this.col = f();
    this.grav = f();
    this.drag = f();
    this.spin = f();
    this.rot = f();
    this.parked = new Uint8Array(cap);
  }

  spawn(o: {
    x: number;
    y: number;
    z: number;
    count?: number;
    color: number;
    speed?: number;
    spread?: number;
    size?: number;
    sizeEnd?: number;
    life?: number;
    lifeVar?: number;
    gravity?: number;
    drag?: number;
    dir?: THREE.Vector3;
    dirWeight?: number;
  }) {
    const n = o.count ?? 1;
    const speed = o.speed ?? 6;
    const spread = o.spread ?? 1;
    const size = o.size ?? 0.3;
    const sizeEnd = o.sizeEnd ?? 0.02;
    const life = o.life ?? 0.5;
    const dw = o.dirWeight ?? 0;
    for (let k = 0; k < n; k++) {
      const i = this.cursor;
      this.cursor = (this.cursor + 1) % this.cap;
      const d = o.dir;
      const rx = (Math.random() * 2 - 1) * spread;
      const ry = (Math.random() * 2 - 1) * spread * 0.6;
      const rz = (Math.random() * 2 - 1) * spread;
      const jx = d ? d.x * dw + rx : rx;
      const jy = d ? d.y * dw + ry : ry;
      const jz = d ? d.z * dw + rz : rz;
      const l = Math.hypot(jx, jy, jz) || 1;
      const sp = speed * (0.55 + Math.random() * 0.75);
      this.px[i] = o.x;
      this.py[i] = o.y;
      this.pz[i] = o.z;
      this.vx[i] = (jx / l) * sp;
      this.vy[i] = (jy / l) * sp;
      this.vz[i] = (jz / l) * sp;
      const lv = life * (1 + (Math.random() * 2 - 1) * (o.lifeVar ?? 0.35));
      this.life[i] = lv;
      this.maxLife[i] = lv;
      this.s0[i] = size * (0.7 + Math.random() * 0.6);
      this.s1[i] = sizeEnd;
      this.col[i] = o.color;
      this.grav[i] = o.gravity ?? -9;
      this.drag[i] = o.drag ?? 2.6;
      this.spin[i] = (Math.random() * 2 - 1) * 5;
      this.rot[i] = Math.random() * Math.PI;
    }
  }

  update(dt: number, camQ: THREE.Quaternion) {
    const arr = this.mesh.instanceMatrix.array as Float32Array;
    const col = this.colors;
    let active = 0;
    const d = this.dummy;
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) {
        if (!this.parked[i]) {
          park(arr, i);
          this.parked[i] = 1;
        }
        continue;
      }
      this.parked[i] = 0;
      active++;
      this.life[i] -= dt;
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      const dr = Math.exp(-this.drag[i] * dt);
      this.vx[i] *= dr;
      this.vz[i] *= dr;
      this.vy[i] = this.vy[i] * dr + this.grav[i] * dt;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      if (this.py[i] < 0.04) {
        this.py[i] = 0.04;
        this.vy[i] *= -0.34;
        this.vx[i] *= 0.55;
        this.vz[i] *= 0.55;
      }
      this.rot[i] += this.spin[i] * dt;

      const size = this.s1[i] + (this.s0[i] - this.s1[i]) * t;
      d.position.set(this.px[i], this.py[i], this.pz[i]);
      _tmpQ.setFromAxisAngle(_zAxis, this.rot[i]);
      d.quaternion.copy(camQ).multiply(_tmpQ);
      d.scale.set(size, size, size);
      d.updateMatrix();
      this.mesh.setMatrixAt(i, d.matrix);
      const fade = Math.min(1, t / 0.8);
      writeColor(col, i, this.col[i], fade * fade);
    }
    this.active = active;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** Auto-fading glowing beams: weapon tracers, rail streaks, muzzle lashes. */
export class BeamPool {
  mesh: THREE.InstancedMesh;
  private cap: number;
  private cursor = 0;
  private life: Float32Array;
  private maxLife: Float32Array;
  private colors: Float32Array;
  private colHex: Float32Array;
  private len: Float32Array;
  private thick: Float32Array;
  private pos: Float32Array;
  private dir: Float32Array;
  private parked: Uint8Array;

  constructor(scene: THREE.Scene, cap = 96) {
    this.cap = cap;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(cap * 3),
      3,
    );
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.colors = this.mesh.instanceColor.array as Float32Array;
    scene.add(this.mesh);
    this.life = new Float32Array(cap);
    this.maxLife = new Float32Array(cap);
    this.colHex = new Float32Array(cap);
    this.len = new Float32Array(cap);
    this.thick = new Float32Array(cap);
    this.pos = new Float32Array(cap * 3);
    this.dir = new Float32Array(cap * 3);
    this.parked = new Uint8Array(cap);
  }

  spawn(
    pos: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    color: number,
    life = 0.09,
    thickness = 0.07,
  ) {
    const i = this.cursor;
    this.cursor = (this.cursor + 1) % this.cap;
    this.pos[i * 3] = pos.x;
    this.pos[i * 3 + 1] = pos.y;
    this.pos[i * 3 + 2] = pos.z;
    this.dir[i * 3] = dir.x;
    this.dir[i * 3 + 1] = dir.y;
    this.dir[i * 3 + 2] = dir.z;
    this.len[i] = length;
    this.thick[i] = thickness;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.colHex[i] = color;
    writeColor(this.colors, i, color, 1);
  }

  update(dt: number) {
    const arr = this.mesh.instanceMatrix.array as Float32Array;
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) {
        if (!this.parked[i]) {
          park(arr, i);
          this.parked[i] = 1;
        }
        continue;
      }
      this.parked[i] = 0;
      this.life[i] -= dt;
      const t = Math.max(0, this.life[i] / this.maxLife[i]);
      _v
        .set(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2])
        .addScaledVector(
          _s.set(this.dir[i * 3], this.dir[i * 3 + 1], this.dir[i * 3 + 2]),
          this.len[i] * 0.5,
        );
      _s.set(this.dir[i * 3], this.dir[i * 3 + 1], this.dir[i * 3 + 2]);
      if (_s.lengthSq() < 1e-6) _s.set(0, 0, 1);
      _q.setFromUnitVectors(_zAxis, _s.normalize());
      const th = this.thick[i] * (0.3 + 0.7 * t);
      _m.compose(
        _v,
        _q,
        _s.set(th, th, this.len[i] * (0.5 + 0.5 * t)),
      );
      this.mesh.setMatrixAt(i, _m);
      writeColor(this.colors, i, this.colHex[i], t * t);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** Engine-driven instanced beams used for enemy projectiles (logic-owned). */
export class DynamicBeams {
  mesh: THREE.InstancedMesh;
  private colors: Float32Array;
  private cap: number;
  constructor(scene: THREE.Scene, cap = 160) {
    this.cap = cap;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array(cap * 3),
      3,
    );
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.colors = this.mesh.instanceColor.array as Float32Array;
    scene.add(this.mesh);
  }

  set(
    i: number,
    pos: THREE.Vector3,
    dir: THREE.Vector3,
    length: number,
    thickness: number,
    color: number,
    alpha: number,
  ) {
    if (i >= this.cap) return;
    _v.copy(pos).addScaledVector(dir, length * 0.5);
    _q.setFromUnitVectors(_zAxis, dir);
    _m.compose(_v, _q, _s.set(thickness, thickness, length));
    this.mesh.setMatrixAt(i, _m);
    writeColor(this.colors, i, color, alpha);
  }

  hideFrom(i: number) {
    const arr = this.mesh.instanceMatrix.array as Float32Array;
    for (let k = Math.max(0, i); k < this.cap; k++) park(arr, k);
  }

  flush() {
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
