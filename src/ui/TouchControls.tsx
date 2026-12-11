import { useCallback, useRef, useState } from "react";
import type { Input } from "@/game/input";

interface Stick {
  active: boolean;
  ox: number;
  oy: number;
  dx: number;
  dy: number;
}

const R = 52;
const dead = 0.16;

const empty: Stick = { active: false, ox: 0, oy: 0, dx: 0, dy: 0 };

/**
 * Mobile twin-stick layer. Zones capture the pointer, the knob follows the
 * finger, and values are pushed straight into the engine input (no React
 * state in the hot path beyond the knob visuals).
 */
export function TouchControls({
  input,
  onPause,
  visible,
}: {
  input: Input;
  onPause: () => void;
  visible: boolean;
}) {
  const [left, setLeft] = useState<Stick>(empty);
  const [right, setRight] = useState<Stick>(empty);
  const leftId = useRef<number | null>(null);
  const rightId = useRef<number | null>(null);

  const apply = useCallback(
    (which: "left" | "right", x: number, y: number) => {
      const nx = Math.max(-1, Math.min(1, x / R));
      const ny = Math.max(-1, Math.min(1, y / R));
      const mag = Math.hypot(nx, ny);
      const dz = mag < dead ? 0 : (mag - dead) / (1 - dead) / mag;
      const target = which === "left" ? input.stickMove : input.stickAim;
      target.x = nx * dz;
      target.y = -ny * dz;
    },
    [input],
  );

  const begin = (which: "left" | "right") => (e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    input.usingTouch = true;
    input.mouseAim = false;
    const set = which === "left" ? setLeft : setRight;
    const ref = which === "left" ? leftId : rightId;
    ref.current = e.pointerId;
    set({ active: true, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 });
  };

  const move = (which: "left" | "right") => (e: React.PointerEvent) => {
    const ref = which === "left" ? leftId : rightId;
    if (ref.current !== e.pointerId) return;
    const set = which === "left" ? setLeft : setRight;
    const ox = which === "left" ? left.ox : right.ox;
    const oy = which === "left" ? left.oy : right.oy;
    let dx = e.clientX - ox;
    let dy = e.clientY - oy;
    const len = Math.hypot(dx, dy);
    if (len > R) {
      dx = (dx / len) * R;
      dy = (dy / len) * R;
    }
    set({ active: true, ox, oy, dx, dy });
    apply(which, dx, dy);
  };

  const end = (which: "left" | "right") => (e: React.PointerEvent) => {
    const ref = which === "left" ? leftId : rightId;
    if (ref.current !== e.pointerId) return;
    ref.current = null;
    (which === "left" ? setLeft : setRight)(empty);
    const target = which === "left" ? input.stickMove : input.stickAim;
    target.x = 0;
    target.y = 0;
  };

  if (!visible) return null;

  const knob = (s: Stick, color: string) => (
    <div
      className="pointer-events-none absolute rounded-full border transition-opacity"
      style={{
        left: s.ox - R,
        top: s.oy - R,
        width: R * 2,
        height: R * 2,
        borderColor: color,
        opacity: s.active ? 0.55 : 0,
        boxShadow: `0 0 30px ${color}40 inset`,
      }}
    >
      <div
        className="absolute rounded-full"
        style={{
          left: R + s.dx - 22,
          top: R + s.dy - 22,
          width: 44,
          height: 44,
          background: `radial-gradient(circle at 35% 30%, ${color}, ${color}30)`,
          boxShadow: `0 0 22px ${color}80`,
        }}
      />
    </div>
  );

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none">
      {/* movement zone */}
      <div
        className="pointer-events-auto absolute bottom-0 left-0 h-[62%] w-[46%] touch-none"
        onPointerDown={begin("left")}
        onPointerMove={move("left")}
        onPointerUp={end("left")}
        onPointerCancel={end("left")}
      />
      {/* aim/fire zone */}
      <div
        className="pointer-events-auto absolute right-0 bottom-0 h-[62%] w-[46%] touch-none"
        onPointerDown={begin("right")}
        onPointerMove={move("right")}
        onPointerUp={end("right")}
        onPointerCancel={end("right")}
      />
      {knob(left, "#ffb347")}
      {knob(right, "#35e0d0")}

      {/* dash */}
      <button
        className="btn-tac pointer-events-auto absolute right-5 bottom-24 h-20 w-20 rounded-full border border-signal/50 bg-[#08201f]/80 text-[11px] leading-tight tracking-[0.2em] text-signal active:bg-signal/25"
        onPointerDown={(e) => {
          e.preventDefault();
          input.dashQueued = true;
        }}
      >
        DASH
      </button>

      {/* reload */}
      <button
        className="btn-tac pointer-events-auto absolute right-[7.5rem] bottom-[11rem] h-16 w-16 rounded-full border border-ember/50 bg-[#1a1008]/80 text-[10px] leading-tight tracking-[0.2em] text-ember-hot active:bg-ember/25"
        onPointerDown={(e) => {
          e.preventDefault();
          input.keys.add("KeyR");
          setTimeout(() => input.keys.delete("KeyR"), 90);
        }}
      >
        RELOAD
      </button>

      <button
        onClick={onPause}
        className="btn-tac panel clip-corner pointer-events-auto absolute top-3 right-3 h-10 w-10 font-display text-sm text-ash"
      >
        ❚❚
      </button>
    </div>
  );
}
