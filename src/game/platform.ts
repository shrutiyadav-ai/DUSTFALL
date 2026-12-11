/** Device detection shared by the React shell and the engine. */
export function detectTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  const coarse =
    window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
  const touchPoints =
    (navigator as Navigator & { maxTouchPoints?: number }).maxTouchPoints ?? 0;
  const smallScreen = Math.min(window.innerWidth, window.innerHeight) < 900;
  // Touchscreen laptops: only treat as mobile when the screen is phone-sized
  return coarse || (touchPoints > 0 && smallScreen);
}
