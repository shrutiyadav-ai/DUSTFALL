import type { ScoreEntry } from "@/game/types";
import { WEAPONS } from "@/game/types";

const KEY = "dustfall.scores.v1";

export function loadScores(): ScoreEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ScoreEntry[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((s) => typeof s.score === "number")
      .sort((a, b) => b.score - a.score)
      .slice(0, 12);
  } catch {
    return [];
  }
}

export function saveScore(entry: ScoreEntry): { list: ScoreEntry[]; rank: number } {
  const list = loadScores();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const rank = list.findIndex((s) => s === entry) + 1;
  const trimmed = list.slice(0, 12);
  try {
    localStorage.setItem(KEY, JSON.stringify(trimmed));
  } catch {
    /* storage unavailable */
  }
  return { list: trimmed, rank: rank || trimmed.length };
}

export function clearScores() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
}

const fmtTime = (s: number) => {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${r.toString().padStart(2, "0")}`;
};

export function HighScoresTable({
  scores,
  compact = false,
}: {
  scores: ScoreEntry[];
  compact?: boolean;
}) {
  if (!scores.length)
    return (
      <div className="panel clip-corner px-6 py-10 text-center text-sm text-ash/60">
        NO SIGNALS RECORDED YET.
        <br />
        <span className="text-ember-hot">DEPLOY</span> TO WRITE THE FIRST ENTRY.
      </div>
    );

  return (
    <div className="panel clip-corner overflow-hidden">
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="bg-ember/10 text-[10px] tracking-[0.25em] text-ember-hot">
            <th className="px-3 py-2 font-display">#</th>
            <th className="px-3 py-2 font-display">SCORE</th>
            <th className="px-3 py-2 font-display">KILLS</th>
            <th className="px-3 py-2 font-display">PLACE</th>
            <th className="px-3 py-2 font-display">WEAPON</th>
            {!compact && <th className="px-3 py-2 font-display">TIME</th>}
            {!compact && <th className="px-3 py-2 font-display">DATE</th>}
          </tr>
        </thead>
        <tbody className="font-body text-sm">
          {scores.map((s, i) => (
            <tr
              key={i}
              className={
                (i % 2 ? "bg-white/[0.02] " : "") +
                (s.win ? "text-signal" : "text-ash/90")
              }
            >
              <td className="px-3 py-1.5 font-display text-ember">
                {i === 0 ? "★" : i + 1}
              </td>
              <td className="px-3 py-1.5 font-display font-bold tracking-wide text-ember-hot">
                {s.score.toLocaleString()}
              </td>
              <td className="px-3 py-1.5">{s.kills}</td>
              <td className="px-3 py-1.5">
                {s.placement}
                <span className="text-ash/40">/{s.total}</span>
              </td>
              <td className="px-3 py-1.5 text-[11px] tracking-wider text-ash/70">
                {WEAPONS[s.weapon]?.short ?? s.weapon}
              </td>
              {!compact && (
                <td className="px-3 py-1.5 text-ash/70">{fmtTime(s.survived)}</td>
              )}
              {!compact && (
                <td className="px-3 py-1.5 text-[11px] text-ash/50">
                  {new Date(s.date).toLocaleDateString()}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
