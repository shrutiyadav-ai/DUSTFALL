import type { Banner, KillFeedItem, RunResult } from "@/game/types";
import { WEAPONS } from "@/game/types";
import type { ScoreEntry } from "@/game/types";
import { HighScoresTable } from "./HighScores";
import { cn } from "@/utils/cn";

/* ----------------------------- banners ----------------------------- */

export function BannerLayer({ banners }: { banners: Banner[] }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[24%] z-30 flex flex-col items-center gap-2">
      {banners.map((b) => (
        <div key={b.id} className="banner text-center">
          <div
            className={cn(
              "stroke-text font-display text-3xl font-bold tracking-[0.16em] sm:text-5xl",
              b.tone === "signal" && "text-signal glow-signal",
              b.tone === "danger" && "text-danger",
              b.tone === "ember" && "text-ember-hot glow-ember",
            )}
          >
            {b.text}
          </div>
          {b.sub && (
            <div className="mt-1 font-display text-[11px] tracking-[0.34em] text-ash/70">
              {b.sub}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ----------------------------- kill feed ----------------------------- */

export function KillFeed({ items }: { items: KillFeedItem[] }) {
  return (
    <div className="pointer-events-none absolute top-16 right-3 z-20 flex w-[min(64vw,260px)] flex-col items-end gap-1">
      {items.map((k) => (
        <div
          key={k.id}
          className={cn(
            "feed-in panel clip-corner px-2.5 py-1 font-display text-[10px] tracking-[0.12em] sm:text-[11px]",
            k.mine ? "border-ember/60 text-ember-hot" : "text-ash/60",
          )}
        >
          <span className={k.mine ? "text-ember-hot" : "text-signal"}>{k.killer}</span>
          <span className="mx-1.5 text-ash/40">⌁</span>
          <span className="line-through">{k.victim}</span>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------- pause ------------------------------- */

export function PauseOverlay({
  onResume, onRestart, onMenu, muted, onToggleMute, isTouch,
}: {
  onResume: () => void;
  onRestart: () => void;
  onMenu: () => void;
  muted: boolean;
  onToggleMute: () => void;
  isTouch: boolean;
}) {
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0d0907]/78 backdrop-blur-sm">
      <div className="scanlines rise panel clip-corner w-[min(92vw,420px)] p-6 text-center">
        <div className="font-display text-3xl font-bold tracking-[0.2em] text-ember-hot glow-ember">
          PAUSED
        </div>
        <div className="mt-1 text-[11px] tracking-[0.3em] text-ash/60">
          SIGNAL HELD · BASIN 7
        </div>
        <div className="mt-6 flex flex-col gap-2">
          <button
            onClick={onResume}
            className="btn-tac clip-corner bg-gradient-to-b from-ember to-[#c14e00] px-6 py-3 font-display tracking-[0.2em] text-[#1a0d05]"
          >
            ▸ RESUME
          </button>
          <button
            onClick={onRestart}
            className="btn-tac clip-corner border border-ember/40 bg-[#160e09]/80 px-6 py-2.5 font-display text-sm tracking-[0.2em] text-ember-hot"
          >
            ↻ RESTART RUN
          </button>
          <button
            onClick={onMenu}
            className="btn-tac clip-corner border border-signal/30 bg-[#0b1414]/70 px-6 py-2.5 font-display text-sm tracking-[0.2em] text-signal"
          >
            ⌂ ABANDON TO MENU
          </button>
          <button
            onClick={onToggleMute}
            className="btn-tac mt-1 px-6 py-1.5 font-display text-[11px] tracking-[0.25em] text-ash/60"
          >
            {muted ? "🔇 SOUND OFF" : "🔊 SOUND ON"}
          </button>
        </div>
        {!isTouch && (
          <div className="mt-4 text-[10px] tracking-[0.28em] text-ash/35">
            ESC / P TO RESUME
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- game over ----------------------------- */

export function GameOverScreen({
  result, onRestart, onMenu, scores, rank,
}: {
  result: RunResult;
  onRestart: () => void;
  onMenu: () => void;
  scores: ScoreEntry[];
  rank: number;
}) {
  const stats = [
    { label: "ELIMINATIONS", value: result.kills.toString() },
    { label: "PLACEMENT", value: `#${result.placement} / ${result.total}` },
    {
      label: "SURVIVED",
      value: `${Math.floor(result.timeAlive / 60)}:${Math.floor(result.timeAlive % 60)
        .toString()
        .padStart(2, "0")}`,
    },
    { label: "ACCURACY", value: `${Math.round(result.accuracy * 100)}%` },
    { label: "DAMAGE", value: result.damageDealt.toLocaleString() },
    { label: "BEST WEAPON", value: WEAPONS[result.bestWeapon].short },
  ];

  return (
    <div className="absolute inset-0 z-40 flex items-start justify-center overflow-y-auto bg-[#0d0907]/85 py-6 backdrop-blur-sm">
      <div className="rise w-[min(94vw,680px)] px-3">
        <div className="text-center">
          <div
            className={cn(
              "stroke-text font-display text-4xl font-bold tracking-[0.16em] sm:text-6xl",
              result.win ? "text-signal glow-signal" : "text-danger",
            )}
          >
            {result.win ? "VICTORY" : "ELIMINATED"}
          </div>
          <div className="mt-1 font-display text-[11px] tracking-[0.34em] text-ash/60">
            {result.win
              ? "THE LAST SIGNAL IN BASIN 7 IS YOURS"
              : "YOUR SIGNAL WENT DARK IN THE DUST"}
          </div>
        </div>

        <div className="panel clip-corner mt-5 flex items-center justify-between px-5 py-4">
          <div>
            <div className="text-[10px] tracking-[0.3em] text-ash/50">FINAL SCORE</div>
            <div className="font-display text-4xl font-bold tracking-wider text-ember-hot glow-ember">
              {result.score.toLocaleString()}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] tracking-[0.3em] text-ash/50">RANK</div>
            <div
              className={cn(
                "font-display text-3xl font-bold",
                rank === 1 ? "text-signal glow-signal" : "text-ash",
              )}
            >
              #{rank}
            </div>
            {rank === 1 && (
              <div className="text-[10px] tracking-[0.25em] text-signal/80">
                NEW LOCAL RECORD
              </div>
            )}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="panel clip-corner px-3 py-2">
              <div className="text-[9px] tracking-[0.22em] text-ash/50">{s.label}</div>
              <div className="font-display text-lg font-bold tracking-wide text-ash">
                {s.value}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            onClick={onRestart}
            className="btn-tac clip-corner flex-1 bg-gradient-to-b from-ember to-[#c14e00] px-6 py-3.5 font-display text-lg tracking-[0.22em] text-[#1a0d05]"
          >
            ↻ INSTANT RESTART
          </button>
          <button
            onClick={onMenu}
            className="btn-tac clip-corner border border-signal/30 bg-[#0b1414]/70 px-6 py-3.5 font-display text-sm tracking-[0.2em] text-signal"
          >
            ⌂ MENU
          </button>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <div className="font-display text-xs tracking-[0.3em] text-ember/80">
              LOCAL RECORDS
            </div>
            <div className="text-[10px] tracking-[0.2em] text-ash/40">
              SAVED ON THIS DEVICE
            </div>
          </div>
          <HighScoresTable scores={scores} />
        </div>
      </div>
    </div>
  );
}
