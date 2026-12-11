import { useCallback, useEffect, useRef, useState } from "react";
import { Game } from "@/game/engine";
import type {
  Banner,
  HudState,
  KillFeedItem,
  RunResult,
  ScoreEntry,
} from "@/game/types";
import { StartScreen } from "@/ui/StartScreen";
import { Hud } from "@/ui/Hud";
import { TouchControls } from "@/ui/TouchControls";
import {
  BannerLayer,
  GameOverScreen,
  KillFeed,
  PauseOverlay,
} from "@/ui/Overlays";
import { DesignDoc } from "@/ui/DesignDoc";
import {
  HighScoresTable,
  clearScores,
  loadScores,
  saveScore,
} from "@/ui/HighScores";

type Phase = "menu" | "playing" | "paused" | "over";

import { detectTouchDevice } from "@/game/platform";

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);

  const [phase, setPhase] = useState<Phase>("menu");
  const [hud, setHud] = useState<HudState | null>(null);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [feed, setFeed] = useState<KillFeedItem[]>([]);
  const [result, setResult] = useState<RunResult | null>(null);
  const [scores, setScores] = useState<ScoreEntry[]>([]);
  const [rank, setRank] = useState(0);
  const [muted, setMuted] = useState(false);
  const [isTouch] = useState(detectTouchDevice);
  const [showDossier, setShowDossier] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const phaseRef = useRef<Phase>("menu");
  phaseRef.current = phase;

  /* ------------------------------ boot engine ------------------------------ */
  useEffect(() => {
    const canvas = canvasRef.current;
    const overlay = overlayRef.current;
    if (!canvas || !overlay) return;
    setScores(loadScores());

    const game = new Game(
      canvas,
      overlay,
      {
        onHud: (h) => setHud(h),
        onFeed: (k) => {
          setFeed((prev) => [...prev.slice(-4), k]);
          window.setTimeout(
            () => setFeed((prev) => prev.filter((f) => f.id !== k.id)),
            5200,
          );
        },
        onBanner: (b) => {
          setBanners((prev) => [...prev.slice(-2), b]);
          window.setTimeout(
            () => setBanners((prev) => prev.filter((x) => x.id !== b.id)),
            1600,
          );
        },
        onGameOver: (r) => {
          const entry: ScoreEntry = {
            score: r.score,
            kills: r.kills,
            placement: r.placement,
            total: r.total,
            survived: r.timeAlive,
            weapon: r.bestWeapon,
            win: r.win,
            date: Date.now(),
          };
          const { list, rank: rk } = saveScore(entry);
          setScores(list);
          setRank(rk);
          setResult(r);
          setPhase("over");
        },
      },
      detectTouchDevice(),
    );
    gameRef.current = game;
    return () => {
      game.dispose();
      gameRef.current = null;
    };
  }, []);

  /* ------------------------------ actions ------------------------------ */
  const deploy = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    g.audio.ensure();
    g.audio.setMuted(muted);
    setBanners([]);
    setFeed([]);
    setResult(null);
    g.start();
    setPhase("playing");
  }, [muted]);

  const restart = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    setBanners([]);
    setFeed([]);
    setResult(null);
    g.start();
    setPhase("playing");
  }, []);

  const toMenu = useCallback(() => {
    gameRef.current?.toMenu();
    setPhase("menu");
    setResult(null);
    setHud(null);
  }, []);

  const pause = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    gameRef.current?.pause();
    setPhase("paused");
  }, []);

  const resume = useCallback(() => {
    if (phaseRef.current !== "paused") return;
    gameRef.current?.resume();
    setPhase("playing");
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      gameRef.current?.audio.setMuted(!m);
      return !m;
    });
  }, []);

  /* ------------------------------ global keys ------------------------------ */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.code;
      if (k === "Escape" || k === "KeyP") {
        if (phaseRef.current === "playing") pause();
        else if (phaseRef.current === "paused") resume();
      }
      if (k === "KeyR" && phaseRef.current === "over") restart();
      if (k === "Enter" && (phaseRef.current === "menu" || phaseRef.current === "over")) {
        if (!showDossier && !showRecords) deploy();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pause, resume, restart, deploy, showDossier, showRecords]);

  const best = scores.length ? scores[0].score : 0;

  return (
    <div className="relative h-full w-full overflow-hidden bg-void">
      <canvas
          ref={canvasRef}
          className={
            "absolute inset-0 block h-full w-full " +
            (phase === "playing" ? "cursor-none" : "cursor-default")
          }
        />
      <canvas
        ref={overlayRef}
        className="pointer-events-none absolute inset-0 z-[5]"
      />

      {/* ------------------------------ gameplay UI ------------------------------ */}
      {(phase === "playing" || phase === "paused") && hud && (
        <>
          <Hud hud={hud} isTouch={isTouch} onPause={pause} />
          <KillFeed items={feed} />
        </>
      )}
      {phase === "playing" && <BannerLayer banners={banners} />}
      {phase === "playing" && gameRef.current && (
        <TouchControls
          input={gameRef.current.input}
          onPause={pause}
          visible={isTouch}
        />
      )}

      {/* ------------------------------ screens ------------------------------ */}
      {phase === "menu" && (
        <StartScreen
          onDeploy={deploy}
          onDossier={() => setShowDossier(true)}
          onRecords={() => setShowRecords(true)}
          isTouch={isTouch}
          muted={muted}
          onToggleMute={toggleMute}
          best={best}
        />
      )}

      {phase === "paused" && (
        <PauseOverlay
          onResume={resume}
          onRestart={restart}
          onMenu={toMenu}
          muted={muted}
          onToggleMute={toggleMute}
          isTouch={isTouch}
        />
      )}

      {phase === "over" && result && (
        <GameOverScreen
          result={result}
          onRestart={restart}
          onMenu={toMenu}
          scores={scores}
          rank={rank}
        />
      )}

      {/* ------------------------------ modals ------------------------------ */}
      {showDossier && <DesignDoc onClose={() => setShowDossier(false)} />}

      {showRecords && (
        <div className="absolute inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0b0705]/92 py-6 backdrop-blur">
          <div className="rise w-[min(94vw,720px)] px-3">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <div className="font-display text-xl font-bold tracking-[0.2em] text-signal glow-signal">
                  LOCAL RECORDS
                </div>
                <div className="text-[10px] tracking-[0.3em] text-ash/50">
                  STORED IN THIS BROWSER
                </div>
              </div>
              <button
                onClick={() => setShowRecords(false)}
                className="btn-tac clip-corner border border-signal/40 bg-[#0b1414]/80 px-4 py-2 font-display text-xs tracking-[0.2em] text-signal"
              >
                ✕ CLOSE
              </button>
            </div>
            <HighScoresTable scores={scores} />
            <button
              onClick={() => {
                clearScores();
                setScores([]);
              }}
              className="btn-tac clip-corner mt-3 border border-danger/40 px-4 py-2 font-display text-[11px] tracking-[0.2em] text-danger"
            >
              ⌫ WIPE RECORDS
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
