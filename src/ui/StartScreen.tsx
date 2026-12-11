import { cn } from "@/utils/cn";

interface Props {
  onDeploy: () => void;
  onDossier: () => void;
  onRecords: () => void;
  isTouch: boolean;
  muted: boolean;
  onToggleMute: () => void;
  best: number;
}

export function StartScreen({
  onDeploy, onDossier, onRecords, isTouch, muted, onToggleMute, best,
}: Props) {
  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between">
      {/* cinematic gradients over the live 3D basin */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_35%,rgba(20,10,6,0.15),rgba(10,5,3,0.82)_70%)]" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0907] via-transparent to-[#0d0907]/60" />
      <div className="scanlines absolute inset-0" />

      <header className="relative z-10 flex items-center justify-between p-4 sm:p-6">
        <div className="panel clip-corner px-3 py-1.5 text-[10px] tracking-[0.35em] text-ember/90 sm:text-xs">
          SOLO DEV BUILD · v0.9
        </div>
        <div className="flex items-center gap-2">
          {best > 0 && (
            <div className="panel clip-corner px-3 py-1.5 font-display text-[11px] tracking-widest text-signal">
              BEST {best.toLocaleString()}
            </div>
          )}
          <button
            onClick={onToggleMute}
            className="btn-tac panel clip-corner pointer-events-auto px-3 py-1.5 text-xs text-ash"
          >
            {muted ? "🔇 SOUND OFF" : "🔊 SOUND ON"}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-5 text-center">
        <div className="rise flex flex-col items-center">
          <div className="mb-3 flex items-center gap-3 text-[10px] tracking-[0.5em] text-ember/80 sm:text-xs">
            <span className="h-px w-8 bg-ember/50 sm:w-16" />
            BASIN 7 · GOLDEN HOUR
            <span className="h-px w-8 bg-ember/50 sm:w-16" />
          </div>
          <h1 className="stroke-text glow-ember font-display text-[17vw] leading-[0.82] font-bold tracking-tight text-ember-hot sm:text-[10rem]">
            DUSTFALL
          </h1>
          <div className="mt-1 font-display text-lg tracking-[0.42em] text-signal glow-signal sm:text-2xl">
            LAST&nbsp;SIGNAL
          </div>
          <p className="mt-5 max-w-xl text-sm leading-relaxed text-ash/85 sm:text-base">
            A 3D survival battle royale in a single file. Drop into a shrinking
            dust storm, loot ruined outposts, and outlast 20 hostile operatives
            to keep the last beacon alive.
          </p>

          <button
            onClick={onDeploy}
            className="btn-tac clip-corner pointer-events-auto mt-8 bg-gradient-to-b from-ember to-[#c14e00] px-12 py-4 font-display text-xl tracking-[0.25em] text-[#1a0d05] shadow-[0_14px_50px_rgba(255,122,26,0.4)] sm:text-2xl"
          >
            ▸ DEPLOY
          </button>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={onDossier}
              className="btn-tac clip-corner pointer-events-auto border border-ember/40 bg-[#160e09]/80 px-5 py-2 font-display text-xs tracking-[0.2em] text-ember-hot"
            >
              DESIGN DOSSIER
            </button>
            <button
              onClick={onRecords}
              className="btn-tac clip-corner pointer-events-auto border border-signal/30 bg-[#0b1414]/70 px-5 py-2 font-display text-xs tracking-[0.2em] text-signal"
            >
              LOCAL RECORDS
            </button>
          </div>
        </div>
      </main>

      <footer className="relative z-10 flex flex-col items-center gap-3 p-4 sm:p-6">
        <div className="panel clip-corner flex flex-wrap items-center justify-center gap-x-5 gap-y-2 px-4 py-2.5 text-[11px] tracking-[0.15em] text-ash/80">
          {isTouch ? (
            <>
              <span><b className="text-ember-hot">LEFT STICK</b> MOVE</span>
              <span><b className="text-ember-hot">RIGHT STICK</b> AIM + FIRE</span>
              <span><b className="text-ember-hot">⇢</b> DASH</span>
            </>
          ) : (
            <>
              <span><b className="text-ember-hot">WASD</b> MOVE</span>
              <span><b className="text-ember-hot">MOUSE</b> AIM</span>
              <span><b className="text-ember-hot">CLICK / SPACE</b> FIRE</span>
              <span><b className="text-ember-hot">SHIFT</b> DASH</span>
              <span><b className="text-ember-hot">R</b> RELOAD</span>
              <span><b className="text-ember-hot">ESC</b> PAUSE</span>
            </>
          )}
        </div>
        <div
          className={cn(
            "flex items-center gap-2 text-[10px] tracking-[0.3em] text-ash/40",
          )}
        >
          60 FPS TARGET · ADAPTIVE RESOLUTION · WASD + TOUCH
        </div>
      </footer>
    </div>
  );
}
