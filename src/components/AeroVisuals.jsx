import heroLight from '../assets/images/aero_hero_light_1797869797988.jpg';
import heroDark from '../assets/images/aero_hero_dark_1797869797311.jpg';
import bannerLight from '../assets/images/aero_banner_light_1797869797981.jpg';
import bannerDark from '../assets/images/aero_banner_dark_1797869799637.jpg';

// Authentic Frutiger Aero translucent glossy sphere with curved specular highlights & rim refraction.
export function AeroBubble({
  size = 64,
  className = '',
  style = {},
  blur = 0,
  opacity = 0.85,
  delay = 0,
  variant = 'drift',
}) {
  const animClass = variant === 'rise' ? 'aero-bubble-rise' : variant === 'static' ? '' : 'aero-bubble-drift';
  return (
    <span
      aria-hidden="true"
      className={`aero-bubble ${animClass} ${className}`}
      style={{
        width: size,
        height: size,
        opacity,
        filter: blur ? `blur(${blur}px)` : undefined,
        animationDelay: `${delay}s`,
        ...style,
      }}
    />
  );
}

// Vista / Windows 7 inspired glossy circular sphere badge for icons (PDF, folders, subjects, stats).
export function AeroOrbIcon({ children, background, size = 'md', className = '' }) {
  const sizes = {
    sm: 'h-9 w-9',
    md: 'h-11 w-11',
    lg: 'h-12 w-12',
    xl: 'h-14 w-14',
  };
  return (
    <span
      aria-hidden="true"
      className={`aero-orb-badge shrink-0 text-white ${sizes[size] || sizes.md} ${className}`}
      style={{ background }}
    >
      <span className="relative z-10 inline-flex items-center justify-center drop-shadow-[0_1px_1px_rgba(0,0,0,0.28)]">
        {children}
      </span>
    </span>
  );
}

// Full atmospheric hero container layering generated sky/hills (Light) and deep ocean/rays (Dark),
// smooth theme crossfade, drifting clouds/caustics, glossy floating bubbles, and wave seam divider.
export function AeroHeroScene({ children, className = '' }) {
  return (
    <section
      className={`relative overflow-hidden rounded-[2rem] border border-[var(--border-glass)] shadow-[var(--shadow-glass)] ${className}`}
      style={{ background: 'var(--bg-canvas)' }}
    >
      {/* Light theme panoramic landscape (sky, clouds, rolling green hills, shimmering water, bubbles) */}
      <img
        src={heroLight}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[62%_58%] transition-opacity duration-700 dark:opacity-0"
      />

      {/* Dark theme panoramic underwater scene (sapphire water, cyan sunbeams, emerald moss, bubbles) */}
      <img
        src={heroDark}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[58%_54%] opacity-0 transition-opacity duration-700 dark:opacity-100"
      />

      {/* Contrast scrim keeping left headline, search bar, and buttons effortlessly legible */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{ background: 'var(--hero-scrim)' }}
      />

      {/* Soft upper glossy arc (classic Vista/Aero glass horizon reflection) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-2/5 opacity-70 dark:opacity-45"
        style={{ background: 'var(--gloss-curve)' }}
      />

      {/* Subtle ambient drifting light ray (Dark) / warm sunlit shaft (Light) */}
      <div
        aria-hidden="true"
        className="aero-ray-breathe pointer-events-none absolute -top-20 right-[18%] h-[135%] w-40 blur-2xl"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.42) 0%, rgba(125,232,255,0.16) 55%, transparent 100%)',
        }}
      />

      {/* Layered translucent glossy bubbles with depth (background -> foreground) */}
      <AeroBubble
        size={96}
        blur={1}
        opacity={0.72}
        delay={-2}
        className="pointer-events-none absolute right-[5%] top-[10%] hidden sm:block"
      />
      <AeroBubble
        size={48}
        opacity={0.86}
        delay={-5}
        className="pointer-events-none absolute right-[42%] top-[12%] hidden md:block"
      />
      <AeroBubble
        size={34}
        opacity={0.78}
        delay={-8}
        variant="rise"
        className="pointer-events-none absolute bottom-[18%] left-[44%] hidden sm:block"
      />
      <AeroBubble
        size={64}
        opacity={0.74}
        delay={-3.5}
        className="pointer-events-none absolute bottom-[14%] right-[3%]"
      />
      <AeroBubble
        size={26}
        opacity={0.88}
        delay={-1.2}
        variant="rise"
        className="pointer-events-none absolute bottom-[24%] right-[16%] hidden lg:block"
      />

      {/* Subtle animated water-glass wave crest along the lower edge */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-14 overflow-hidden opacity-75">
        <svg
          className="aero-wave-shift h-full w-[112%] -ml-[4%]"
          viewBox="0 0 1600 80"
          preserveAspectRatio="none"
          fill="none"
        >
          <path
            d="M0 44C210 18 410 68 680 42C950 16 1210 66 1600 32V80H0V44Z"
            style={{ fill: 'rgba(255,255,255,0.28)' }}
            className="dark:opacity-30"
          />
          <path
            d="M0 54C260 36 520 72 860 50C1160 30 1380 62 1600 44V80H0V54Z"
            style={{ fill: 'var(--bg-canvas)', opacity: 0.42 }}
          />
        </svg>
      </div>

      {/* Interactive content layer */}
      <div className="relative z-10">{children}</div>
    </section>
  );
}

// Cohesive Frutiger Aero header banner for inner pages (Semester, Subject, Section, Search, Bookmarks, Admin, etc.)
export function AeroBannerHeader({ children, className = '', as: Tag = 'header' }) {
  return (
    <Tag
      className={`relative overflow-hidden rounded-[1.75rem] border border-[var(--border-glass)] shadow-[var(--shadow-glass)] ${className}`}
      style={{ background: 'var(--surface-glass)' }}
    >
      <img
        src={bannerLight}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right transition-opacity duration-700 dark:opacity-0"
      />
      <img
        src={bannerDark}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-0 transition-opacity duration-700 dark:opacity-100"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{ background: 'var(--banner-scrim)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-1/2 opacity-55 dark:opacity-30"
        style={{ background: 'var(--gloss-card)' }}
      />
      <AeroBubble
        size={42}
        opacity={0.75}
        delay={-4}
        className="pointer-events-none absolute right-5 top-4 hidden sm:block"
      />
      <AeroBubble
        size={22}
        opacity={0.8}
        delay={-1.5}
        className="pointer-events-none absolute bottom-4 right-20 hidden sm:block"
      />
      <div className="relative z-10">{children}</div>
    </Tag>
  );
}
