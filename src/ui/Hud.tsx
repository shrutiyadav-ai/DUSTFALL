import type { HudState } from "@/game/types";
import { WEAPONS } from "@/game/types";

interface Props {
  hud: HudState;
  isTouch: boolean;
  onPause: () => void;
}

const fmt = (t: number) => {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
};

export function Hud({ hud, isTouch, onPause }: Props) {
  const w = WEAPONS[hud.weapon];
  const hpFrac = hud.hp / hud.maxHp;
  const low = hpFrac < 0.35;
  const outside = hud.outside;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      {/* ---------------- top left: score ---------------- */}
      <div className="absolute top-3 left-3 flex flex-col gap-2">
        <div className="panel clip-corner px-3 py-2">
          <div className="text-[9px] tracking-[0.3em] text-ash/50">SCORE</div>
          <div className="font-display text-2xl leading-none font-bold tracking-wider text-ember-hot glow-ember sm:text-3xl">
            {hud.score.toLocaleString()}
          </div>
          <div className="mt-1 flex items-center gap-3 text-[11px] tracking-widest">
            <span className="text-ash/80">
              ☠ <b className="text-ember-hot">{hud.kills}</b>
            </span>
            <span className="text-ash/60">{fmt(hud.time)}</span>
            <span className="text-ash/30">{hud.fps} FPS</span>
            {hud.combo > 1 && (
              <span className="font-display text-signal glow-signal">
                x{hud.combo}
              </span>
            )}
          </div>
        </div>
        {hud.streak > 1 && (
          <div className="panel clip-corner self-start px-3 py-1 font-display text-[11px] tracking-[0.2em] text-ember-hot">
            {hud.streak}x STREAK
          </div>
        )}
      </div>

      {/* ---------------- top center: storm ---------------- */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2">
        <div className="panel clip-corner min-w-[190px] px-4 py-2 text-center sm:min-w-[240px]">
          <div className="flex items-center justify-center gap-2 text-[10px] tracking-[0.28em]">
            <span className={outside ? "text-danger" : "text-ash/60"}>
              {outside ? "OUTSIDE SIGNAL" : `STORM PHASE ${hud.phase}`}
            </span>
            <span
              className={
                hud.shrinking ? "text-danger pulse-ring" : "text-signal/70"
              }
            >
              {hud.shrinking ? "◼ CLOSING" : "▶ STABLE"}
            </span>
          </div>
          <div className="font-display text-xl leading-tight font-bold tracking-wider text-ash">
            {Math.ceil(hud.phaseTime)}s
          </div>
          <div className="mx-auto mt-1 h-1 w-full overflow-hidden bg-white/10">
            <div
              className={
                "h-full transition-[width] duration-200 " +
                (hud.shrinking ? "bg-danger" : "bg-ember")
              }
              style={{ width: `${Math.round(hud.phaseFrac * 100)}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-center gap-3 text-[11px] tracking-[0.2em]">
            <span className="text-ash/70">
              ALIVE <b className="text-ember-hot">{hud.alive}</b>/{hud.total}
            </span>
          </div>
        </div>
        {outside && (
          <div className="hazard clip-corner mt-1.5 px-3 py-1 text-center font-display text-[10px] tracking-[0.2em] text-[#1a0d05]">
            TAKING STORM DAMAGE · {hud.distanceToZone}m TO SAFETY
          </div>
        )}
      </div>

      {/* ---------------- top right: pause ---------------- */}
      {!isTouch && (
        <button
          onClick={onPause}
          className="btn-tac panel clip-corner pointer-events-auto absolute top-3 right-3 h-10 w-12 font-display text-sm text-ash"
          title="Pause (Esc)"
        >
          ❚❚
        </button>
      )}

      {/* ---------------- bottom left: vitals ---------------- */}
      <div
        className={
          "panel clip-corner absolute left-3 w-[min(52vw,300px)] px-3 py-2 " +
          (isTouch ? "bottom-3" : "bottom-4")
        }
      >
        <div className="flex items-center justify-between text-[9px] tracking-[0.3em]">
          <span className={low ? "text-danger" : "text-ash/60"}>INTEGRITY</span>
          <span className={low ? "text-danger font-display" : "text-ash/70 font-display"}>
            {hud.hp}
          </span>
        </div>
        <div className="mt-1 h-3 w-full overflow-hidden border border-white/10 bg-black/50">
          <div
            className={
              "h-full transition-[width] duration-150 " +
              (low
                ? "bg-gradient-to-r from-[#7a1010] to-danger"
                : "bg-gradient-to-r from-[#8a3a10] to-ember-hot")
            }
            style={{ width: `${Math.max(0, hpFrac * 100)}%` }}
          />
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden border border-white/10 bg-black/50">
          <div
            className="h-full bg-gradient-to-r from-[#0d5a55] to-signal transition-[width] duration-150"
            style={{ width: `${Math.max(0, hud.shield)}%` }}
          />
        </div>
        <div className="mt-1 flex items-center justify-between text-[9px] tracking-[0.25em] text-ash/45">
          <span>SHIELD {hud.shield}</span>
          <span className={hud.dashCd > 0 ? "text-ash/40" : "text-signal"}>
            {hud.dashCd > 0 ? `DASH ${Math.ceil(hud.dashCd * 2.1)}s` : "DASH READY"}
          </span>
        </div>
      </div>

      {/* ---------------- bottom right: weapon ---------------- */}
      <div
        className={
          "panel clip-corner absolute right-3 px-3 py-2 text-right " +
          (isTouch ? "bottom-[13.5rem]" : "bottom-4")
        }
      >
        <div className="text-[9px] tracking-[0.28em] text-ash/50">WEAPON</div>
        <div className="font-display text-sm tracking-[0.15em] text-ember-hot">
          {w.short}
        </div>
        <div className="mt-0.5 flex items-center justify-end gap-3">
          {hud.reloading > 0 ? (
            <div className="w-24">
              <div className="text-[10px] tracking-[0.2em] text-signal">
                RELOADING
              </div>
              <div className="mt-0.5 h-1 w-full overflow-hidden bg-white/10">
                <div
                  className="h-full bg-signal"
                  style={{ width: `${hud.reloading * 100}%` }}
                />
              </div>
            </div>
          ) : (
            <>
              <div className="font-display text-2xl leading-none font-bold text-ash">
                {hud.mag}
                <span className="text-xs text-ash/40">/{hud.magSize}</span>
              </div>
              <div className="flex max-w-[86px] flex-wrap justify-end gap-[3px]">
                {Array.from({ length: Math.min(hud.magSize, 14) }).map((_, i) => (
                  <span
                    key={i}
                    className={
                      "block h-3 w-[5px] " +
                      (i < Math.min(hud.mag, 14)
                        ? "bg-ember-hot shadow-[0_0_6px_#ffb347]"
                        : "bg-white/12")
                    }
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
