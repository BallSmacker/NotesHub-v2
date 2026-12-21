import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { AeroBubble } from './AeroVisuals.jsx';

// Full-viewport Frutiger Aero atmospheric backdrop:
// - Light: bright azure sky, sunlit clouds sheen, distant green rolling hills, curving glass ribbons, floating bubbles
// - Dark: deep sapphire ocean, descending cyan light rays, rippling surface sheen, emerald seafloor hills, glowing bubbles
// Also powers #32 (cursor spotlight via RAF + CSS vars, zero React re-renders).
export default function AmbientBackground() {
  const spotlightRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return undefined;
    const isFinePointer = window.matchMedia?.('(pointer: fine)').matches;
    if (!isFinePointer) return undefined;

    let raf = 0;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.25;

    const commit = () => {
      raf = 0;
      if (spotlightRef.current) {
        spotlightRef.current.style.setProperty('--spot-x', `${targetX}px`);
        spotlightRef.current.style.setProperty('--spot-y', `${targetY}px`);
      }
    };

    const onMove = (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
      if (!raf) raf = window.requestAnimationFrame(commit);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [reduced]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Light theme: sunlit sky-azure, crisp aqua horizon & meadow bounce */}
      <div
        className="absolute inset-0 transition-opacity duration-700 dark:opacity-0"
        style={{
          background:
            'radial-gradient(1100px 620px at 88% -6%, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0) 58%),' +
            'radial-gradient(1080px 680px at 8% -4%, #7ed4ff 0%, rgba(126, 212, 255, 0) 60%),' +
            'radial-gradient(960px 580px at 82% 86%, rgba(102, 224, 150, 0.34) 0%, rgba(102, 224, 150, 0) 60%),' +
            'radial-gradient(900px 520px at 18% 92%, rgba(72, 212, 232, 0.28) 0%, rgba(72, 212, 232, 0) 58%),' +
            'linear-gradient(180deg, #98dcff 0%, #d2f0ff 36%, #eefaff 68%, #d2f3e8 100%)',
        }}
      />

      {/* Dark theme: deep ocean sapphire-navy with luminous cyan & sea-emerald glow */}
      <div
        className="absolute inset-0 opacity-0 transition-opacity duration-700 dark:opacity-100"
        style={{
          background:
            'radial-gradient(980px 540px at 54% -12%, rgba(56, 226, 238, 0.34) 0%, rgba(56, 226, 238, 0) 62%),' +
            'radial-gradient(860px 600px at 8% 22%, rgba(14, 116, 168, 0.42) 0%, rgba(14, 116, 168, 0) 60%),' +
            'radial-gradient(960px 600px at 86% 92%, rgba(16, 185, 129, 0.22) 0%, rgba(16, 185, 129, 0) 58%),' +
            'linear-gradient(180deg, #062844 0%, #061c34 44%, #041426 78%, #052235 100%)',
        }}
      />

      {/* Descending volumetric underwater rays (Dark) / warm sky beams (Light) */}
      <div
        className="aero-ray-breathe absolute -top-24 left-[22%] h-[78vh] w-52 opacity-40 blur-3xl dark:opacity-35"
        style={{
          background:
            'linear-gradient(180deg, rgba(165, 248, 255, 0.48) 0%, rgba(56, 189, 248, 0.14) 52%, transparent 100%)',
        }}
      />
      <div
        className="aero-ray-breathe absolute -top-16 right-[18%] h-[68vh] w-44 opacity-35 blur-3xl dark:opacity-28"
        style={{
          animationDelay: '-5s',
          background:
            'linear-gradient(180deg, rgba(255, 255, 255, 0.55) 0%, rgba(94, 234, 212, 0.18) 56%, transparent 100%)',
        }}
      />

      {/* Classic sweeping translucent Frutiger Aero glass ribbons along the top sky */}
      <svg
        className="absolute inset-x-0 top-0 h-[440px] w-full opacity-70 transition-opacity duration-500 dark:opacity-35"
        viewBox="0 0 1440 440"
        fill="none"
        preserveAspectRatio="xMidYMin slice"
      >
        <defs>
          <linearGradient id="aeroRibbonTop" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#7ee8ff" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#86efac" stopOpacity="0.16" />
          </linearGradient>
        </defs>
        <path
          d="M-60 95C240 215 560 15 920 120C1190 198 1340 90 1520 12V-20H-60V95Z"
          fill="url(#aeroRibbonTop)"
        />
        <path
          d="M-40 165C320 38 690 245 1090 112C1295 44 1400 100 1520 145"
          stroke="currentColor"
          strokeOpacity="0.22"
          strokeWidth="1.6"
          style={{ color: 'var(--border-glass)' }}
        />
      </svg>

      {/* Soft natural green rolling meadow hills (Light) / emerald ocean ridge (Dark) anchored at bottom edge */}
      <div className="absolute inset-x-0 bottom-0 h-[26vh] min-h-[160px] max-h-[260px] overflow-hidden opacity-40 dark:opacity-50">
        <svg
          className="aero-wave-shift h-full w-[112%] -ml-[6%]"
          viewBox="0 0 1600 240"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M0 130C240 70 460 175 740 118C1040 58 1310 152 1600 84V240H0V130Z"
            style={{ fill: 'var(--hill-back)', opacity: 0.45 }}
          />
          <path
            d="M0 165C320 115 620 205 940 148C1240 94 1420 178 1600 132V240H0V165Z"
            style={{ fill: 'var(--hill-mid)', opacity: 0.36 }}
          />
          <path
            d="M0 200C280 168 580 228 960 186C1260 154 1460 210 1600 184V240H0V200Z"
            style={{ fill: 'var(--hill-front)', opacity: 0.34 }}
          />
        </svg>
      </div>

      {/* Multi-depth glossy floating bubbles across the viewport perimeter */}
      <AeroBubble size={128} blur={2} opacity={0.42} delay={-3} className="absolute left-[2%] top-[24%] hidden lg:block" />
      <AeroBubble size={72} opacity={0.55} delay={-7} className="absolute left-[7%] bottom-[16%] hidden md:block" />
      <AeroBubble size={94} blur={1.5} opacity={0.46} delay={-1} className="absolute right-[3%] top-[38%] hidden lg:block" />
      <AeroBubble size={50} opacity={0.58} delay={-5} className="absolute right-[10%] bottom-[22%] hidden sm:block" />
      <AeroBubble size={28} opacity={0.62} delay={-2} variant="rise" className="absolute left-[18%] bottom-[8%] hidden sm:block" />
      <AeroBubble size={24} opacity={0.55} delay={-9} variant="rise" className="absolute right-[24%] bottom-[10%] hidden md:block" />

      {/* Cursor-following spotlight (#32) */}
      <div
        ref={spotlightRef}
        className="absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            'radial-gradient(540px circle at var(--spot-x, 50vw) var(--spot-y, 25vh), var(--spotlight-color), transparent 65%)',
        }}
      />
    </div>
  );
}
