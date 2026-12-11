<div align="center">

# 🏜️ DUSTFALL — LAST SIGNAL

### *A 3D Survival Battle Royale in a Single Self-Contained File*

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=000000)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Vite](https://img.shields.io/badge/Vite-7-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-ff7a1a?style=for-the-badge)](LICENSE)

*21 operatives, one beacon, and a wall of dust that eats the map.*  
*Drop into Basin 7 at golden hour, scavenge ruined outposts, and outlast 20 hostile operatives in fast 3-minute matches.*

</div>

---

## ⚡ Overview

**DUSTFALL — Last Signal** is a browser-first 3D tactical survival battle royale built with **Three.js**, **React 19**, **TypeScript**, and **Tailwind CSS v4**. Every visual texture and sound effect is **synthesized procedurally at runtime**—requiring zero external asset downloads—and compiles via `vite-plugin-singlefile` into a single portable HTML bundle.

> **Instant Action:** You drop from the sky with a rifle in hand, land in a golden-hour desert basin, and engage hostiles and destructible supply crates within seconds.

---

## ✨ Key Features

- **🌵 Procedural 3D PBR Desert Arena** — Wind-rippled sand albedo and derived normal maps, ACES filmic tone mapping, exponential atmospheric fog, golden-hour directional shadows, and instanced outcrops, ruins, and cover.
- **🌪️ Six-Phase Collapsing Storm** — A violet-static storm cylinder closes inward across six escalating phases around the central Relay Tower, dealing escalating DPS outside the safe zone while rewarding high-risk storm play (`+55 pts/s`).
- **🤖 20 Autonomous AI Operatives** — Hostiles patrol, loot, take cover, and fight each other in real time with visible, dodgeable projectiles—creating authentic third-party firefights.
- **🔫 Four Distinct Weapons & Tiered Loot** — Crack open destructible supply crates or eliminate operatives for weapon upgrades, integrity packs, and shield cells.
- **💥 Crisp Combat Feel & Juice** — Quadratic trauma screenshake, elimination hitstop (`0.1 s` at `32%` timescale, `0.35 s` on victory), weapon-specific FOV kick, muzzle point-light flashes, additive tracers, floating damage numbers, directional hit arcs, and a tactical radar.
- **🔊 100% Procedural WebAudio Engine** — Runtime-synthesized gunshots (bandpass-filtered noise bursts + pitch sweeps), shield/hull impacts, reload clicks, storm wind ambience, dynamics compressor, and a low-integrity heartbeat.
- **📱 Cross-Platform Controls & Adaptive 60 FPS** — Unified input supporting keyboard + mouse on desktop and dual virtual joysticks with aim assist on touch devices, backed by automatic DPR scaling (`0.62–2.0`) and pooled `InstancedMesh` rendering.
- **🏆 Built-In Design Dossier & Local Records** — In-game Design Dossier (Concept, Mechanics, Roadmap, Tech) and persistent browser leaderboard tracking score, kills, placement, survival time, and top weapon.

---

## 🔫 Arsenal

Weapons are equipped from your starting drop (`MK-7 Scrap Rifle`) or looted from destructible crates and eliminated hostiles:

| Weapon | Tag | Damage | Fire Rate | Magazine | Reload | Range | Pierce | Role |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| **MK-7 SCRAP RIFLE** | `RIFLE` | `21` | `7.5 / s` | `30` | `1.15 s` | `90 m` | `1` | All-round mid-range workhorse |
| **VIPER SMG** | `SMG` | `12` | `14.0 / s` | `40` | `1.00 s` | `55 m` | `1` | High-mobility close-range pressure |
| **BREACH 12 SHOTGUN** | `SHOTGUN` | `13 × 8` | `1.5 / s` | `6` | `1.50 s` | `32 m` | `1` | Devastating cover-cracking burst |
| **ARC-9 RAILGUN** | `RAILGUN` | `95` | `0.9 / s` | `4` | `1.80 s` | `140 m` | `3` | Pinpoint, piercing, screen-shaking |

---

## 🌪️ Storm Collapse Schedule

The safe zone tightens across **6 phases** toward the central Relay Tower:

| Phase | Radius | Hold / Close Timing | Storm DPS | Tactical Pace |
| :---: | :---: | :---: | :---: | :--- |
| **I** | `125 → 88 m` | `22 s hold / 13 s close` | `2 / s` | Scout, loot outposts, take early fights |
| **II** | `88 → 62 m` | `18 s hold / 11 s close` | `4 / s` | First rotations; hard cover matters |
| **III** | `62 → 40 m` | `16 s hold / 10 s close` | `7 / s` | Third-party active firefights |
| **IV** | `40 → 24 m` | `14 s hold / 9 s close` | `11 / s` | Long sightlines get punished |
| **V** | `24 → 12 m` | `12 s hold / 8 s close` | `16 / s` | Final circle near the Relay Tower |
| **VI** | `12 → 5 m` | `10 s hold / 7 s close` | `26 / s` | Final duel inside the storm core |

---

## 🎮 Controls

### Desktop (Keyboard + Mouse)
| Input | Action |
| :--- | :--- |
| `W A S D` / `Arrow Keys` | Move operative |
| `Mouse` | Aim reticle (ground-plane raycast) |
| `Left Click` / `Space` | Fire weapon |
| `Shift` | Tactical Dash (`0.22 s` burst, `2.1 s` cooldown) |
| `R` | Reload weapon (also quick-restarts on Game Over) |
| `Esc` / `P` | Pause / Resume match |
| `Enter` | Deploy / Quick Restart from menu or Game Over |

### Mobile / Touch (Dual Virtual Sticks)
| Control | Action |
| :--- | :--- |
| **Left Stick** | Move operative (`16%` dead zone) |
| **Right Stick** | Aim + Auto-fire (triggers past `0.28` magnitude, with aim assist) |
| **DASH** | Trigger tactical dash |
| **RELOAD** | Reload active magazine |
| **❚❚** | Pause match |

---

## 🏅 Scoring Formula

- **Elimination:** `480 × combo` (combo scales up to `×5` within `4 s` chains)
- **Survival:** `14 pts/s` alive
- **Storm Risk Bonus:** `+55 pts/s` while fighting outside the safe zone
- **Loot & Crates:** `+60 pts` per pickup plus crate destruction bonus
- **Placement Bonus:** `(players − placement) × 120`, plus **`+2,500`** Victory bonus

---

## 🛠️ Tech Stack & Architecture

| Layer | Implementation |
| :--- | :--- |
| **3D Rendering** | Three.js (WebGL 2), `InstancedMesh` batches for props/particles/tracers, player-tracking `1024²` shadow frustum |
| **Simulation** | Custom clamped-delta loop with hitstop timescale, obstacle slide-out collisions, typed-array particle pools |
| **UI & HUD** | React 19 + Tailwind CSS v4 shell isolated from the 60 FPS loop (HUD snapshots throttled to `10 Hz`) |
| **Audio** | Native Web Audio API synthesizer with master `DynamicsCompressorNode` |
| **Build** | Vite 7 + `vite-plugin-singlefile` producing a standalone single-file HTML build |

### Project Structure

```text
DUSTFALL/
├── index.html                 # Entry HTML, fonts (Chakra Petch & Rajdhani), mobile meta
├── package.json               # Dependencies & scripts
├── tsconfig.json              # TypeScript configuration
├── vite.config.ts             # Vite + Tailwind v4 + SingleFile plugin config
├── LICENSE                    # MIT License
└── src/
    ├── App.tsx                # Game lifecycle, modals, global hotkeys, state bridge
    ├── main.tsx               # React root mount
    ├── index.css              # Tactical theme tokens, scanlines, clip-corner utilities
    ├── game/
    │   ├── engine.ts          # Core 3D loop, AI operatives, combat, storm, HUD emitter
    │   ├── world.ts           # Procedural PBR desert textures, sky dome, storm shader, colliders
    │   ├── particles.ts       # Instanced particle, tracer, and explosion pools
    │   ├── audio.ts           # Zero-asset procedural WebAudio synthesizer
    │   ├── input.ts           # Unified desktop + virtual twin-stick input manager
    │   ├── platform.ts        # Touch capability detection
    │   └── types.ts           # Weapon definitions, HUD/Feed/RunResult/Score types
    ├── ui/
    │   ├── StartScreen.tsx    # Title overlay, Deploy CTA, quick controls
    │   ├── Hud.tsx            # Tactical HUD (score, storm timer, vitals, ammo, dash)
    │   ├── Overlays.tsx       # Kill feed, streak banners, pause & match-over screens
    │   ├── TouchControls.tsx  # Dual virtual joysticks & touch action buttons
    │   ├── DesignDoc.tsx      # In-game interactive Design Dossier
    │   └── HighScores.tsx     # LocalStorage leaderboard & run breakdown
    └── utils/
        └── cn.ts              # clsx + tailwind-merge helper
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** `18+` (with `npm`)

### Installation & Local Development

```bash
# 1. Clone the repository
git clone https://github.com/shrutiyadav-ai/DUSTFALL.git
cd DUSTFALL

# 2. Install dependencies
npm install

# 3. Start the Vite development server
npm run dev
```

### Production Build (Single-File Output)

```bash
# Compile TypeScript & bundle into a single self-contained HTML file in dist/
npm run build

# Preview the production build locally
npm run preview
```

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

<div align="center">

*Keep the last signal alive.*

</div>
