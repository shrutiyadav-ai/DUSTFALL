import { useState } from "react";
import { WEAPONS, type WeaponId } from "@/game/types";
import { cn } from "@/utils/cn";

const TABS = ["CONCEPT", "MECHANICS", "ROADMAP", "TECH"] as const;
type Tab = (typeof TABS)[number];

const Section = ({
  title, kicker, children,
}: {
  title: string;
  kicker?: string;
  children: React.ReactNode;
}) => (
  <div className="mb-6">
    <div className="mb-2 flex items-baseline gap-3">
      <h3 className="font-display text-lg font-bold tracking-[0.18em] text-ember-hot">
        {title}
      </h3>
      {kicker && (
        <span className="text-[10px] tracking-[0.25em] text-ash/40">{kicker}</span>
      )}
    </div>
    <div className="space-y-2 text-[13px] leading-relaxed text-ash/85">{children}</div>
  </div>
);

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="space-y-1.5">
    {items.map((t, i) => (
      <li key={i} className="flex gap-2">
        <span className="mt-[3px] text-ember/70">▪</span>
        <span>{t}</span>
      </li>
    ))}
  </ul>
);

const Card = ({
  title, tag, children, tone = "ember",
}: {
  title: string;
  tag?: string;
  children: React.ReactNode;
  tone?: "ember" | "signal" | "danger";
}) => (
  <div className="panel clip-corner p-4">
    <div className="mb-1.5 flex items-center justify-between gap-2">
      <div
        className={cn(
          "font-display text-sm font-bold tracking-[0.18em]",
          tone === "signal" && "text-signal",
          tone === "ember" && "text-ember-hot",
          tone === "danger" && "text-danger",
        )}
      >
        {title}
      </div>
      {tag && (
        <div className="border border-white/10 px-1.5 py-0.5 text-[9px] tracking-[0.2em] text-ash/50">
          {tag}
        </div>
      )}
    </div>
    <div className="space-y-1.5 text-[12.5px] leading-relaxed text-ash/80">
      {children}
    </div>
  </div>
);

const PHASES = [
  ["I", "125 → 88 m", "22 s hold / 13 s close", "2 / s", "Scout · loot · take early fights"],
  ["II", "88 → 62 m", "18 s / 11 s", "4 / s", "First rotations, cover matters"],
  ["III", "62 → 40 m", "16 s / 10 s", "7 / s", "Third-party every firefight"],
  ["IV", "40 → 24 m", "14 s / 9 s", "11 / s", "Long sightlines punished"],
  ["V", "24 → 12 m", "12 s / 8 s", "16 / s", "Final circle near the Relay Tower"],
  ["VI", "12 → 5 m", "10 s / 7 s", "26 / s", "Duel inside the storm core"],
];

const ROADMAP = [
  {
    phase: "PHASE 0 · PROTOTYPE",
    time: "Weeks 1–4",
    goal: "Is the 30-second loop fun with placeholder art?",
    items: [
      "Twin-stick movement + hitscan shooting in a grey-box arena",
      "One enemy archetype, one weapon, paper-doll damage",
      "Feel pass: screenshake, tracers, hitstop, sound synthesis",
      "Kill switch: if the loop isn't fun, cut the project",
    ],
  },
  {
    phase: "PHASE 1 · VERTICAL SLICE",
    time: "Months 2–3",
    goal: "One polished 3-minute match that looks shippable.",
    items: [
      "PBR desert basin, golden-hour lighting, storm wall shader",
      "4 weapons, loot tiers, destructible crates, 20-bot BR sim",
      "Mobile twin-stick controls + aim assist + adaptive resolution",
      "Score, local leaderboard, pause/game-over flow",
    ],
  },
  {
    phase: "PHASE 2 · CONTENT COMPLETE",
    time: "Months 4–6",
    goal: "Depth, progression and replayability.",
    items: [
      "3 operative classes (Assault / Marksman / Sapper) with perks",
      "12 attachments, rarity tinting, upgrade bench between matches",
      "Bot personality archetypes + squad AI for 3-player fill",
      "Meta: 10-minute 'Contract' runs, daily modifiers, badges",
    ],
  },
  {
    phase: "PHASE 3 · BETA & SOFT LAUNCH",
    time: "Month 7",
    goal: "Prove 60fps on real devices and a 25% D1 retention.",
    items: [
      "WebGPU + fallback path, device farm soak tests",
      "Telemetry: funnel, TTK, crash rate, thermal throttling",
      "Cloud saves + cross-progression account layer",
      "Opt-in real multiplayer prototype (Colyseus rooms)",
    ],
  },
  {
    phase: "PHASE 4 · 1.0 + LIVE OPS",
    time: "Months 8–9",
    goal: "Ship and keep the signal alive.",
    items: [
      "Season 1: new basin, storm mutators, Ranked ladder",
      "Cosmetic-only monetisation: skins, finishers, beacon flair",
      "Battle pass (free + premium track), no pay-to-win stats",
      "Weekly hotfix cadence, community feedback loop",
    ],
  },
];

export function DesignDoc({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("CONCEPT");

  return (
    <div className="absolute inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0b0705]/92 py-4 backdrop-blur">
      <div className="rise w-[min(96vw,900px)] px-2 pb-10">
        {/* header */}
        <div className="panel clip-corner sticky top-0 z-10 mb-4 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <div className="font-display text-xl font-bold tracking-[0.2em] text-ember-hot glow-ember">
              DESIGN DOSSIER
            </div>
            <div className="text-[10px] tracking-[0.3em] text-ash/50">
              DUSTFALL · LAST SIGNAL — SOLO DEVELOPER PITCH
            </div>
          </div>
          <button
            onClick={onClose}
            className="btn-tac clip-corner border border-ember/40 bg-[#160e09]/80 px-4 py-2 font-display text-xs tracking-[0.2em] text-ember-hot"
          >
            ✕ CLOSE
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn(
                "btn-tac clip-corner px-4 py-2 font-display text-[11px] tracking-[0.22em]",
                tab === t
                  ? "bg-gradient-to-b from-ember to-[#c14e00] text-[#1a0d05]"
                  : "border border-white/10 bg-[#150e0a]/70 text-ash/70",
              )}
            >
              {t}
            </button>
          ))}
        </div>

        {/* ------------------------------ CONCEPT ------------------------------ */}
        {tab === "CONCEPT" && (
          <div className="space-y-3">
            <div className="panel clip-corner p-5">
              <div className="text-[10px] tracking-[0.3em] text-ash/50">ELEVATOR PITCH</div>
              <p className="mt-1 font-display text-lg leading-snug tracking-wide text-ember-hot sm:text-xl">
                "21 operatives, one beacon, and a wall of dust that eats the map.
                A realistic 3D battle royale that fits in a browser tab —
                three-minute matches, twin-stick on mobile, WASD on PC."
              </p>
              <p className="mt-3 text-[13px] leading-relaxed text-ash/85">
                You are a salvage operative dropped into Basin 7 at golden hour.
                The storm wall advances in six phases; the last circle always
                closes on the Relay Tower. Loot weapons from ruined outposts,
                crack open supply crates, manage integrity and shield, and be the
                last signal standing.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Card title="THE FANTASY" tag="CORE">
                A scavenger-gunslinger surviving an encroaching dust apocalypse.
                Lean, tactical, readable: every fight is a duel you can read at
                a glance.
              </Card>
              <Card title="SESSION SHAPE" tag="90s–4m">
                One match = one coffee break. Drop, three fights, a final duel.
                Instant restart with zero loading keeps the loop addictive.
              </Card>
              <Card title="VISUAL IDENTITY" tag="COHESIVE" tone="signal">
                Golden-hour desert, warm ochre palette, violet-static storm wall,
                teal signal accents. Realistic PBR shading, cinematic fog, tactical
                HUD brackets and radar on top.
              </Card>
              <Card title="WHY IT SELLS" tag="MARKET" tone="danger">
                BR familiarity without the 20-minute commitment. Zero install
                friction (link = playable), mobile-first controls, cosmetic-only
                monetisation, and a strong screenshot silhouette.
              </Card>
            </div>

            <Section title="PLATFORM STRATEGY" kicker="PC + MOBILE, ONE CODEBASE">
              <Bullets
                items={[
                  "Web-first: one URL works on desktop browsers, Android and iOS — no store gatekeeping for the soft launch.",
                  "PC: mouse aim, 60+ fps, big shadows and 2× DPR; Mobile: twin-stick, aim assist, 1.5× DPR cap, reduced particle budget.",
                  "Same match, same maps, same balance. Only the input layer and render budget differ.",
                  "Optional PWA wrapper later for home-screen install + push notifications for season drops.",
                ]}
              />
            </Section>

            <Section title="BUSINESS MODEL" kicker="FAIR & COSMETIC">
              <Bullets
                items={[
                  "Free to play. Cosmetics only: operative skins, weapon wraps, beacon colours, death effects.",
                  "Season pass (free + premium track) with cosmetic rewards and story fragments.",
                  "No loot boxes, no stat purchases, no energy timers — retention comes from the loop, not the paywall.",
                  "Optional 'Supporter Pack' that funds development and grants a badge + vanity set.",
                ]}
              />
            </Section>
          </div>
        )}

        {/* ----------------------------- MECHANICS ----------------------------- */}
        {tab === "MECHANICS" && (
          <div className="space-y-3">
            <Section title="THE CORE LOOP" kicker="FUN IN 10 SECONDS">
              <Bullets
                items={[
                  "0s — you drop from the sky, camera swoops, dust blast on landing. You already hold a rifle.",
                  "3s — three hostiles are placed inside 30 m and a supply crate sits 8 m away. Shooting starts immediately.",
                  "10s — first elimination: hitstop, ember burst, floating score, kill feed, combo multiplier.",
                  "Then — loot, rotate with the storm, third-party the survivors, duel at the tower.",
                ]}
              />
            </Section>

            <div className="grid gap-3 sm:grid-cols-2">
              <Card title="MOVEMENT" tag="TIGHT">
                Momentum-based acceleration (22/s², capped 9.4 m/s), obstacle
                slide-out collisions, and a 0.22 s dash with 2.1 s cooldown that
                bursts dust and kicks the FOV.
              </Card>
              <Card title="COMBAT" tag="ASYMMETRIC" tone="signal">
                Player fire is hitscan (instant, satisfying tracers); hostiles
                fire visible, dodgeable projectiles. You always feel faster and
                more accurate than the AI — but never safe.
              </Card>
              <Card title="STORM" tag="SIX PHASES" tone="danger">
                Outside the wall you take escalating damage and the screen pulses
                red. Staying outside pays 55 pts/s — risk versus reward baked in.
              </Card>
              <Card title="LOOT" tag="TIERED">
                Crates are destructible: shoot them for an explosion and a
                guaranteed drop. Kills drop 66% of the time. Weapons, integrity
                packs and shield cells.
              </Card>
            </div>

            <Section title="WEAPONS" kicker="FOUR DISTINCT FEELS">
              <div className="panel clip-corner overflow-x-auto">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-ember/10 text-[10px] tracking-[0.2em] text-ember-hot">
                    <tr>
                      <th className="px-3 py-2 font-display">WEAPON</th>
                      <th className="px-3 py-2 font-display">DAMAGE</th>
                      <th className="px-3 py-2 font-display">RATE</th>
                      <th className="px-3 py-2 font-display">MAG</th>
                      <th className="px-3 py-2 font-display">RANGE</th>
                      <th className="px-3 py-2 font-display">IDENTITY</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(Object.keys(WEAPONS) as WeaponId[]).map((k) => {
                      const w = WEAPONS[k];
                      return (
                        <tr key={k} className="border-t border-white/5">
                          <td className="px-3 py-1.5 font-display text-ember-hot">
                            {w.short}
                          </td>
                          <td className="px-3 py-1.5">
                            {w.dmg}
                            {w.pellets > 1 && ` × ${w.pellets}`}
                          </td>
                          <td className="px-3 py-1.5">{w.rps.toFixed(1)}/s</td>
                          <td className="px-3 py-1.5">{w.mag}</td>
                          <td className="px-3 py-1.5">{w.range} m</td>
                          <td className="px-3 py-1.5 text-ash/70">
                            {k === "rifle" && "all-round workhorse"}
                            {k === "smg" && "close-range pressure, mobile"}
                            {k === "shotgun" && "cover-cracking burst"}
                            {k === "rail" && "slow, piercing, screen-shaking"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Section>

            <Section title="STORM PHASES" kicker="PRESSURE CURVE">
              <div className="panel clip-corner overflow-x-auto">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-danger/10 text-[10px] tracking-[0.2em] text-danger">
                    <tr>
                      <th className="px-3 py-2 font-display">PHASE</th>
                      <th className="px-3 py-2 font-display">RADIUS</th>
                      <th className="px-3 py-2 font-display">TIMING</th>
                      <th className="px-3 py-2 font-display">DPS</th>
                      <th className="px-3 py-2 font-display">PLAYER BEHAVIOUR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {PHASES.map((p) => (
                      <tr key={p[0]} className="border-t border-white/5">
                        <td className="px-3 py-1.5 font-display text-danger">{p[0]}</td>
                        <td className="px-3 py-1.5">{p[1]}</td>
                        <td className="px-3 py-1.5">{p[2]}</td>
                        <td className="px-3 py-1.5">{p[3]}</td>
                        <td className="px-3 py-1.5 text-ash/70">{p[4]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            <Section title="SCORE FORMULA" kicker="SKILL-WEIGHTED">
              <Bullets
                items={[
                  "Elimination: 480 × combo (combo grows to ×5 inside 4 s).",
                  "Survival: 14 pts/s · Storm risk: +55 pts/s while outside the wall.",
                  "Loot pickup: 60 · Crate destroyed: splash value.",
                  "Placement: (players − your placement) × 120, plus a 2 500 point victory bonus.",
                  "Streak banners at 2× and above, and an accuracy/damage breakdown at the end of the run.",
                ]}
              />
            </Section>

            <Section title="FEEL & JUICE" kicker="SHIPPED IN THIS BUILD">
              <Bullets
                items={[
                  "Trauma-based screenshake (quadratic falloff, rotational roll) — never vomit-inducing.",
                  "Hitstop (0.1 s at 32% time scale) on every elimination, 0.35 s on victory.",
                  "FOV kick per weapon, muzzle point-light flash, additive tracers, ember and debris bursts.",
                  "Floating damage numbers, hit markers, directional damage arcs, kill feed, banner callouts.",
                  "Low-integrity heartbeat, red vignette pulse, radar, off-screen threat arrows, storm direction arrow.",
                ]}
              />
            </Section>
          </div>
        )}

        {/* ------------------------------ ROADMAP ------------------------------ */}
        {tab === "ROADMAP" && (
          <div className="space-y-3">
            <div className="panel clip-corner p-4">
              <div className="text-[10px] tracking-[0.3em] text-ash/50">
                SOLO DEVELOPER · 9 MONTHS · SCOPE-LOCKED
              </div>
              <p className="mt-1 text-[13px] text-ash/85">
                Each phase has one question to answer. Nothing moves forward until
                that question is answered with data or playtests.
              </p>
            </div>
            {ROADMAP.map((r) => (
              <div key={r.phase} className="panel clip-corner p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-display text-sm font-bold tracking-[0.18em] text-ember-hot">
                    {r.phase}
                  </div>
                  <div className="border border-white/10 px-2 py-0.5 text-[10px] tracking-[0.2em] text-signal">
                    {r.time}
                  </div>
                </div>
                <div className="mt-1 text-[12px] tracking-wide text-signal/80">
                  {r.goal}
                </div>
                <ul className="mt-2 space-y-1">
                  {r.items.map((it, i) => (
                    <li key={i} className="flex gap-2 text-[12.5px] text-ash/85">
                      <span className="mt-[3px] text-ember/70">▪</span>
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            <div className="grid gap-3 sm:grid-cols-2">
              <Card title="RISK REGISTER" tone="danger" tag="WATCH LIST">
                <Bullets
                  items={[
                    "Mobile thermal throttling → adaptive DPR + reduced particle budget (already implemented).",
                    "Content treadmill for one dev → procedurally seeded basins instead of hand-built maps.",
                    "Multiplayer server cost → stay single-player-versus-AI until the retention data justifies it.",
                  ]}
                />
              </Card>
              <Card title="SCOPE CUT LIST" tag="IF LATE" tone="signal">
                <Bullets
                  items={[
                    "Cut classes, keep weapons. Cut ranked, keep leaderboards.",
                    "Cut real multiplayer, keep the AI battle royale (it already reads as a match).",
                    "Never cut: feel, 60 fps, instant restart.",
                  ]}
                />
              </Card>
            </div>
          </div>
        )}

        {/* -------------------------------- TECH -------------------------------- */}
        {tab === "TECH" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Card title="RUNTIME" tag="SHIPPED">
                <Bullets
                  items={[
                    "TypeScript + three.js (WebGL 2), no engine, no physics library.",
                    "Custom game loop with clamped delta, time-scale for hitstop.",
                    "React only for the UI shell — the render loop never re-renders React (HUD is throttled to 10 Hz).",
                  ]}
                />
              </Card>
              <Card title="RENDERING" tag="60 FPS" tone="signal">
                <Bullets
                  items={[
                    "PBR MeshStandardMaterial, ACES filmic tone mapping, exponential fog.",
                    "InstancedMesh for rocks, walls, trees, particles, tracers and bullets — hundreds of objects in ~10 draw calls.",
                    "Shadow frustum follows the player so shadows stay crisp with a 1024² map on mobile.",
                    "Procedural canvas textures (sand + derived normal map) — zero asset downloads.",
                  ]}
                />
              </Card>
              <Card title="INPUT" tag="DUAL">
                <Bullets
                  items={[
                    "Unified input model: keyboard + mouse and twin virtual sticks feed the same move/aim axes.",
                    "Raycast aim on desktop; stick aim plus magnetised aim assist on touch.",
                    "Pointer capture for sticks, 16% dead zone, radius-clamped knob.",
                  ]}
                />
              </Card>
              <Card title="AUDIO" tag="SYNTH" tone="danger">
                <Bullets
                  items={[
                    "100% procedural WebAudio: noise-buffer gunshots with bandpass sweeps, sine thumps, chimes, alarms.",
                    "Detuned oscillator pad + filtered wind for ambience.",
                    "Dynamics compressor on the master bus, low-health heartbeat driven from the game loop.",
                  ]}
                />
              </Card>
            </div>

            <Section title="PERFORMANCE BUDGET" kicker="MEASURED TARGETS">
              <div className="panel clip-corner overflow-x-auto">
                <table className="w-full text-left text-[12px]">
                  <thead className="bg-signal/10 text-[10px] tracking-[0.2em] text-signal">
                    <tr>
                      <th className="px-3 py-2 font-display">ITEM</th>
                      <th className="px-3 py-2 font-display">BUDGET</th>
                      <th className="px-3 py-2 font-display">HOW</th>
                    </tr>
                  </thead>
                  <tbody className="text-ash/85">
                    {[
                      ["Draw calls", "< 80", "instancing + shared materials"],
                      ["Frame CPU", "< 8 ms", "typed-array pools, no per-frame allocation in hot paths"],
                      ["HUD React updates", "10 Hz", "engine pushes a snapshot object"],
                      ["Device pixel ratio", "auto 0.62–2.0", "adaptive resolution when fps < 46"],
                      ["Mobile particles", "420 cap", "pool size scaled by device class"],
                      ["Bundle", "one HTML file", "Vite + single-file plugin, inlined textures"],
                    ].map((r) => (
                      <tr key={r[0]} className="border-t border-white/5">
                        <td className="px-3 py-1.5">{r[0]}</td>
                        <td className="px-3 py-1.5 font-display text-ember-hot">{r[1]}</td>
                        <td className="px-3 py-1.5 text-ash/70">{r[2]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            <Section title="WHAT WOULD COME NEXT" kicker="POST-1.0 STACK">
              <Bullets
                items={[
                  "WebGPU renderer path (compute-driven particles and storm) with WebGL2 fallback.",
                  "Rust → WASM module for the simulation tick once entity counts grow.",
                  "Colyseus authoritative rooms for real multiplayer; client stays prediction-free.",
                  "Cloud saves (Supabase) and a lightweight telemetry pipeline for retention tuning.",
                  "Draco-compressed GLTF props to enrich basins without breaking the single-file build.",
                ]}
              />
            </Section>

            <div className="panel clip-corner p-4">
              <div className="font-display text-sm tracking-[0.2em] text-signal">
                THIS PLAYABLE BUILD ALREADY INCLUDES
              </div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ash/80">
                Full 3D arena with procedural PBR desert, six-phase storm, 20 AI
                operatives that fight each other, four weapons, destructible
                crates, loot, shield/integrity, dash, hitstop, screenshake,
                particle and tracer pools, radar and tactical markers, procedural
                audio, keyboard + twin-stick touch controls, pause, instant
                restart and a local high-score table.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
