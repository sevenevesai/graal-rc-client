import './CyclingBackground.css';

interface CyclingBackgroundProps {
  /** Seconds for each dusk-to-night or night-to-dusk fade. */
  transitionDuration?: number;
  /** Seconds each image is held fully visible. */
  holdDuration?: number;
}

/** Night image underneath, dusk image on top; the dusk layer's opacity cycles to cross-fade. */
export function CyclingBackground({
  transitionDuration = 8,
  holdDuration = 4,
}: CyclingBackgroundProps) {
  const cycleDuration = (transitionDuration + holdDuration) * 2;

  // Keyframe stops, as percentages of one cycle: hold dusk, fade out, hold night, fade back in.
  const holdPct = (holdDuration / cycleDuration) * 100;
  const transitionPct = (transitionDuration / cycleDuration) * 100;
  const fadeOutStart = holdPct;
  const nightStart = holdPct + transitionPct;
  const fadeInStart = nightStart + holdPct;

  const keyframes = `
    @keyframes duskCycle {
      0% { opacity: 1; }
      ${fadeOutStart.toFixed(1)}% { opacity: 1; }
      ${nightStart.toFixed(1)}% { opacity: 0; }
      ${fadeInStart.toFixed(1)}% { opacity: 0; }
      100% { opacity: 1; }
    }
  `;

  return (
    <div className="cycling-bg-container">
      <style>{keyframes}</style>
      <div
        className="cycling-bg-layer"
        style={{ backgroundImage: `url('./login-bg-1-night.webp')` }}
      />
      <div
        className="cycling-bg-layer cycling-bg-dusk"
        style={{
          backgroundImage: `url('./login-bg-1-dusk.webp')`,
          animationDuration: `${cycleDuration}s`,
        }}
      />
    </div>
  );
}
