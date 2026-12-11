import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { AudioEngine } from "./audio";
import { Input } from "./input";
import { BeamPool, DynamicBeams, Particles } from "./particles";
import { buildWorld, type Collider, type WorldRefs } from "./world";
import {
  WEAPONS,
  type Banner,
  type HudState,
  type KillFeedItem,
  type RunResult,
  type WeaponId,
} from "./types";

export interface GameCallbacks {
  onHud: (h: HudState) => void;
  onGameOver: (r: RunResult) => void;
  onFeed: (k: KillFeedItem) => void;
  onBanner: (b: Banner) => void;
}

type Actor = {
  group: THREE.Group;
  legs: THREE.Object3D[];
  gun: THREE.Object3D;
  torso: THREE.Object3D;
};

type Bot = {
  id: number;
  name: string;
  actor: Actor;
  pos: THREE.Vector3;
  hp: number;
  maxHp: number;
  alive: boolean;
  deadT: number;
  aim: THREE.Vector3;
  fireCd: number;
  reload: number;
  mag: number;
  target: THREE.Vector3 | null;
  targetBot: Bot | null;
  targetIsPlayer: boolean;
  wander: THREE.Vector3;
  wanderT: number;
  strafe: number;
  strafeT: number;
  range: number;
  skill: number;
  speed: number;
  burst: number;
  retargetT: number;
  walk: number;
  los: boolean;
};

type Bullet = {
  pos: THREE.Vector3;
  dir: THREE.Vector3;
  speed: number;
  dmg: number;
  life: number;
  fromPlayer: boolean;
  owner: Bot | null;
  color: number;
  active: boolean;
};

type Pickup = {
  kind: "weapon" | "health" | "shield";
  weapon?: WeaponId;
  pos: THREE.Vector3;
  mesh: THREE.Group;
  taken: boolean;
  spin: number;
};

type Crate = {
  pos: THREE.Vector3;
  mesh: THREE.Group;
  hp: number;
  dead: boolean;
};

type Floater = {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
};

const START_RADIUS = 125;
const ZONE_PHASES = [
  { r: 88, hold: 22, shrink: 13, dps: 2, cx: 14, cz: -10 },
  { r: 62, hold: 18, shrink: 11, dps: 4, cx: -12, cz: 16 },
  { r: 42, hold: 16, shrink: 10, dps: 7, cx: 8, cz: 6 },
  { r: 28, hold: 14, shrink: 9, dps: 11, cx: 0, cz: 2 },
  { r: 18, hold: 12, shrink: 8, dps: 16, cx: 0, cz: 0 },
  { r: 13, hold: 10, shrink: 7, dps: 26, cx: 0, cz: 0 },
];

const BOT_PREFIX = [
  "VULTURE", "SPECTRE", "JACKAL", "RAVEN", "HOLLOW", "CINDER", "MIRAGE", "DUST",
  "GRAVE", "IRON", "STATIC", "EMBER", "WIDOW", "NOVA", "ASH",
];

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export class Game {
  /* ---------------- core three.js ---------------- */
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private overlay: HTMLCanvasElement;
  private octx: CanvasRenderingContext2D;
  private world: WorldRefs;
  input = new Input();
  audio = new AudioEngine();

  private cb: GameCallbacks;
  private mobile: boolean;

  /* ---------------- run state ---------------- */
  state: "idle" | "intro" | "running" | "paused" | "over" = "idle";
  private raf = 0;
  private last = 0;
  private time = 0;
  private timeScale = 1;
  private hitStop = 0;

  /* ---------------- entities ---------------- */
  private player!: Actor;
  private playerPos = new THREE.Vector3();
  private playerVel = new THREE.Vector3();
  private aim = new THREE.Vector3(0, 0, -1);
  private hp = 100;
  private shield = 0;
  private mag = 30;
  private reloadT = 0;
  private fireCd = 0;
  private weapon: WeaponId = "rifle";
  private bestWeapon: WeaponId = "rifle";
  private dashCd = 0;
  private dashT = 0;
  private walkPhase = 0;
  private graceT = 0;
  private bots: Bot[] = [];
  private bullets: Bullet[] = [];
  private pickups: Pickup[] = [];
  private crates: Crate[] = [];
  private floaters: Floater[] = [];
  private hitMarkers: { x: number; y: number; life: number; crit: boolean }[] = [];
  private damageDirs: { angle: number; life: number }[] = [];

  /* ---------------- juice ---------------- */
  private trauma = 0;
  private fovKick = 0;
  private flash = 0;
  private flashColor = "rgba(255,60,40,";
  private muzzleLight: THREE.PointLight;
  private killPulse = 0;

  /* ---------------- scoring ---------------- */
  private kills = 0;
  private score = 0;
  private combo = 1;
  private comboT = 0;
  private streak = 0;
  private streakT = 0;
  private shotsFired = 0;
  private shotsHit = 0;
  private damageDealt = 0;
  private startTime = 0;

  /* ---------------- zone ---------------- */
  private phase = 0;
  private phaseT = 0;
  private zoneR = START_RADIUS;
  private zoneTarget = START_RADIUS;
  private zoneCenter = new THREE.Vector3();
  private zoneFromR = START_RADIUS;
  private zoneFromCenter = new THREE.Vector3();
  private shrinking = false;
  private alarmPlayed = false;

  /* ---------------- perf ---------------- */
  private frameTimes: number[] = [];
  private fps = 60;
  private hudT = 0;
  private dpr: number;
  private feedId = 1;
  private bannerId = 1;

  /* shared materials + merged actor geometry */
  private mats!: Record<string, THREE.Material>;
  private actorKit!: {
    bodyPlayer: THREE.BufferGeometry;
    bodyBot: THREE.BufferGeometry;
    glow: THREE.BufferGeometry;
    leg: THREE.BufferGeometry;
  };

  constructor(
    canvas: HTMLCanvasElement,
    overlayCanvas: HTMLCanvasElement,
    cb: GameCallbacks,
    mobile: boolean,
  ) {
    this.cb = cb;
    this.mobile = mobile;
    this.overlay = overlayCanvas;
    this.octx = overlayCanvas.getContext("2d")!;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !mobile,
      powerPreference: "high-performance",
      stencil: false,
    });
    this.dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = mobile
      ? THREE.PCFShadowMap
      : THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.camera = new THREE.PerspectiveCamera(mobile ? 60 : 55, 1, 0.5, 900);
    this.camera.position.set(0, 40, 60);

    this.world = buildWorld(this.scene, mobile);
    this.buildMaterials();

    this.particles = new Particles(this.scene, mobile ? 420 : 900);
    this.beams = new BeamPool(this.scene, 80);
    this.bulletBeams = new DynamicBeams(this.scene, 140);

    this.muzzleLight = new THREE.PointLight(0xffb347, 0, 26, 2);
    this.scene.add(this.muzzleLight);

    this.makePlayer();
    this.resize();
    this.input.attach(canvas);

    window.addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", this.onVisibility);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private particles: Particles;
  private beams: BeamPool;
  private bulletBeams: DynamicBeams;

  /* ------------------------------------------------------------------ */
  /* setup helpers                                                       */
  /* ------------------------------------------------------------------ */

  private buildMaterials() {
    const body = new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.5, metalness: 0.55,
    });
    const trimPlayer = new THREE.MeshStandardMaterial({
      color: 0x2b3238, roughness: 0.42, metalness: 0.7,
    });
    const trimBot = new THREE.MeshStandardMaterial({
      color: 0x7a3a24, roughness: 0.45, metalness: 0.62,
    });
    const visorPlayer = new THREE.MeshStandardMaterial({
      color: 0x35e0d0, emissive: 0x35e0d0, emissiveIntensity: 2.6, roughness: 0.3,
    });
    const visorBot = new THREE.MeshStandardMaterial({
      color: 0xff7a1a, emissive: 0xff5a10, emissiveIntensity: 2.4, roughness: 0.3,
    });
    this.mats = { body, trimPlayer, trimBot, visorPlayer, visorBot };
    this.buildActorKit();
  }

  /**
   * Every operative is ONE merged body geometry + one merged glow geometry +
   * two legs. 21 characters therefore cost ~84 draw calls instead of ~250,
   * and only four geometries are ever uploaded to the GPU.
   */
  private buildActorKit() {
    const paint = (geo: THREE.BufferGeometry, hex: number) => {
      const c = new THREE.Color().setHex(hex, THREE.SRGBColorSpace);
      const n = geo.attributes.position.count;
      const arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        arr[i * 3] = c.r;
        arr[i * 3 + 1] = c.g;
        arr[i * 3 + 2] = c.b;
      }
      geo.setAttribute("color", new THREE.BufferAttribute(arr, 3));
      return geo;
    };
    const part = (
      geo: THREE.BufferGeometry,
      hex: number,
      x: number,
      y: number,
      z: number,
      rotX = 0,
    ) => {
      if (rotX) geo.rotateX(rotX);
      geo.translate(x, y, z);
      return paint(geo, hex);
    };
    const build = (armor: number, trim: number, gunC: number) => {
      const parts = [
        part(new THREE.CapsuleGeometry(0.34, 0.62, 4, 10), armor, 0, 1.08, 0),
        part(new THREE.BoxGeometry(0.6, 0.3, 0.38), trim, 0, 0.66, 0),
        part(new THREE.SphereGeometry(0.25, 12, 10), trim, 0, 1.62, 0),
        part(new THREE.BoxGeometry(0.46, 0.5, 0.24), trim, 0, 1.14, -0.3),
        part(new THREE.BoxGeometry(0.14, 0.16, 0.8), gunC, 0.32, 1.2, 0.34),
        part(
          new THREE.CylinderGeometry(0.045, 0.045, 0.42, 6),
          gunC, 0.32, 1.2, 0.92, Math.PI / 2,
        ),
        part(new THREE.BoxGeometry(0.1, 0.26, 0.12), gunC, 0.32, 1.0, 0.42),
      ];
      const merged = mergeGeometries(parts, false);
      parts.forEach((g) => g.dispose());
      return merged!;
    };
    const glowParts = [
      part(new THREE.BoxGeometry(0.3, 0.1, 0.14), 0xffffff, 0, 1.63, 0.19),
      part(new THREE.BoxGeometry(0.1, 0.52, 0.06), 0xffffff, 0.2, 1.1, 0.29),
      part(new THREE.BoxGeometry(0.1, 0.52, 0.06), 0xffffff, -0.2, 1.1, 0.29),
      part(new THREE.BoxGeometry(0.05, 0.05, 0.36), 0xffffff, 0.39, 1.26, 0.6),
    ];
    const glow = mergeGeometries(glowParts, false)!;
    glowParts.forEach((g) => g.dispose());
    const leg = paint(
      new THREE.CapsuleGeometry(0.13, 0.42, 3, 6).translate(0, -0.31, 0),
      0xffffff,
    );
    this.actorKit = {
      bodyPlayer: build(0x1c2126, 0x2b3238, 0x14181c),
      bodyBot: build(0x5c2a1c, 0x7a3a24, 0x1a1512),
      glow,
      leg,
    };
  }

  private makeActor(bot: boolean): Actor {
    const g = new THREE.Group();
    const body = new THREE.Mesh(
      bot ? this.actorKit.bodyBot : this.actorKit.bodyPlayer,
      this.mats.body,
    );
    body.castShadow = true;
    g.add(body);
    g.add(
      new THREE.Mesh(
        this.actorKit.glow,
        bot ? this.mats.visorBot : this.mats.visorPlayer,
      ),
    );
    const legs: THREE.Object3D[] = [];
    for (const sx of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx * 0.17, 0.62, 0);
      pivot.add(
        new THREE.Mesh(this.actorKit.leg, bot ? this.mats.trimBot : this.mats.trimPlayer),
      );
      g.add(pivot);
      legs.push(pivot);
    }
    this.scene.add(g);
    return { group: g, legs, gun: body, torso: body };
  }

  private makePlayer() {
    this.player = this.makeActor(false);
    this.player.group.visible = false;
  }

  /* ------------------------------------------------------------------ */
  /* run lifecycle                                                       */
  /* ------------------------------------------------------------------ */

  start() {
    this.clearEntities();
    const dropA = Math.random() * Math.PI * 2;
    const dropR = rnd(20, 42);
    this.playerPos.set(Math.cos(dropA) * dropR, 0, Math.sin(dropA) * dropR);
    this.playerVel.set(0, 0, 0);
    this.player.group.visible = true;
    this.player.group.position.copy(this.playerPos).setY(62);
    this.hp = 100;
    this.shield = 0;
    this.weapon = "rifle";
    this.bestWeapon = "rifle";
    this.mag = WEAPONS.rifle.mag;
    this.reloadT = 0;
    this.fireCd = 0;
    this.dashCd = 0;
    this.dashT = 0;
    this.kills = 0;
    this.score = 0;
    this.combo = 1;
    this.comboT = 0;
    this.streak = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.damageDealt = 0;
    this.trauma = 0;
    this.flash = 0;
    this.timeScale = 1;
    this.hitStop = 0;
    this.floaters.length = 0;
    this.hitMarkers.length = 0;
    this.damageDirs.length = 0;
    this.graceT = 1.4;
    this.phase = 0;
    this.phaseT = 0;
    this.zoneR = START_RADIUS;
    this.zoneTarget = START_RADIUS;
    this.zoneFromR = this.zoneR;
    this.zoneCenter.set(0, 0, 0);
    this.zoneFromCenter.set(0, 0, 0);
    this.world.storm.setRadius(START_RADIUS);
    this.world.storm.mesh.position.set(0, 74, 0);
    this.alarmPlayed = false;
    this.startTime = this.time;

    this.spawnBots();
    this.spawnCrates();
    this.spawnPickups(true);

    this.state = "intro";
    this.introT = 0;
    this.audio.ensure();
    this.audio.startAmbient();
    this.cb.onBanner({
      id: this.bannerId++,
      text: "DROPPING INTO BASIN 7",
      sub: "21 OPERATIVES · ONE SIGNAL",
      tone: "ember",
    });
  }

  private introT = 0;

  pause() {
    if (this.state === "running" || this.state === "intro") {
      this.state = "paused";
      this.input.keys.clear();
      this.input.fireHeld = false;
      this.audio.stopAmbient();
    }
  }

  resume() {
    if (this.state === "paused") {
      this.state = this.introT >= 1 ? "running" : "intro";
      this.last = performance.now();
      this.audio.ensure();
      this.audio.startAmbient();
    }
  }

  toMenu() {
    this.state = "idle";
    this.clearEntities();
    this.player.group.visible = false;
    this.audio.stopAmbient();
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.resize);
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.input.detach();
    this.audio.dispose();
    this.world.dispose();
    this.renderer.dispose();
  }

  private clearEntities() {
    this.bots.forEach((b) => this.scene.remove(b.actor.group));
    this.bots = [];
    this.pickups.forEach((p) => this.scene.remove(p.mesh));
    this.pickups = [];
    this.crates.forEach((c) => this.scene.remove(c.mesh));
    this.crates = [];
    this.bullets.forEach((b) => (b.active = false));
    this.bulletBeams.hideFrom(0);
  }

  private onVisibility = () => {
    if (document.hidden) this.pause();
  };

  private resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    this.overlay.width = Math.floor(w * d);
    this.overlay.height = Math.floor(h * d);
    this.overlay.style.width = w + "px";
    this.overlay.style.height = h + "px";
    this.octx.setTransform(d, 0, 0, d, 0, 0);
  };

  /* ------------------------------------------------------------------ */
  /* spawning                                                            */
  /* ------------------------------------------------------------------ */

  private spawnBots() {
    const count = this.mobile ? 15 : 20;
    for (let i = 0; i < count; i++) {
      const actor = this.makeActor(true);
      let x = 0;
      let z = 0;
      if (i < 3) {
        // guarantee instant action: three hostiles right on the drop,
        // biased into the opening camera framing
        const a = i === 0 ? rnd(Math.PI, Math.PI * 2) : Math.random() * Math.PI * 2;
        const r = i === 0 ? 20 : 30;
        x = this.playerPos.x + Math.cos(a) * r;
        z = this.playerPos.z + Math.sin(a) * r;
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = rnd(34, 106);
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      }
      const skill = clamp(i / count, 0, 1);
      const bot: Bot = {
        id: i,
        name: `${BOT_PREFIX[i % BOT_PREFIX.length]}-${(i + 1).toString().padStart(2, "0")}`,
        actor,
        pos: new THREE.Vector3(x, 0, z),
        hp: 100,
        maxHp: 100,
        alive: true,
        deadT: 0,
        aim: new THREE.Vector3(0, 0, 1),
        fireCd: rnd(0.4, 1.6),
        reload: 0,
        mag: 24,
        target: null,
        targetBot: null,
        targetIsPlayer: false,
        wander: new THREE.Vector3(x, 0, z),
        wanderT: rnd(0, 3),
        strafe: Math.random() < 0.5 ? -1 : 1,
        strafeT: rnd(1, 3),
        range: rnd(18, 30),
        skill,
        speed: rnd(6.2, 8.4),
        burst: 0,
        retargetT: rnd(0, 0.3),
        walk: Math.random() * 6,
        los: false,
      };
      actor.group.position.copy(bot.pos);
      this.bots.push(bot);
    }
  }

  private spawnCrates() {
    const n = this.mobile ? 10 : 14;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = rnd(12, 104);
      const pos = new THREE.Vector3(Math.cos(a) * r, 0.55, Math.sin(a) * r);
      if (i === 0) {
        // guaranteed loot on the drop
        pos.copy(this.playerPos).add(new THREE.Vector3(rnd(-7, 7), 0.55, rnd(6, 10)));
      }
      const g = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 1.1, 1.1),
        new THREE.MeshStandardMaterial({
          color: 0x6b4a2c, roughness: 0.7, metalness: 0.35,
        }),
      );
      box.castShadow = true;
      g.add(box);
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 0.16, 1.16),
        new THREE.MeshStandardMaterial({
          color: 0xffb347, emissive: 0xff7a1a, emissiveIntensity: 1.6,
        }),
      );
      g.add(band);
      g.position.copy(pos);
      g.rotation.y = Math.random() * Math.PI;
      this.scene.add(g);
      this.crates.push({ pos, mesh: g, hp: 34, dead: false });
    }
  }

  private makePickupMesh(kind: Pickup["kind"], weapon?: WeaponId) {
    const g = new THREE.Group();
    let color = 0x35e0d0;
    if (kind === "health") {
      color = 0x4ade80;
      const core = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.34, 0.34),
        new THREE.MeshStandardMaterial({
          color: 0x14351f, emissive: 0x4ade80, emissiveIntensity: 1.4,
        }),
      );
      const barA = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.18, 0.18),
        new THREE.MeshStandardMaterial({ emissive: 0x4ade80, emissiveIntensity: 2.4 }),
      );
      const barB = barA.clone();
      barB.rotation.z = Math.PI / 2;
      g.add(core, barA, barB);
    } else if (kind === "shield") {
      color = 0x35e0d0;
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.4, 0),
        new THREE.MeshStandardMaterial({
          color: 0x0d2a2c, emissive: 0x35e0d0, emissiveIntensity: 1.6,
          metalness: 0.6, roughness: 0.3,
        }),
      );
      g.add(core);
    } else {
      color = weapon === "rail" ? 0x35e0d0 : 0xffb347;
      const core = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.18, 0.22),
        new THREE.MeshStandardMaterial({
          color: 0x2a2118, metalness: 0.7, roughness: 0.35,
        }),
      );
      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.12, 0.12),
        new THREE.MeshStandardMaterial({
          emissive: color, emissiveIntensity: 2.6,
        }),
      );
      tip.position.x = 0.3;
      g.add(core, tip);
    }
    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 22),
      new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.55, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false,
      }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -0.42;
    g.add(halo);
    return g;
  }

  private spawnPickups(initial: boolean) {
    const add = (kind: Pickup["kind"], pos: THREE.Vector3, weapon?: WeaponId) => {
      const mesh = this.makePickupMesh(kind, weapon);
      mesh.position.copy(pos);
      this.scene.add(mesh);
      this.pickups.push({ kind, pos, mesh, taken: false, spin: Math.random() * 6, weapon });
    };
    if (initial) {
      const n = this.mobile ? 12 : 18;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const r = rnd(10, 100);
        const roll = Math.random();
        const kind = roll < 0.42 ? "weapon" : roll < 0.74 ? "health" : "shield";
        const weapon: WeaponId | undefined =
          kind === "weapon"
            ? (["smg", "shotgun", "rail"] as WeaponId[])[
                Math.floor(Math.random() * 3)
              ]
            : undefined;
        add(kind, new THREE.Vector3(Math.cos(a) * r, 0.9, Math.sin(a) * r), weapon);
      }
    }
  }

  private dropLoot(pos: THREE.Vector3) {
    const roll = Math.random();
    if (roll < 0.34) return;
    const kind = roll < 0.62 ? "health" : roll < 0.84 ? "shield" : "weapon";
    const weapon: WeaponId | undefined =
      kind === "weapon"
        ? (["smg", "shotgun", "rail"] as WeaponId[])[Math.floor(Math.random() * 3)]
        : undefined;
    const mesh = this.makePickupMesh(kind, weapon);
    mesh.position.copy(pos).setY(0.9);
    this.scene.add(mesh);
    this.pickups.push({ kind, pos: pos.clone().setY(0.9), mesh, taken: false, spin: 0, weapon });
  }

  /* ------------------------------------------------------------------ */
  /* main loop                                                           */
  /* ------------------------------------------------------------------ */

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt <= 0) return;

    // fps + adaptive resolution
    this.frameTimes.push(dt);
    if (this.frameTimes.length > 45) this.frameTimes.shift();
    if (this.frameTimes.length > 20) {
      const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
      const fps = 1 / avg;
      this.fps = this.fps * 0.9 + fps * 0.1;
      if (this.fps < 46 && this.dpr > 0.62) {
        this.dpr = Math.max(0.62, this.dpr - 0.04);
        this.renderer.setPixelRatio(this.dpr);
        this.frameTimes.length = 0;
      }
    }

    this.time += dt;
    this.world.storm.update(dt);
    this.particles.update(dt, this.camera.quaternion);
    this.beams.update(dt);

    if (this.state === "intro" || this.state === "running") {
      if (this.hitStop > 0) {
        this.hitStop -= dt;
        this.timeScale = 0.32;
      } else {
        this.timeScale += (1 - this.timeScale) * Math.min(1, dt * 7);
      }
      const sdt = dt * this.timeScale;
      if (this.state === "intro") this.updateIntro(dt);
      else this.update(sdt);
      this.updateVisuals(sdt);
      this.world.update(sdt, this.playerPos);
      this.audio.tickHeart(dt, this.hp / 100);
    } else if (this.state === "idle") {
      this.updateIdleCamera(dt);
      this.world.update(dt, new THREE.Vector3(0, 0, 0));
    } else if (this.state === "over") {
      this.updateOverCam(dt);
      this.world.update(dt, this.playerPos);
    }

    // juice decay
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    this.fovKick += (0 - this.fovKick) * Math.min(1, dt * 9);
    this.flash = Math.max(0, this.flash - dt * 2.6);
    this.killPulse = Math.max(0, this.killPulse - dt * 3);

    this.updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
    this.drawOverlay(dt);

    this.hudT -= dt;
    if (this.hudT <= 0 && (this.state === "running" || this.state === "intro")) {
      this.hudT = 0.1;
      this.pushHud();
    }
  };

  private updateIdleCamera(dt: number) {
    const t = this.time * 0.08;
    this.camera.position.set(Math.cos(t) * 62, 30, Math.sin(t) * 62);
    this.camera.lookAt(0, 10, 0);
    this.camera.fov = 52;
    this.camera.updateProjectionMatrix();
    void dt;
  }

  private updateOverCam(dt: number) {
    void dt;
  }

  private updateIntro(dt: number) {
    this.introT += dt;
    const t = clamp(this.introT / 1.05, 0, 1);
    const ease = t * t;
    this.player.group.position.set(
      this.playerPos.x,
      62 * (1 - ease),
      this.playerPos.z,
    );
    this.particles.spawn({
      x: this.playerPos.x,
      y: 62 * (1 - ease) + 1,
      z: this.playerPos.z,
      count: 2,
      color: 0xffd9a0,
      speed: 6,
      size: 0.7,
      sizeEnd: 0.05,
      life: 0.5,
      gravity: -3,
    });
    if (t >= 1) {
      this.state = "running";
      this.trauma = 1;
      this.audio.explosion();
      this.particles.spawn({
        x: this.playerPos.x, y: 0.4, z: this.playerPos.z,
        count: 46, color: 0xd9a86a, speed: 13, spread: 1, size: 1.1,
        sizeEnd: 0.05, life: 0.9, gravity: -11, drag: 1.7,
      });
      this.cb.onBanner({
        id: this.bannerId++,
        text: "BOOTS DOWN",
        sub: "FIND WEAPONS · HOLD THE SIGNAL",
        tone: "signal",
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /* simulation                                                          */
  /* ------------------------------------------------------------------ */

  private update(dt: number) {
    this.graceT = Math.max(0, this.graceT - dt);
    this.updateZone(dt);
    this.updatePlayer(dt);
    this.updateBots(dt);
    this.updateBullets(dt);
    this.updatePickups(dt);
    this.updateCrates(dt);

    // score trickle
    this.score += dt * 14;
    if (this.outside) this.score += dt * 55;

    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 1;
    }
    if (this.streakT > 0) {
      this.streakT -= dt;
      if (this.streakT <= 0) this.streak = 0;
    }

    // floaters
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy -= 14 * dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
    for (let i = this.hitMarkers.length - 1; i >= 0; i--) {
      this.hitMarkers[i].life -= dt;
      if (this.hitMarkers[i].life <= 0) this.hitMarkers.splice(i, 1);
    }
    for (let i = this.damageDirs.length - 1; i >= 0; i--) {
      this.damageDirs[i].life -= dt;
      if (this.damageDirs[i].life <= 0) this.damageDirs.splice(i, 1);
    }

    // win / lose
    const aliveBots = this.bots.filter((b) => b.alive).length;
    if (this.hp <= 0) {
      this.endRun(false, aliveBots + 1);
    } else if (aliveBots === 0) {
      this.endRun(true, 1);
    }
  }

  private endRun(win: boolean, placement: number) {
    if (this.state === "over") return;
    this.state = "over";
    this.overT = 0;
    this.hitStop = win ? 0.35 : 0.5;
    this.trauma = 1;
    if (win) this.audio.victory();
    else this.audio.defeat();
    this.audio.stopAmbient();
    this.flash = win ? 0.5 : 0.9;
    this.flashColor = win ? "rgba(53,224,208," : "rgba(255,40,30,";
    this.particles.spawn({
      x: this.playerPos.x, y: 1.2, z: this.playerPos.z,
      count: win ? 90 : 60,
      color: win ? 0x35e0d0 : 0xff5a2a,
      speed: 14, size: 0.9, sizeEnd: 0.05, life: 1.4, gravity: -8,
    });
    if (!win) this.player.group.visible = false;
    const total = this.bots.length + 1;
    const placementBonus = (total - placement) * 120 + (win ? 2500 : 0);
    const timeAlive = this.time - this.startTime;
    this.score += placementBonus;
    const result: RunResult = {
      win,
      placement,
      total,
      kills: this.kills,
      timeAlive,
      score: Math.floor(this.score),
      bestWeapon: this.bestWeapon,
      accuracy: this.shotsFired ? this.shotsHit / this.shotsFired : 0,
      shotsFired: this.shotsFired,
      damageDealt: Math.round(this.damageDealt),
    };
    this.cb.onBanner({
      id: this.bannerId++,
      text: win ? "VICTORY — LAST SIGNAL" : "SIGNAL LOST",
      sub: win ? "YOU ARE THE FINAL OPERATIVE" : `ELIMINATED · #${placement} OF ${total}`,
      tone: win ? "signal" : "danger",
    });
    setTimeout(() => this.cb.onGameOver(result), 1250);
  }

  private overT = 0;

  private outside = false;

  private updateZone(dt: number) {
    const p = ZONE_PHASES[this.phase];
    this.phaseT += dt;
    if (!this.shrinking) {
      if (this.phaseT > p.hold) {
        this.shrinking = true;
        this.phaseT = 0;
        this.zoneFromR = this.zoneR;
        this.zoneTarget = p.r;
        this.zoneFromCenter.copy(this.zoneCenter);
        this.alarmPlayed = false;
        this.cb.onBanner({
          id: this.bannerId++,
          text: `STORM PHASE ${this.phase + 1}`,
          sub: "THE DUST WALL IS CLOSING",
          tone: "danger",
        });
      }
    } else {
      const t = clamp(this.phaseT / p.shrink, 0, 1);
      const e = t * t * (3 - 2 * t);
      this.zoneR = this.zoneFromR + (this.zoneTarget - this.zoneFromR) * e;
      this.zoneCenter.set(
        this.zoneFromCenter.x + (p.cx - this.zoneFromCenter.x) * e,
        0,
        this.zoneFromCenter.z + (p.cz - this.zoneFromCenter.z) * e,
      );
      this.world.storm.mesh.position.set(this.zoneCenter.x, 74, this.zoneCenter.z);
      this.world.storm.setRadius(this.zoneR);
      if (!this.alarmPlayed && t > 0.2) {
        this.alarmPlayed = true;
        this.audio.alarm();
      }
      if (t >= 1) {
        this.shrinking = false;
        this.phaseT = 0;
        this.zoneCenter.set(p.cx, 0, p.cz);
        if (this.phase < ZONE_PHASES.length - 1) this.phase++;
      }
    }

    const dps = p.dps;
    // player storm damage
    const dx = this.playerPos.x - this.zoneCenter.x;
    const dz = this.playerPos.z - this.zoneCenter.z;
    const dist = Math.hypot(dx, dz);
    this.outside = dist > this.zoneR;
    if (this.outside && this.graceT <= 0) {
      this.damagePlayer(dps * dt, null, false);
      if (Math.random() < dt * 22)
        this.particles.spawn({
          x: this.playerPos.x + rnd(-0.7, 0.7), y: rnd(0.4, 2), z: this.playerPos.z + rnd(-0.7, 0.7),
          count: 2, color: 0x8a3cff, speed: 2.4, size: 0.5, sizeEnd: 0.05,
          life: 0.6, gravity: -1.5, drag: 1.2,
        });
    }
    // bots storm damage
    for (const b of this.bots) {
      if (!b.alive) continue;
      const d = Math.hypot(b.pos.x - this.zoneCenter.x, b.pos.z - this.zoneCenter.z);
      if (d > this.zoneR) {
        b.hp -= dps * dt * 1.15;
        if (Math.random() < dt * 8)
          this.particles.spawn({
            x: b.pos.x, y: 1.2, z: b.pos.z, count: 1, color: 0x8a3cff,
            speed: 2, size: 0.4, sizeEnd: 0.05, life: 0.5, gravity: -1,
          });
        if (b.hp <= 0) this.killBot(b, null);
      }
    }
  }

  private updatePlayer(dt: number) {
    const w = WEAPONS[this.weapon];
    /* --- aim --- */
    if (this.input.usingTouch || !this.input.mouseAim) {
      const sx = this.input.stickAim.x;
      const sy = this.input.stickAim.y;
      if (Math.hypot(sx, sy) > 0.2) {
        const l = Math.hypot(sx, sy) || 1;
        const target = new THREE.Vector3(sx / l, 0, -sy / l);
        this.aim.lerp(target, Math.min(1, dt * 18)).normalize();
      }
      // touch aim assist: magnetize to the nearest visible hostile
      if (this.input.usingTouch) {
        let best: Bot | null = null;
        let bestDot = 0.9;
        for (const b of this.bots) {
          if (!b.alive) continue;
          const to = new THREE.Vector3().subVectors(b.pos, this.playerPos);
          const d = to.length();
          if (d > 55) continue;
          to.normalize();
          const dot = to.dot(this.aim);
          if (dot > bestDot) {
            bestDot = dot;
            best = b;
          }
        }
        if (best) {
          const to = new THREE.Vector3().subVectors(best.pos, this.playerPos).normalize();
          this.aim.lerp(to, Math.min(1, dt * 9)).normalize();
          this.assisted = best;
        } else this.assisted = null;
      }
    } else {
      this.raycaster.setFromCamera(
        new THREE.Vector2(this.input.ndc.x, this.input.ndc.y),
        this.camera,
      );
      const o = this.raycaster.ray.origin;
      const d = this.raycaster.ray.direction;
      if (Math.abs(d.y) > 1e-4) {
        const t = (1.15 - o.y) / d.y;
        if (t > 0) {
          const px = o.x + d.x * t;
          const pz = o.z + d.z * t;
          const dir = new THREE.Vector3(px - this.playerPos.x, 0, pz - this.playerPos.z);
          if (dir.lengthSq() > 0.04) this.aim.copy(dir.normalize());
        }
      }
      this.assisted = null;
    }

    /* --- movement --- */
    const ax = this.input.moveAxis;
    const move = new THREE.Vector3(ax.x, 0, -ax.y);
    const sprint = this.dashT > 0 ? 3.1 : 1;
    const speed = 9.4 * sprint;
    const accel = this.dashT > 0 ? 40 : 22;
    this.playerVel.lerp(move.clone().multiplyScalar(speed), Math.min(1, dt * accel));
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.particles.spawn({
        x: this.playerPos.x, y: 0.5, z: this.playerPos.z, count: 2,
        color: 0x35e0d0, speed: 1.5, size: 0.55, sizeEnd: 0.05, life: 0.35,
        gravity: -1, drag: 3,
      });
    }
    if (this.dashCd > 0) this.dashCd -= dt;
    if (
      this.input.dashQueued &&
      this.dashCd <= 0 &&
      move.lengthSq() > 0.02 &&
      this.hp > 0
    ) {
      this.input.dashQueued = false;
      this.dashT = 0.22;
      this.dashCd = 2.1;
      this.trauma = Math.max(this.trauma, 0.35);
      this.fovKick = 5;
      this.audio.dash();
      this.particles.spawn({
        x: this.playerPos.x, y: 0.35, z: this.playerPos.z, count: 20,
        color: 0xd9a86a, speed: 7, size: 0.6, sizeEnd: 0.04, life: 0.5,
        gravity: -6, drag: 2.2,
      });
    }
    this.playerPos.addScaledVector(this.playerVel, dt);
    this.playerPos.x = clamp(this.playerPos.x, -125, 125);
    this.playerPos.z = clamp(this.playerPos.z, -125, 125);
    resolveCollisions(this.playerPos, 0.6, this.world.colliders);

    /* --- weapon --- */
    if (this.fireCd > 0) this.fireCd -= dt;
    if (this.reloadT > 0) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        this.mag = w.mag;
        this.audio.reload();
      }
    }
    if (this.input.firing && this.reloadT <= 0 && this.fireCd <= 0) {
      if (this.mag > 0) this.fire();
      else this.reloadT = w.reload;
    } else if (this.mag <= 0 && this.reloadT <= 0) {
      this.reloadT = w.reload;
    }
    if (this.input.keys.has("KeyR") && this.mag < w.mag && this.reloadT <= 0) {
      this.reloadT = w.reload;
    }

    // walk animation
    const spd = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.walkPhase += dt * (2 + spd * 1.25);

    // muzzle light decay
    this.muzzleLight.intensity *= Math.exp(-14 * dt);
  }

  private assisted: Bot | null = null;

  private fire() {
    const w = WEAPONS[this.weapon];
    this.mag--;
    this.fireCd = 1 / w.rps;
    this.shotsFired++;
    this.audio.shot(w.id);
    this.trauma = Math.min(1.15, this.trauma + w.shake);
    this.fovKick = w.kick * 4;
    const muzzle = new THREE.Vector3(
      this.playerPos.x + this.aim.x * 1.25,
      1.2 + this.aim.y,
      this.playerPos.z + this.aim.z * 1.25,
    );
    this.muzzleLight.position.copy(muzzle);
    this.muzzleLight.intensity = w.id === "rail" ? 34 : 16;
    this.muzzleLight.color.setHex(w.tracer);

    // muzzle sparks
    this.particles.spawn({
      x: muzzle.x, y: muzzle.y, z: muzzle.z, count: w.id === "shotgun" ? 14 : 6,
      color: w.tracer, speed: 9, spread: 0.55, dir: this.aim, dirWeight: 2.4,
      size: 0.3, sizeEnd: 0.02, life: 0.2, gravity: -4,
    });

    let hitSomething = false;
    for (let p = 0; p < w.pellets; p++) {
      const spread = w.spread * (this.input.usingTouch ? 0.7 : 1);
      const dir = this.aim.clone();
      dir.x += rnd(-spread, spread);
      dir.z += rnd(-spread, spread);
      if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
      dir.normalize();
      const hit = this.raycast(
        muzzle.x, muzzle.y, muzzle.z, dir.x, dir.z, w.range,
      );
      hitSomething = hit.bot != null || hitSomething;
      const end = muzzle.clone().addScaledVector(dir, hit.dist);
      this.beams.spawn(muzzle, dir, hit.dist, w.tracer, w.id === "rail" ? 0.32 : 0.08, 0.1);
      if (hit.bot) {
        this.damageBot(hit.bot, w.dmg, dir, "YOU");
        this.shotsHit++;
        this.particles.spawn({
          x: end.x, y: end.y, z: end.z, count: 7, color: 0xff5a3a,
          speed: 6, size: 0.24, sizeEnd: 0.02, life: 0.32, gravity: -8,
        });
        this.hitMarkers.push({
          x: 0, y: 0, life: 0.22, crit: w.id === "rail" || w.id === "shotgun",
        });
      } else if (hit.crate) {
        this.damageCrate(hit.crate, w.dmg, end);
        this.particles.spawn({
          x: end.x, y: end.y, z: end.z, count: 6, color: 0xffb347,
          speed: 5, size: 0.22, sizeEnd: 0.02, life: 0.3, gravity: -8,
        });
      } else {
        this.particles.spawn({
          x: end.x, y: end.y, z: end.z, count: 5, color: 0xd9a86a,
          speed: 4.5, size: 0.3, sizeEnd: 0.02, life: 0.45, gravity: -7,
          dir, dirWeight: 1.4,
        });
      }
    }
    if (w.id === "rail") {
      this.flash = Math.max(this.flash, 0.28);
      this.flashColor = "rgba(53,224,208,";
    }
    void hitSomething;
  }

  /** hitscan against bots, crates and static cover */
  private raycast(
    ox: number, oy: number, oz: number, dx: number, dz: number, maxDist: number,
  ): { dist: number; bot: Bot | null; crate: Crate | null } {
    let best = maxDist;
    let bot: Bot | null = null;
    let crate: Crate | null = null;
    // bots (vertical cylinders)
    for (const b of this.bots) {
      if (!b.alive) continue;
      const ex = b.pos.x - ox;
      const ez = b.pos.z - oz;
      const proj = ex * dx + ez * dz;
      if (proj < 0 || proj > best) continue;
      const perp2 = ex * ex + ez * ez - proj * proj;
      if (perp2 > 0.55 * 0.55) continue;
      if (oy > 2.1) continue;
      best = proj;
      bot = b;
      crate = null;
    }
    // crates
    for (const c of this.crates) {
      if (c.dead) continue;
      const ex = c.pos.x - ox;
      const ez = c.pos.z - oz;
      const proj = ex * dx + ez * dz;
      if (proj < 0 || proj > best) continue;
      const perp2 = ex * ex + ez * ez - proj * proj;
      if (perp2 > 0.85 * 0.85) continue;
      if (oy > 1.2) continue;
      best = proj;
      crate = c;
      bot = null;
    }
    // static cover
    for (const col of this.world.colliders) {
      if (col.h < oy) continue;
      let t = -1;
      if (col.kind === 0) {
        const ex = col.x - ox;
        const ez = col.z - oz;
        const proj = ex * dx + ez * dz;
        const perp2 = ex * ex + ez * ez - proj * proj;
        const rr = col.r * col.r;
        if (perp2 > rr || proj <= 0) continue;
        const dt2 = Math.sqrt(rr - perp2);
        t = proj - dt2;
      } else {
        const tx1 = (col.x - col.hx - ox) / (dx || 1e-6);
        const tx2 = (col.x + col.hx - ox) / (dx || 1e-6);
        const tz1 = (col.z - col.hz - oz) / (dz || 1e-6);
        const tz2 = (col.z + col.hz - oz) / (dz || 1e-6);
        const tmin = Math.max(Math.min(tx1, tx2), Math.min(tz1, tz2));
        const tmax = Math.min(Math.max(tx1, tx2), Math.max(tz1, tz2));
        if (tmax < tmin || tmax < 0) continue;
        t = tmin < 0 ? 0 : tmin;
      }
      if (t >= 0 && t < best) {
        best = t;
        bot = null;
        crate = null;
      }
    }
    return { dist: Math.max(0.4, best), bot, crate };
  }

  private lineOfSight(from: THREE.Vector3, to: THREE.Vector3) {
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.001) return true;
    const nx = dx / len;
    const nz = dz / len;
    for (const col of this.world.colliders) {
      if (col.h < 1.2) continue;
      let hit = false;
      if (col.kind === 0) {
        const ex = col.x - from.x;
        const ez = col.z - from.z;
        const proj = ex * nx + ez * nz;
        if (proj < 0 || proj > len) continue;
        const perp2 = ex * ex + ez * ez - proj * proj;
        hit = perp2 < col.r * col.r;
      } else {
        const tx1 = (col.x - col.hx - from.x) / (nx || 1e-6);
        const tx2 = (col.x + col.hx - from.x) / (nx || 1e-6);
        const tz1 = (col.z - col.hz - from.z) / (nz || 1e-6);
        const tz2 = (col.z + col.hz - from.z) / (nz || 1e-6);
        const tmin = Math.max(Math.min(tx1, tx2), Math.min(tz1, tz2));
        const tmax = Math.min(Math.max(tx1, tx2), Math.max(tz1, tz2));
        hit = tmax >= tmin && tmin <= len && tmax >= 0;
      }
      if (hit) return false;
    }
    return true;
  }

  private damageBot(b: Bot, dmg: number, dir: THREE.Vector3, killer: string) {
    if (!b.alive) return;
    b.hp -= dmg;
    this.damageDealt += dmg;
    this.audio.hit();
    // hit reaction: tiny stagger toward the shot
    b.pos.x += dir.x * 0.07;
    b.pos.z += dir.z * 0.07;
    this.tShot.copy(b.pos).setY(1.3);
    this.addFloater(
      this.tShot, Math.round(dmg).toString(),
      killer === "YOU" ? "#ffdca8" : "#ff8a5a", killer === "YOU" ? 21 : 15,
    );
    this.killPulse = 1;
    if (b.hp <= 0) this.killBot(b, killer);
    else if (b.target === null && Math.random() < 0.9) {
      b.targetIsPlayer = true;
      b.target = this.playerPos.clone();
      b.retargetT = 1.2;
    }
  }

  private addFloater(world: THREE.Vector3, text: string, color: string, size: number) {
    const v = world.clone().project(this.camera);
    if (v.z > 1) return;
    this.floaters.push({
      x: (v.x * 0.5 + 0.5) * window.innerWidth,
      y: (-v.y * 0.5 + 0.5) * window.innerHeight,
      vy: 46,
      text,
      color,
      life: 0.75,
      maxLife: 0.75,
      size,
    });
  }

  private killBot(b: Bot, killer: string | null) {
    if (!b.alive) return;
    b.alive = false;
    b.deadT = 0;
    this.hitStop = 0.1;
    this.audio.kill();
    this.particles.spawn({
      x: b.pos.x, y: 1.2, z: b.pos.z, count: 42, color: 0xff7a1a,
      speed: 11, size: 0.7, sizeEnd: 0.03, life: 0.85, gravity: -12, drag: 2,
    });
    this.particles.spawn({
      x: b.pos.x, y: 1.4, z: b.pos.z, count: 16, color: 0x2a1a12,
      speed: 5, size: 0.9, sizeEnd: 0.1, life: 1.1, gravity: -14, drag: 1.2,
    });
    this.dropLoot(b.pos);

    if (killer === "YOU") {
      this.kills++;
      this.streak++;
      this.streakT = 5;
      this.combo = Math.min(5, this.combo + 1);
      this.comboT = 4;
      this.score += 480 * this.combo;
      this.trauma = Math.min(1.2, this.trauma + 0.55);
      this.flash = 0.16;
      this.flashColor = "rgba(255,179,71,";
      this.addFloater(b.pos.clone().setY(1.8), `+${480 * this.combo}`, "#35e0d0", 26);
      if (this.streak >= 2)
        this.cb.onBanner({
          id: this.bannerId++,
          text: `${this.streak}x KILL STREAK`,
          sub: `SCORE MULTIPLIER x${this.combo}`,
          tone: "ember",
        });
    }
    const aliveBots = this.bots.filter((x) => x.alive).length;
    this.cb.onFeed({
      id: this.feedId++,
      killer: killer ?? "STORM",
      victim: b.name,
      mine: killer === "YOU",
    });
    if (aliveBots <= 4 && aliveBots > 0)
      this.cb.onBanner({
        id: this.bannerId++,
        text: `${aliveBots + 1} OPERATIVES REMAIN`,
        tone: "danger",
      });
  }

  private damagePlayer(dmg: number, from: THREE.Vector3 | null, showDir = true) {
    if (this.state !== "running" && this.state !== "intro") return;
    let d = dmg;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, d);
      this.shield -= absorbed;
      d -= absorbed;
      this.particles.spawn({
        x: this.playerPos.x, y: 1.2, z: this.playerPos.z, count: 6,
        color: 0x35e0d0, speed: 4, size: 0.4, sizeEnd: 0.03, life: 0.3,
        gravity: -2,
      });
    }
    this.hp -= d;
    if (d > 0.4) {
      this.audio.hurt();
      this.trauma = Math.min(1.1, this.trauma + 0.16 + d * 0.006);
      this.flash = Math.min(0.7, this.flash + 0.18 + d * 0.004);
      this.flashColor = "rgba(255,40,30,";
      if (from && showDir) {
        const angle = Math.atan2(from.x - this.playerPos.x, from.z - this.playerPos.z);
        this.damageDirs.push({ angle, life: 1.1 });
      }
    }
  }

  private tDesired = new THREE.Vector3();
  private tToT = new THREE.Vector3();
  private tPerp = new THREE.Vector3();
  private tShot = new THREE.Vector3();

  private updateBots(dt: number) {
    for (const b of this.bots) {
      if (!b.alive) {
        // corpse settle
        b.deadT += dt;
        const g = b.actor.group;
        g.position.y = Math.max(-1.4, -b.deadT * 0.9);
        g.rotation.z += dt * 0.9;
        if (b.deadT > 3) {
          const s = Math.max(0.001, 1 - (b.deadT - 3) * 0.9);
          g.scale.setScalar(s);
          if (s <= 0.01) g.visible = false;
        }
        continue;
      }

      /* ----- zone pressure ----- */
      const toCx = this.zoneCenter.x - b.pos.x;
      const toCz = this.zoneCenter.z - b.pos.z;
      const distC = Math.hypot(toCx, toCz);
      const mustRotate = distC > this.zoneR - 8;

      /* ----- target selection (cheap: throttled + cached LOS) ----- */
      b.retargetT -= dt;
      if (b.retargetT <= 0) {
        b.retargetT = rnd(0.35, 0.7);
        let bestD = 62;
        let target: THREE.Vector3 | null = null;
        let targetBot: Bot | null = null;
        let isPlayer = false;
        if (
          this.graceT <= 0 &&
          b.pos.distanceTo(this.playerPos) < bestD &&
          this.lineOfSight(b.pos, this.playerPos)
        ) {
          bestD = b.pos.distanceTo(this.playerPos);
          target = this.playerPos;
          isPlayer = true;
        }
        for (const o of this.bots) {
          if (o === b || !o.alive) continue;
          const d = b.pos.distanceTo(o.pos);
          if (d < bestD && this.lineOfSight(b.pos, o.pos)) {
            bestD = d;
            target = o.pos;
            targetBot = o;
            isPlayer = false;
          }
        }
        b.target = target;
        b.targetBot = targetBot;
        b.targetIsPlayer = isPlayer;
        b.los = !!target;
      }

      const tgt = b.target;
      const desired = this.tDesired.set(0, 0, 0);
      if (mustRotate) {
        desired.set(toCx, 0, toCz);
        if (desired.lengthSq() < 1e-6) desired.set(1, 0, 0);
        desired.normalize();
        if (Math.random() < dt * 3) b.strafe *= -1;
        const a = b.strafe * 0.4;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const x = desired.x;
        const z = desired.z;
        desired.x = x * ca - z * sa;
        desired.z = x * sa + z * ca;
      } else if (tgt) {
        const toT = this.tToT.subVectors(tgt, b.pos);
        toT.y = 0;
        const d = toT.length() || 1;
        toT.divideScalar(d);
        b.strafeT -= dt;
        if (b.strafeT <= 0) {
          b.strafeT = rnd(0.8, 2.2);
          b.strafe *= -1;
        }
        const closing = d > b.range ? 1 : d < b.range * 0.55 ? -1 : 0;
        const perp = this.tPerp.set(-toT.z, 0, toT.x);
        desired.copy(toT).multiplyScalar(closing).addScaledVector(perp, b.strafe * 0.85);
        if (desired.lengthSq() > 1e-4) desired.normalize();
        b.aim.lerp(toT, Math.min(1, dt * 5)).normalize();
      } else {
        b.wanderT -= dt;
        if (b.wanderT <= 0 || b.pos.distanceTo(b.wander) < 3) {
          b.wanderT = rnd(2.5, 6);
          const a = Math.random() * Math.PI * 2;
          const r = rnd(0, Math.max(10, this.zoneR * 0.75));
          b.wander.set(
            this.zoneCenter.x + Math.cos(a) * r, 0,
            this.zoneCenter.z + Math.sin(a) * r,
          );
        }
        const toW = this.tToT.subVectors(b.wander, b.pos).setY(0);
        if (toW.lengthSq() > 1) {
          toW.normalize();
          desired.copy(toW);
          b.aim.lerp(toW, Math.min(1, dt * 2.4)).normalize();
        }
      }

      const step = b.speed * (mustRotate ? 1.18 : 1) * dt;
      const bx = b.pos.x;
      const bz = b.pos.z;
      b.pos.addScaledVector(desired, step);
      resolveCollisions(b.pos, 0.6, this.world.colliders);
      b.pos.x = clamp(b.pos.x, -125, 125);
      b.pos.z = clamp(b.pos.z, -125, 125);
      // unstick: if barely moved, pick a new heading
      if (Math.hypot(b.pos.x - bx, b.pos.z - bz) < step * 0.25) b.wanderT = 0;
      b.walk += dt * (1 + b.speed);

      /* ----- shooting ----- */
      if (b.fireCd > 0) b.fireCd -= dt;
      const dist = tgt ? b.pos.distanceTo(tgt) : 1e9;
      if (this.graceT <= 0 && b.los && tgt && dist < b.range + 14 && b.fireCd <= 0) {
        const phaseSkill = 1 + this.phase * 0.32;
        const accuracy = (0.05 + b.skill * 0.05) / phaseSkill;
        const jitter = 0.05 + accuracy * 3.6;
        const dir = this.tToT.subVectors(tgt, b.pos).setY(0).normalize();
        dir.x += rnd(-jitter, jitter);
        dir.z += rnd(-jitter, jitter);
        if (dir.lengthSq() < 1e-5) dir.set(0, 0, 1);
        dir.normalize();
        const burst = Math.random() < 0.35 ? 3 : 1;
        b.burst = burst;
        b.fireCd = (burst > 1 ? 0.42 : rnd(0.6, 1.3)) / phaseSkill;
        this.tShot.set(b.pos.x + dir.x * 1.1, 1.2, b.pos.z + dir.z * 1.1);
        this.spawnBullet(
          this.tShot,
          dir,
          62 + b.skill * 12,
          7 + b.skill * 5 + this.phase * 1.4,
          false,
          b,
          0xff5a2a,
        );
        this.audio.enemyShot();
        if (Math.random() < 0.35)
          this.particles.spawn({
            x: b.pos.x + dir.x, y: 1.2, z: b.pos.z + dir.z, count: 3,
            color: 0xff7a1a, speed: 5, size: 0.22, sizeEnd: 0.02, life: 0.16,
            gravity: -3,
          });
      }
    }
  }

  private spawnBullet(
    pos: THREE.Vector3, dir: THREE.Vector3, speed: number, dmg: number,
    fromPlayer: boolean, owner: Bot | null, color: number,
  ) {
    let b = this.bullets.find((x) => !x.active);
    if (!b) {
      if (this.bullets.length >= 140) return;
      b = {
        pos: new THREE.Vector3(), dir: new THREE.Vector3(), speed, dmg,
        life: 0, fromPlayer, owner, color, active: false,
      };
      this.bullets.push(b);
    }
    b.pos.copy(pos);
    b.dir.copy(dir).normalize();
    b.speed = speed;
    b.dmg = dmg;
    b.life = 2.4;
    b.fromPlayer = fromPlayer;
    b.owner = owner;
    b.color = color;
    b.active = true;
  }

  private updateBullets(dt: number) {
    let visible = 0;
    for (const b of this.bullets) {
      if (!b.active) continue;
      b.life -= dt;
      const step = b.speed * dt;
      // sub-step fast projectiles so thin cover can never be tunnelled through
      const steps = Math.max(1, Math.min(4, Math.ceil(step / 0.45)));
      const sub = step / steps;
      for (let st = 0; st < steps && b.active; st++) {
        b.pos.addScaledVector(b.dir, sub);

        // static cover
        if (pointInCollider(b.pos.x, b.pos.y, b.pos.z, this.world.colliders)) {
          this.particles.spawn({
            x: b.pos.x, y: b.pos.y, z: b.pos.z, count: 4, color: 0xd9a86a,
            speed: 4, size: 0.24, sizeEnd: 0.02, life: 0.3, gravity: -7,
          });
          b.active = false;
          break;
        }
        // supply crates
        for (const c of this.crates) {
          if (c.dead) continue;
          if (
            Math.abs(b.pos.x - c.pos.x) < 0.8 &&
            Math.abs(b.pos.z - c.pos.z) < 0.8 &&
            b.pos.y < 1.2
          ) {
            this.damageCrate(c, b.dmg, b.pos);
            b.active = false;
            break;
          }
        }
        if (!b.active) break;

        // player
        if (!b.fromPlayer) {
          const dx = b.pos.x - this.playerPos.x;
          const dz = b.pos.z - this.playerPos.z;
          if (dx * dx + dz * dz < 0.62 * 0.62 && b.pos.y < 2.1) {
            this.damagePlayer(b.dmg, b.pos);
            this.particles.spawn({
              x: b.pos.x, y: b.pos.y, z: b.pos.z, count: 8, color: 0xff3b30,
              speed: 5, size: 0.28, sizeEnd: 0.02, life: 0.3, gravity: -6,
            });
            b.active = false;
            break;
          }
        }
        // hostiles — bots eliminate each other too, which sells the royale
        for (const bot of this.bots) {
          if (!bot.alive || bot === b.owner) continue;
          const dx = b.pos.x - bot.pos.x;
          const dz = b.pos.z - bot.pos.z;
          if (dx * dx + dz * dz < 0.66 * 0.66 && b.pos.y < 2.1) {
            const killer = b.fromPlayer ? "YOU" : b.owner ? b.owner.name : "STORM";
            this.damageBot(bot, b.dmg, b.dir, killer);
            b.active = false;
            break;
          }
        }
      }
      if (b.life <= 0 || b.pos.y < 0 || b.pos.length() > 200) b.active = false;
      if (b.active) {
        this.bulletBeams.set(visible, b.pos, b.dir, 3.4, 0.14, b.color, 1);
        visible++;
      }
    }
    this.bulletBeams.hideFrom(visible);
    this.bulletBeams.flush();
  }

  private updatePickups(dt: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      if (p.taken) continue;
      p.spin += dt * 2.2;
      p.mesh.rotation.y = p.spin;
      p.mesh.position.y = 0.9 + Math.sin(p.spin * 1.6) * 0.12;
      const d = Math.hypot(p.pos.x - this.playerPos.x, p.pos.z - this.playerPos.z);
      if (d < 1.9) {
        p.taken = true;
        this.scene.remove(p.mesh);
        this.pickups.splice(i, 1);
        this.applyPickup(p.kind, p.weapon);
      }
    }
  }

  private applyPickup(kind: Pickup["kind"], weapon?: WeaponId) {
    this.audio.pickup();
    this.score += 60;
    this.flash = 0.12;
    if (kind === "health") {
      this.hp = Math.min(100, this.hp + 40);
      this.cb.onBanner({ id: this.bannerId++, text: "+40 INTEGRITY", tone: "signal" });
      this.particles.spawn({
        x: this.playerPos.x, y: 1, z: this.playerPos.z, count: 20,
        color: 0x4ade80, speed: 5, size: 0.35, sizeEnd: 0.02, life: 0.6, gravity: -4,
      });
    } else if (kind === "shield") {
      this.shield = Math.min(100, this.shield + 55);
      this.cb.onBanner({ id: this.bannerId++, text: "+55 SHIELD", tone: "signal" });
      this.particles.spawn({
        x: this.playerPos.x, y: 1, z: this.playerPos.z, count: 22,
        color: 0x35e0d0, speed: 5, size: 0.35, sizeEnd: 0.02, life: 0.6, gravity: -4,
      });
    } else if (weapon) {
      this.weapon = weapon;
      this.bestWeapon = weapon;
      this.mag = WEAPONS[weapon].mag;
      this.reloadT = 0;
      this.cb.onBanner({
        id: this.bannerId++,
        text: WEAPONS[weapon].name,
        sub: "WEAPON ACQUIRED",
        tone: "ember",
      });
      this.particles.spawn({
        x: this.playerPos.x, y: 1, z: this.playerPos.z, count: 24,
        color: WEAPONS[weapon].tracer, speed: 5, size: 0.4, sizeEnd: 0.02,
        life: 0.6, gravity: -4,
      });
    }
  }

  private damageCrate(c: Crate, dmg: number, at: THREE.Vector3) {
    c.hp -= dmg;
    this.trauma = Math.min(1, this.trauma + 0.08);
    this.particles.spawn({
      x: at.x, y: at.y, z: at.z, count: 5, color: 0xffb347, speed: 5,
      size: 0.25, sizeEnd: 0.02, life: 0.3, gravity: -8,
    });
    if (c.hp <= 0 && !c.dead) {
      c.dead = true;
      this.audio.explosion();
      this.trauma = Math.min(1.2, this.trauma + 0.5);
      this.flash = 0.22;
      this.flashColor = "rgba(255,140,60,";
      this.particles.spawn({
        x: c.pos.x, y: 0.7, z: c.pos.z, count: 40, color: 0xff7a1a,
        speed: 12, size: 0.8, sizeEnd: 0.04, life: 0.9, gravity: -14, drag: 1.8,
      });
      this.particles.spawn({
        x: c.pos.x, y: 0.6, z: c.pos.z, count: 18, color: 0x3a2a1e,
        speed: 7, size: 1, sizeEnd: 0.2, life: 1.2, gravity: -13, drag: 1.2,
      });
      this.scene.remove(c.mesh);
      // loot pops out
      const roll = Math.random();
      const kind = roll < 0.5 ? "weapon" : roll < 0.8 ? "health" : "shield";
      const w: WeaponId | undefined =
        kind === "weapon"
          ? (["smg", "shotgun", "rail"] as WeaponId[])[Math.floor(Math.random() * 3)]
          : undefined;
      const mesh = this.makePickupMesh(kind, w);
      mesh.position.copy(c.pos).setY(0.9);
      this.scene.add(mesh);
      this.pickups.push({
        kind, pos: c.pos.clone().setY(0.9), mesh, taken: false, spin: 0, weapon: w,
      });
    }
  }

  private updateCrates(dt: number) {
    for (const c of this.crates) {
      if (c.dead) continue;
      c.mesh.rotation.y += dt * 0.4;
      c.mesh.position.y = 0.55 + Math.sin(this.time * 1.5 + c.pos.x) * 0.05;
    }
  }

  /* ------------------------------------------------------------------ */
  /* presentation                                                        */
  /* ------------------------------------------------------------------ */

  private updateVisuals(dt: number) {
    void dt;
    // player transform
    const g = this.player.group;
    const introY = this.state === "intro" ? g.position.y : 0;
    g.position.set(this.playerPos.x, introY, this.playerPos.z);
    g.rotation.y = Math.atan2(this.aim.x, this.aim.z);
    const spd = Math.hypot(this.playerVel.x, this.playerVel.z);
    const wobble = Math.sin(this.walkPhase * 2) * 0.035 * Math.min(1, spd / 6);
    g.position.y += wobble;
    g.rotation.z = Math.sin(this.walkPhase) * 0.045 * Math.min(1, spd / 8);
    this.player.legs[0].rotation.x = Math.sin(this.walkPhase * 2) * 0.85 * Math.min(1, spd / 7);
    this.player.legs[1].rotation.x = -Math.sin(this.walkPhase * 2) * 0.85 * Math.min(1, spd / 7);
    this.player.torso.rotation.x = this.reloadT > 0 ? 0.12 : 0;

    // bots
    for (const b of this.bots) {
      if (!b.actor.group.visible && !b.alive) continue;
      const bg = b.actor.group;
      if (b.alive) {
        bg.position.set(b.pos.x, 0, b.pos.z);
        bg.rotation.y = Math.atan2(b.aim.x, b.aim.z);
        const moving = b.walk;
        bg.position.y = Math.sin(moving * 2) * 0.03;
        b.actor.legs[0].rotation.x = Math.sin(moving * 2) * 0.8;
        b.actor.legs[1].rotation.x = -Math.sin(moving * 2) * 0.8;
      } else {
        bg.position.x = b.pos.x;
        bg.position.z = b.pos.z;
      }
    }
  }

  private updateCamera(dt: number) {
    if (this.state === "idle") return;
    this.overT += dt;
    const aimLead = 5.2;
    const focus = new THREE.Vector3(
      this.playerPos.x + this.aim.x * aimLead,
      1.2,
      this.playerPos.z + this.aim.z * aimLead,
    );
    const dist = this.state === "over" ? 26 : 19.5;
    const height = this.state === "over" ? 17 : 21;
    const desired = new THREE.Vector3(focus.x, focus.y + height, focus.z + dist);
    if (this.state === "intro") {
      const t = clamp(this.introT / 1.05, 0, 1);
      desired.y += (1 - t) * 34;
      desired.z += (1 - t) * 26;
    }
    const lerp = Math.min(1, dt * (this.state === "intro" ? 4.5 : 9));
    this.camera.position.lerp(desired, lerp);

    const lookTarget = focus.clone();
    lookTarget.y += 1;
    this.camera.lookAt(lookTarget);

    // shake
    const s = this.trauma * this.trauma;
    if (s > 0.0001) {
      this.camera.position.x += rnd(-1, 1) * s * 1.1;
      this.camera.position.y += rnd(-1, 1) * s * 0.75;
      this.camera.position.z += rnd(-1, 1) * s * 1.1;
      this.camera.rotation.z += rnd(-1, 1) * s * 0.055;
    }
    const fov = (this.mobile ? 60 : 55) + this.fovKick + s * 3;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }

  /* ------------------------------ 2D HUD ------------------------------ */

  private drawOverlay(dt: number) {
    const ctx = this.octx;
    const W = window.innerWidth;
    const H = window.innerHeight;
    ctx.clearRect(0, 0, W, H);
    if (this.state === "idle") return;

    const hpFrac = clamp(this.hp / 100, 0, 1);

    /* vignette */
    const grd = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.34, W / 2, H / 2, Math.max(W, H) * 0.75);
    const vig = 0.5 + (1 - hpFrac) * 0.35;
    grd.addColorStop(0, "rgba(10,5,3,0)");
    grd.addColorStop(1, `rgba(12,4,2,${vig})`);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);

    if (hpFrac < 0.35 && this.state === "running") {
      const pulse = 0.16 + Math.sin(this.time * 6) * 0.08;
      const rg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.7);
      rg.addColorStop(0, "rgba(255,0,0,0)");
      rg.addColorStop(1, `rgba(255,20,10,${pulse})`);
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }

    if (this.flash > 0.002) {
      ctx.fillStyle = this.flashColor + (this.flash * 0.42).toFixed(3) + ")";
      ctx.fillRect(0, 0, W, H);
    }

    if (this.state === "running" || this.state === "intro") {
      this.drawEnemyMarkers(ctx, W, H);
      this.drawRadar(ctx, W, H);
      this.drawCrosshair(ctx);
      this.drawFloaters(ctx);
      this.drawDamageDirs(ctx, W, H);
      this.drawZoneArrow(ctx, W, H);
    }
    void dt;
  }

  private drawCrosshair(ctx: CanvasRenderingContext2D) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    let cx = W / 2;
    let cy = H / 2;
    if (!this.input.usingTouch && this.input.mouseAim) {
      cx = ((this.input.ndc.x + 1) / 2) * W;
      cy = ((1 - this.input.ndc.y) / 2) * H;
    } else if (this.assisted) {
      const v = this.assisted.pos.clone().setY(1.3).project(this.camera);
      cx = (v.x * 0.5 + 0.5) * W;
      cy = (-v.y * 0.5 + 0.5) * H;
    } else return;

    const spread = 7 + this.fovKick * 1.4 + (this.reloadT > 0 ? 8 : 0);
    const kill = this.killPulse;
    ctx.strokeStyle = `rgba(255,199,120,${0.85})`;
    ctx.lineWidth = 2;
    for (const [dx, dy] of [
      [1, 0], [-1, 0], [0, 1], [0, -1],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx + dx * spread, cy + dy * spread);
      ctx.lineTo(cx + dx * (spread + 9 + kill * 8), cy + dy * (spread + 9 + kill * 8));
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(255,240,210,0.9)";
    ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);

    for (const hm of this.hitMarkers) {
      const a = hm.life / 0.22;
      ctx.strokeStyle = `rgba(255,120,60,${a})`;
      ctx.lineWidth = 2.5;
      const r = 10 + (1 - a) * 8;
      for (const [dx, dy] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        ctx.beginPath();
        ctx.moveTo(cx + dx * r * 0.5, cy + dy * r * 0.5);
        ctx.lineTo(cx + dx * r, cy + dy * r);
        ctx.stroke();
      }
    }
  }

  private drawEnemyMarkers(ctx: CanvasRenderingContext2D, W: number, H: number) {
    const v = new THREE.Vector3();
    let arrows = 0;
    for (const b of this.bots) {
      if (!b.alive) continue;
      const d = b.pos.distanceTo(this.playerPos);
      if (d > 78) continue;
      v.copy(b.pos).setY(1.7).project(this.camera);
      const sx = (v.x * 0.5 + 0.5) * W;
      const sy = (-v.y * 0.5 + 0.5) * H;
      const onScreen = v.z < 1 && sx > 10 && sx < W - 10 && sy > 10 && sy < H - 10;
      if (onScreen) {
        const size = clamp(28 - d * 0.2, 11, 26);
        const alpha = clamp(1 - d / 90, 0.25, 0.95);
        ctx.strokeStyle = `rgba(255,122,26,${alpha})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        // broken bracket
        ctx.moveTo(sx - size, sy - size * 0.55);
        ctx.lineTo(sx - size, sy - size);
        ctx.lineTo(sx - size * 0.55, sy - size);
        ctx.moveTo(sx + size * 0.55, sy - size);
        ctx.lineTo(sx + size, sy - size);
        ctx.lineTo(sx + size, sy - size * 0.55);
        ctx.moveTo(sx + size, sy + size * 0.55);
        ctx.lineTo(sx + size, sy + size);
        ctx.lineTo(sx + size * 0.55, sy + size);
        ctx.moveTo(sx - size * 0.55, sy + size);
        ctx.lineTo(sx - size, sy + size);
        ctx.lineTo(sx - size, sy + size * 0.55);
        ctx.stroke();
        // health bar
        const bw = size * 1.7;
        const frac = clamp(b.hp / b.maxHp, 0, 1);
        ctx.fillStyle = "rgba(0,0,0,0.55)";
        ctx.fillRect(sx - bw / 2, sy + size + 5, bw, 4);
        ctx.fillStyle = frac > 0.5 ? "#ff7a1a" : "#ff3b30";
        ctx.fillRect(sx - bw / 2, sy + size + 5, bw * frac, 4);
        if (b === this.assisted) {
          ctx.strokeStyle = "rgba(53,224,208,0.95)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy, size * 1.5, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (arrows < 3 && d < 60) {
        arrows++;
        const ang = Math.atan2(sy - H / 2, sx - W / 2);
        const rad = Math.min(W, H) * 0.42;
        const ax = W / 2 + Math.cos(ang) * rad;
        const ay = H / 2 + Math.sin(ang) * rad;
        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(ang);
        ctx.fillStyle = "rgba(255,122,26,0.85)";
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(-6, 6);
        ctx.lineTo(-6, -6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawRadar(ctx: CanvasRenderingContext2D, W: number, H: number) {
    const R = this.mobile ? 46 : 58;
    const cx = W / 2;
    const cy = H - R - (this.mobile ? 26 : 18);
    const scale = R / 95;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(12,8,6,0.55)";
    ctx.fill();
    ctx.clip();
    // safe zone
    const zr = this.zoneR * scale;
    const zx = cx + (this.zoneCenter.x - this.playerPos.x) * scale;
    const zy = cy + (this.zoneCenter.z - this.playerPos.z) * scale;
    ctx.strokeStyle = "rgba(255,122,26,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(zx, zy, Math.min(zr, R * 3), 0, Math.PI * 2);
    ctx.stroke();
    if (zr < R * 3) {
      ctx.fillStyle = "rgba(255,122,26,0.07)";
      ctx.fill();
    }
    // crates
    ctx.fillStyle = "rgba(255,179,71,0.85)";
    for (const c of this.crates) {
      if (c.dead) continue;
      const px = cx + (c.pos.x - this.playerPos.x) * scale;
      const py = cy + (c.pos.z - this.playerPos.z) * scale;
      ctx.fillRect(px - 1.6, py - 1.6, 3.2, 3.2);
    }
    // hostiles
    for (const b of this.bots) {
      if (!b.alive) continue;
      const px = cx + (b.pos.x - this.playerPos.x) * scale;
      const py = cy + (b.pos.z - this.playerPos.z) * scale;
      if (Math.hypot(px - cx, py - cy) > R) continue;
      ctx.fillStyle = "#ff3b30";
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    // player + aim
    ctx.fillStyle = "#35e0d0";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.closePath();
    ctx.fill();
    // storm direction line
    const sd = Math.atan2(this.zoneCenter.z - this.playerPos.z, this.zoneCenter.x - this.playerPos.x);
    ctx.strokeStyle = "rgba(53,224,208,0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(sd) * R * 0.8, cy + Math.sin(sd) * R * 0.8);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = "rgba(255,122,26,0.4)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
  }

  private drawFloaters(ctx: CanvasRenderingContext2D) {
    for (const f of this.floaters) {
      const t = f.life / f.maxLife;
      ctx.save();
      ctx.globalAlpha = clamp(t * 1.4, 0, 1);
      ctx.font = `700 ${f.size}px "Chakra Petch", sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.6)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    }
  }

  private drawDamageDirs(ctx: CanvasRenderingContext2D, W: number, H: number) {
    for (const d of this.damageDirs) {
      const a = d.life / 1.1;
      const camYaw = Math.atan2(
        this.playerPos.x - this.camera.position.x,
        this.playerPos.z - this.camera.position.z,
      );
      const rel = d.angle - camYaw + Math.PI;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.rotate(-rel);
      ctx.strokeStyle = `rgba(255,40,30,${a})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(W, H) * 0.16, -Math.PI / 2 - 0.5, -Math.PI / 2 + 0.5);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawZoneArrow(ctx: CanvasRenderingContext2D, W: number, H: number) {
    if (!this.outside) return;
    const t = (Math.sin(this.time * 8) * 0.5 + 0.5) * 0.5 + 0.5;
    ctx.save();
    ctx.translate(W / 2, H * 0.2);
    const ang = Math.atan2(
      this.zoneCenter.z - this.playerPos.z,
      this.zoneCenter.x - this.playerPos.x,
    );
    ctx.rotate(-ang - Math.PI / 2);
    ctx.fillStyle = `rgba(255,60,40,${t})`;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(18, 12);
    ctx.lineTo(0, 4);
    ctx.lineTo(-18, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '700 15px "Chakra Petch", sans-serif';
    ctx.textAlign = "center";
    ctx.fillStyle = `rgba(255,90,60,${t})`;
    const dist = Math.hypot(
      this.playerPos.x - this.zoneCenter.x, this.playerPos.z - this.zoneCenter.z,
    ) - this.zoneR;
    ctx.fillText(`LEAVING THE SIGNAL · ${Math.round(dist)}m`, W / 2, H * 0.2 + 46);
  }

  /* ------------------------------------------------------------------ */
  /* HUD plumbing                                                        */
  /* ------------------------------------------------------------------ */

  private pushHud() {
    const alive = this.bots.filter((b) => b.alive).length + (this.hp > 0 ? 1 : 0);
    const p = ZONE_PHASES[this.phase];
    const remaining = this.shrinking
      ? Math.max(0, p.shrink - this.phaseT)
      : Math.max(0, p.hold - this.phaseT);
    const h: HudState = {
      hp: Math.max(0, Math.round(this.hp)),
      maxHp: 100,
      shield: Math.round(this.shield),
      weapon: this.weapon,
      mag: this.mag,
      magSize: WEAPONS[this.weapon].mag,
      reloading: this.reloadT > 0 ? 1 - this.reloadT / WEAPONS[this.weapon].reload : 0,
      kills: this.kills,
      alive,
      total: this.bots.length + 1,
      phase: this.phase + 1,
      phaseLabel: this.shrinking ? "CLOSING" : "STABLE",
      phaseTime: remaining,
      phaseFrac: 1 - clamp(remaining / (this.shrinking ? p.shrink : p.hold), 0, 1),
      shrinking: this.shrinking,
      outside: this.outside,
      score: Math.floor(this.score),
      combo: this.combo,
      streak: this.streak,
      time: this.time - this.startTime,
      fps: Math.round(this.fps),
      dashCd: Math.max(0, this.dashCd / 2.1),
      distanceToZone: Math.round(
        Math.hypot(this.playerPos.x - this.zoneCenter.x, this.playerPos.z - this.zoneCenter.z) - this.zoneR,
      ),
    };
    this.cb.onHud(h);
  }
}

/* -------------------------------------------------------------------- */
/* collision helpers                                                     */
/* -------------------------------------------------------------------- */

export function resolveCollisions(
  pos: THREE.Vector3,
  radius: number,
  cols: Collider[],
) {
  for (const c of cols) {
    if (c.kind === 0) {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + radius;
      if (d < min) {
        if (d < 1e-4) {
          pos.x += min;
        } else {
          const p = (min - d) / d;
          pos.x += dx * p;
          pos.z += dz * p;
        }
      }
    } else {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const px = c.hx + radius - Math.abs(dx);
      const pz = c.hz + radius - Math.abs(dz);
      if (px > 0 && pz > 0) {
        if (px < pz) pos.x += (dx < 0 ? -1 : 1) * px;
        else pos.z += (dz < 0 ? -1 : 1) * pz;
      }
    }
  }
}

export function pointInCollider(
  x: number, y: number, z: number, cols: Collider[],
) {
  for (const c of cols) {
    if (y > c.h) continue;
    if (c.kind === 0) {
      if (Math.hypot(x - c.x, z - c.z) < c.r) return true;
    } else if (Math.abs(x - c.x) < c.hx && Math.abs(z - c.z) < c.hz) return true;
  }
  return false;
}
