export type WeaponId = "rifle" | "smg" | "shotgun" | "rail";

export interface Weapon {
  id: WeaponId;
  name: string;
  short: string;
  dmg: number;
  rps: number;
  spread: number;
  pellets: number;
  mag: number;
  reload: number;
  range: number;
  tracer: number;
  kick: number;
  shake: number;
  pierce: number;
}

export const WEAPONS: Record<WeaponId, Weapon> = {
  rifle: {
    id: "rifle",
    name: "MK-7 SCRAP RIFLE",
    short: "RIFLE",
    dmg: 21,
    rps: 7.5,
    spread: 0.016,
    pellets: 1,
    mag: 30,
    reload: 1.15,
    range: 90,
    tracer: 0xffb347,
    kick: 0.5,
    shake: 0.1,
    pierce: 1,
  },
  smg: {
    id: "smg",
    name: "VIPER SMG",
    short: "SMG",
    dmg: 12,
    rps: 14,
    spread: 0.055,
    pellets: 1,
    mag: 40,
    reload: 1.0,
    range: 55,
    tracer: 0xffe08a,
    kick: 0.3,
    shake: 0.07,
    pierce: 1,
  },
  shotgun: {
    id: "shotgun",
    name: "BREACH 12 SHOTGUN",
    short: "SHOTGUN",
    dmg: 13,
    rps: 1.5,
    spread: 0.15,
    pellets: 8,
    mag: 6,
    reload: 1.5,
    range: 32,
    tracer: 0xff7a1a,
    kick: 1.5,
    shake: 0.28,
    pierce: 1,
  },
  rail: {
    id: "rail",
    name: "ARC-9 RAILGUN",
    short: "RAILGUN",
    dmg: 95,
    rps: 0.9,
    spread: 0.0,
    pellets: 1,
    mag: 4,
    reload: 1.8,
    range: 140,
    tracer: 0x35e0d0,
    kick: 1.2,
    shake: 0.34,
    pierce: 3,
  },
};

export interface HudState {
  hp: number;
  maxHp: number;
  shield: number;
  weapon: WeaponId;
  mag: number;
  magSize: number;
  reloading: number;
  kills: number;
  alive: number;
  total: number;
  phase: number;
  phaseLabel: string;
  phaseTime: number;
  phaseFrac: number;
  shrinking: boolean;
  outside: boolean;
  score: number;
  combo: number;
  streak: number;
  time: number;
  fps: number;
  dashCd: number;
  distanceToZone: number;
}

export interface KillFeedItem {
  id: number;
  killer: string;
  victim: string;
  mine: boolean;
}

export interface Banner {
  id: number;
  text: string;
  sub?: string;
  tone: "ember" | "signal" | "danger";
}

export interface RunResult {
  win: boolean;
  placement: number;
  total: number;
  kills: number;
  timeAlive: number;
  score: number;
  bestWeapon: WeaponId;
  accuracy: number;
  shotsFired: number;
  damageDealt: number;
}

export interface ScoreEntry {
  score: number;
  kills: number;
  placement: number;
  total: number;
  survived: number;
  weapon: WeaponId;
  win: boolean;
  date: number;
}
