import * as THREE from "three";

export interface Collider {
  /** circle (rocks/trees) or box (walls) */
  kind: 0 | 1;
  x: number;
  z: number;
  /** circle radius */
  r: number;
  /** box half extents */
  hx: number;
  hz: number;
  h: number;
}

export interface WorldRefs {
  colliders: Collider[];
  storm: StormWall;
  update: (dt: number, playerPos: THREE.Vector3) => void;
  sun: THREE.DirectionalLight;
  dispose: () => void;
}

/* ------------------------- procedural textures ------------------------- */

function makeSandTextures(size = 512) {
  const h = document.createElement("canvas");
  h.width = h.height = size;
  const ctx = h.getContext("2d")!;
  ctx.fillStyle = "#b99061";
  ctx.fillRect(0, 0, size, size);

  // wind ripples
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * size;
    const amp = 3 + Math.random() * 9;
    const w = 40 + Math.random() * 120;
    ctx.beginPath();
    ctx.strokeStyle = `rgba(${150 + Math.random() * 40},${110 + Math.random() * 30},${70},${0.16})`;
    ctx.lineWidth = 1 + Math.random() * 3;
    for (let x = 0; x <= size; x += 4) {
      const yy = y + Math.sin((x / w) * Math.PI * 2) * amp;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // grain noise + darker patches
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  const height = new Float32Array(size * size);
  for (let i = 0; i < size * size; i++) {
    const n = (Math.random() * 2 - 1) * 22;
    const k = i * 4;
    d[k] = Math.max(0, Math.min(255, d[k] + n));
    d[k + 1] = Math.max(0, Math.min(255, d[k + 1] + n * 0.9));
    d[k + 2] = Math.max(0, Math.min(255, d[k + 2] + n * 0.7));
    height[i] = n;
  }
  ctx.putImageData(img, 0, 0);

  // normal map from the noise field
  const nCanvas = document.createElement("canvas");
  nCanvas.width = nCanvas.height = size;
  const nctx = nCanvas.getContext("2d")!;
  const nimg = nctx.createImageData(size, size);
  const nd = nimg.data;
  const at = (x: number, y: number) =>
    height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) / 8;
      const dy = (at(x, y + 1) - at(x, y - 1)) / 8;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      nd[i] = ((-dx / len) * 0.5 + 0.5) * 255;
      nd[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255;
      nd[i + 2] = (1 / len) * 0.5 * 255 + 127;
      nd[i + 3] = 255;
    }
  }
  nctx.putImageData(nimg, 0, 0);

  const map = new THREE.CanvasTexture(h);
  const normalMap = new THREE.CanvasTexture(nCanvas);
  for (const t of [map, normalMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
  }
  return { map, normalMap };
}

function metalTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#6b5f52";
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2200; i++) {
    const v = Math.random();
    ctx.fillStyle = `rgba(${40 + v * 120},${34 + v * 105},${28 + v * 90},${0.35})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + v * 6, 1 + v * 3);
  }
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = "rgba(20,16,12,0.5)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.random() * 256, Math.random() * 256);
    ctx.lineTo(Math.random() * 256, Math.random() * 256);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* ------------------------------ sky dome ------------------------------ */

function makeSky(scene: THREE.Scene) {
  const geo = new THREE.SphereGeometry(700, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSun: { value: new THREE.Vector3(0.55, 0.34, -0.76).normalize() },
      uTop: { value: new THREE.Color(0x2b4a6b) },
      uHorizon: { value: new THREE.Color(0xf0a55c) },
      uGround: { value: new THREE.Color(0x8a5a34) },
      uSunColor: { value: new THREE.Color(0xffd9a0) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 uSun, uTop, uHorizon, uGround, uSunColor;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(h, 0.75));
        col = mix(col, uGround, pow(clamp(1.0 - d.y, 0.0, 1.0), 6.0) * 0.85);
        float sd = max(dot(d, normalize(uSun)), 0.0);
        col += uSunColor * (pow(sd, 900.0) * 6.0 + pow(sd, 40.0) * 0.55 + pow(sd, 5.0) * 0.18);
        // thin cloud bands
        float band = sin(d.x * 7.0 + d.z * 3.0) * 0.5 + 0.5;
        col += vec3(0.09, 0.06, 0.04) * pow(band, 4.0) * smoothstep(0.02, 0.5, d.y);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return mesh;
}

/* ----------------------------- storm wall ----------------------------- */

export class StormWall {
  mesh: THREE.Mesh;
  radius = 120;
  material: THREE.ShaderMaterial;
  constructor(scene: THREE.Scene) {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true);
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(0x8a3cff) },
        uColorB: { value: new THREE.Color(0xff3b30) },
        uPower: { value: 0.6 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vPos;
        void main() {
          vUv = uv;
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        varying vec3 vPos;
        uniform float uTime, uPower;
        uniform vec3 uColorA, uColorB;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        void main() {
          float vFade = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
          float ang = atan(vPos.x, vPos.z);
          float streak = sin(ang * 90.0 + uTime * 3.0) * 0.5 + 0.5;
          float scan = sin(vUv.y * 60.0 - uTime * 6.0) * 0.5 + 0.5;
          float flick = hash(vec2(floor(ang * 40.0), floor(uTime * 12.0)));
          float a = vFade * (0.35 + 0.5 * streak * scan) * (0.5 + flick * 0.7);
          vec3 col = mix(uColorA, uColorB, streak * 0.6 + vUv.y * 0.3);
          gl_FragColor = vec4(col * a * uPower * 2.2, 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.setRadius(120);
  }
  setRadius(r: number) {
    this.radius = r;
    this.mesh.scale.set(r, 150, r);
    this.mesh.position.y = 74;
  }
  update(dt: number) {
    this.material.uniforms.uTime.value += dt;
  }
}

/* --------------------------- drifting dust --------------------------- */

class DustField {
  points: THREE.Points;
  private pos: Float32Array;
  private cap: number;
  private spread = 90;
  constructor(scene: THREE.Scene, cap: number) {
    this.cap = cap;
    this.pos = new Float32Array(cap * 3);
    for (let i = 0; i < cap; i++) {
      this.pos[i * 3] = (Math.random() * 2 - 1) * this.spread;
      this.pos[i * 3 + 1] = Math.random() * 34;
      this.pos[i * 3 + 2] = (Math.random() * 2 - 1) * this.spread;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffd9a0,
      size: 0.34,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
  update(dt: number, center: THREE.Vector3) {
    const s = this.spread;
    for (let i = 0; i < this.cap; i++) {
      const o = i * 3;
      this.pos[o] += dt * (3.4 + Math.sin(i) * 1.4);
      this.pos[o + 2] += dt * 1.6;
      if (this.pos[o] - center.x > s) this.pos[o] -= s * 2;
      if (this.pos[o] - center.x < -s) this.pos[o] += s * 2;
      if (this.pos[o + 2] - center.z > s) this.pos[o + 2] -= s * 2;
      if (this.pos[o + 2] - center.z < -s) this.pos[o + 2] += s * 2;
      if (this.pos[o + 1] > 36) this.pos[o + 1] = 0.2;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
  dispose() {
    this.points.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

/* ------------------------------ world build ------------------------------ */

const rng = (a: number, b: number) => a + Math.random() * (b - a);

export function buildWorld(scene: THREE.Scene, mobile: boolean): WorldRefs {
  const disposables: { dispose: () => void }[] = [];
  const colliders: Collider[] = [];
  const keep = <T extends { dispose: () => void }>(o: T) => {
    disposables.push(o);
    return o;
  };

  makeSky(scene);
  scene.fog = new THREE.FogExp2(0xdca06a, 0.0072);

  /* ---- ground ---- */
  const { map, normalMap } = makeSandTextures(mobile ? 256 : 512);
  keep(map);
  keep(normalMap);
  map.repeat.set(60, 60);
  normalMap.repeat.set(60, 60);
  const groundMat = keep(
    new THREE.MeshStandardMaterial({
      map,
      normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xd9b486,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  /* ---- lights ---- */
  const hemi = new THREE.HemisphereLight(0xffd9a0, 0x5c3a22, 0.62);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd3a0, 2.1);
  sun.position.set(52, 46, -72);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  const S = 58;
  sun.shadow.camera.left = -S;
  sun.shadow.camera.right = S;
  sun.shadow.camera.top = S;
  sun.shadow.camera.bottom = -S;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0016;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);
  const rim = new THREE.DirectionalLight(0x35e0d0, 0.25);
  rim.position.set(-60, 22, 60);
  scene.add(rim);

  const metalMap = keep(metalTexture());
  const rockMat = keep(
    new THREE.MeshStandardMaterial({
      color: 0x9a8a76,
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const monolithMat = keep(
    new THREE.MeshStandardMaterial({
      color: 0x6f5f4f,
      roughness: 0.85,
      metalness: 0.05,
      flatShading: true,
    }),
  );
  const wallMat = keep(
    new THREE.MeshStandardMaterial({
      color: 0xb9a58c,
      map: metalMap,
      roughness: 0.88,
      metalness: 0.06,
    }),
  );
  const scrapMat = keep(
    new THREE.MeshStandardMaterial({
      color: 0x4a3f36,
      map: metalMap,
      roughness: 0.6,
      metalness: 0.55,
    }),
  );

  const scatter = (
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    count: number,
    place: (i: number, d: THREE.Object3D) => void,
    collider?: (i: number, d: THREE.Object3D) => Collider | null,
    shadows = true,
  ) => {
    const im = new THREE.InstancedMesh(geo, mat, count);
    im.castShadow = shadows;
    im.receiveShadow = shadows;
    const d = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      place(i, d);
      d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
      const c = collider?.(i, d);
      if (c) colliders.push(c);
    }
    im.instanceMatrix.needsUpdate = true;
    scene.add(im);
    return im;
  };

  const ARENA = 118;

  /* ---- rocks ---- */
  scatter(
    new THREE.IcosahedronGeometry(1, 1),
    rockMat,
    mobile ? 110 : 170,
    (_i, d) => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * ARENA;
      d.position.set(Math.cos(a) * r, rng(-0.5, 0.4), Math.sin(a) * r);
      d.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const s = rng(1.1, 4.4);
      d.scale.set(s, s * rng(0.55, 0.95), s);
    },
    (_i, d) => ({
      kind: 0 as const,
      x: d.position.x,
      z: d.position.z,
      r: Math.max(d.scale.x, d.scale.z) * 0.82,
      hx: 0,
      hz: 0,
      h: d.scale.y * 1.5,
    }),
  );

  /* ---- monolith slabs (tall cover) ---- */
  scatter(
    new THREE.DodecahedronGeometry(1, 0),
    monolithMat,
    mobile ? 26 : 44,
    (_i, d) => {
      const a = Math.random() * Math.PI * 2;
      const r = rng(14, ARENA);
      d.position.set(Math.cos(a) * r, rng(1.6, 3.2), Math.sin(a) * r);
      d.rotation.set(rng(-0.1, 0.1), Math.random() * 3, rng(-0.1, 0.1));
      const s = rng(1.6, 3.1);
      d.scale.set(s * 0.7, s * rng(2.2, 3.6), s * 0.7);
    },
    (_i, d) => ({
      kind: 0 as const,
      x: d.position.x,
      z: d.position.z,
      r: d.scale.x * 0.9,
      hx: 0,
      hz: 0,
      h: d.scale.y * 2,
    }),
  );

  /* ---- ruined walls: one InstancedMesh, axis-aligned so AABB cover is exact ---- */
  const wallH = 3.1;
  {
    const dims: { x: number; z: number; sx: number; sy: number; sz: number }[] = [];
    for (let c = 0; c < (mobile ? 18 : 26); c++) {
      const cx = rng(-ARENA + 8, ARENA - 8);
      const cz = rng(-ARENA + 8, ARENA - 8);
      const rot = Math.random() < 0.5 ? 0 : Math.PI / 2;
      const segs = 2 + Math.floor(Math.random() * 3);
      for (let s = 0; s < segs; s++) {
        const len = rng(5, 11);
        const thick = rng(0.9, 1.5);
        const height = wallH * rng(0.55, 1.15);
        const along = (s - (segs - 1) / 2) * rng(6.5, 9.5);
        const wx = cx + (rot === 0 ? along : 0);
        const wz = cz + (rot === 0 ? 0 : along);
        if (Math.hypot(wx, wz) > ARENA - 2) continue;
        dims.push({
          x: wx, z: wz,
          sx: rot === 0 ? len : thick,
          sy: height,
          sz: rot === 0 ? thick : len,
        });
      }
    }
    const walls = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      wallMat,
      dims.length,
    );
    walls.castShadow = true;
    walls.receiveShadow = true;
    const d = new THREE.Object3D();
    dims.forEach((w, i) => {
      d.position.set(w.x, w.sy / 2, w.z);
      d.scale.set(w.sx, w.sy, w.sz);
      d.rotation.set(0, 0, 0);
      d.updateMatrix();
      walls.setMatrixAt(i, d.matrix);
      colliders.push({
        kind: 1,
        x: w.x,
        z: w.z,
        r: 0,
        hx: w.sx / 2 + 0.05,
        hz: w.sz / 2 + 0.05,
        h: w.sy,
      });
    });
    walls.instanceMatrix.needsUpdate = true;
    scene.add(walls);
  }

  /* ---- burnt trees + scrap masts ---- */
  const treeMat = keep(
    new THREE.MeshStandardMaterial({ color: 0x2e2620, roughness: 1, metalness: 0 }),
  );
  scatter(
    new THREE.CylinderGeometry(0.16, 0.42, 1, 6),
    treeMat,
    mobile ? 26 : 46,
    (_i, d) => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * ARENA;
      const hh = rng(4, 9);
      d.position.set(Math.cos(a) * r, hh / 2, Math.sin(a) * r);
      d.rotation.set(rng(-0.12, 0.12), Math.random() * 3, rng(-0.12, 0.12));
      d.scale.set(1, hh, 1);
    },
    (_i, d) => ({
      kind: 0 as const,
      x: d.position.x,
      z: d.position.z,
      r: 0.45,
      hx: 0,
      hz: 0,
      h: d.scale.y,
    }),
  );

  const mastMat = keep(
    new THREE.MeshStandardMaterial({
      color: 0x5b4a3c,
      map: metalMap,
      roughness: 0.55,
      metalness: 0.7,
    }),
  );
  scatter(
    new THREE.CylinderGeometry(0.14, 0.3, 1, 5),
    mastMat,
    12,
    (_i, d) => {
      const a = Math.random() * Math.PI * 2;
      const r = rng(30, ARENA - 6);
      const hh = rng(12, 20);
      d.position.set(Math.cos(a) * r, hh / 2, Math.sin(a) * r);
      d.scale.set(1, hh, 1);
    },
    undefined,
    false,
  );

  /* ---- the Relay Tower: final circle anchor & narrative beacon ---- */
  const tower = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(6.5, 8.4, 2.4, 8),
    scrapMat,
  );
  base.position.y = 1.2;
  base.castShadow = base.receiveShadow = true;
  tower.add(base);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.6, 26, 8), mastMat);
  column.position.y = 14;
  column.castShadow = true;
  tower.add(column);
  const dishArm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.5), scrapMat);
  dishArm.position.set(0, 22, 0);
  tower.add(dishArm);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(1.5, 16, 12),
    new THREE.MeshStandardMaterial({
      color: 0x35e0d0,
      emissive: 0x35e0d0,
      emissiveIntensity: 3.2,
      roughness: 0.3,
    }),
  );
  beacon.position.y = 25.6;
  tower.add(beacon);
  const beaconLight = new THREE.PointLight(0x35e0d0, 60, 60, 2);
  beaconLight.position.y = 25.6;
  tower.add(beaconLight);
  scene.add(tower);
  colliders.push({ kind: 0, x: 0, z: 0, r: 8.6, hx: 0, hz: 0, h: 4 });

  /* ---- dust + storm ---- */
  const dust = new DustField(scene, mobile ? 420 : 900);
  const storm = new StormWall(scene);
  let t = 0;

  return {
    colliders,
    storm,
    sun,
    update(dt, playerPos) {
      t += dt;
      dust.update(dt, playerPos);
      storm.update(dt);
      // keep the shadow frustum tight around the player for crisp shadows
      sun.position.set(playerPos.x + 52, 46, playerPos.z - 72);
      sun.target.position.set(playerPos.x, 0, playerPos.z);
      sun.target.updateMatrixWorld();
      beacon.material.emissiveIntensity = 2.6 + Math.sin(t * 3.1) * 1.4;
      beaconLight.intensity = 40 + Math.sin(t * 3.1) * 22;
    },
    dispose() {
      dust.dispose();
      disposables.forEach((d) => d.dispose());
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
      });
    },
  };
}
