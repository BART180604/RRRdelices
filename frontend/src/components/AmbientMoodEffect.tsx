'use client';

import type { MenuKind } from '@/data/menu';

interface AmbientMoodEffectProps {
  kind: MenuKind;
}

const ICE_BUBBLES = [
  { left: '5%', size: 14, delay: '0s', duration: '8.5s', opacity: 0.65 },
  { left: '13%', size: 8, delay: '1.6s', duration: '7s', opacity: 0.55 },
  { left: '21%', size: 22, delay: '3s', duration: '10.5s', opacity: 0.5 },
  { left: '30%', size: 10, delay: '0.5s', duration: '8s', opacity: 0.6 },
  { left: '38%', size: 16, delay: '3.9s', duration: '9.8s', opacity: 0.45 },
  { left: '47%', size: 9, delay: '2.2s', duration: '7.5s', opacity: 0.58 },
  { left: '56%', size: 19, delay: '1s', duration: '11s', opacity: 0.48 },
  { left: '64%', size: 11, delay: '3.4s', duration: '7.4s', opacity: 0.62 },
  { left: '73%', size: 24, delay: '0.3s', duration: '11.5s', opacity: 0.42 },
  { left: '81%', size: 10, delay: '2.6s', duration: '8.2s', opacity: 0.56 },
  { left: '89%', size: 15, delay: '1.3s', duration: '9s', opacity: 0.52 },
  { left: '95%', size: 8, delay: '4.1s', duration: '6.9s', opacity: 0.6 },
];

const ICE_CUBES = [
  { left: '7%', top: '18%', size: 46, rotate: -18, delay: '0s', duration: '7s' },
  { left: '17%', top: '68%', size: 34, rotate: 24, delay: '1.4s', duration: '8.2s' },
  { left: '83%', top: '20%', size: 52, rotate: 15, delay: '0.8s', duration: '7.6s' },
  { left: '90%', top: '62%', size: 38, rotate: -26, delay: '2.1s', duration: '8.6s' },
  { left: '28%', top: '12%', size: 28, rotate: 32, delay: '1.8s', duration: '6.8s' },
  { left: '71%', top: '76%', size: 32, rotate: -12, delay: '0.5s', duration: '7.9s' },
];

const FROST_SPARKLES = [
  { left: '10%', top: '32%', size: 6, delay: '0.2s' },
  { left: '24%', top: '48%', size: 4, delay: '1.1s' },
  { left: '34%', top: '22%', size: 5, delay: '2.3s' },
  { left: '66%', top: '18%', size: 6, delay: '0.7s' },
  { left: '78%', top: '42%', size: 5, delay: '1.8s' },
  { left: '88%', top: '30%', size: 4, delay: '2.7s' },
  { left: '14%', top: '80%', size: 5, delay: '1.5s' },
  { left: '82%', top: '82%', size: 6, delay: '0.4s' },
];

const SMOKE_WISPS = [
  { left: '15%', width: 160, delay: '0s', duration: '10s' },
  { left: '34%', width: 220, delay: '2.2s', duration: '12s' },
  { left: '52%', width: 200, delay: '4.4s', duration: '11s' },
  { left: '72%', width: 170, delay: '1.3s', duration: '10.5s' },
];

const SPICE_EMBERS = [
  { left: '12%', size: 4, delay: '0.2s', duration: '7.5s', color: '#FFD28A' },
  { left: '24%', size: 3, delay: '2.1s', duration: '6.8s', color: '#FFA857' },
  { left: '37%', size: 5, delay: '1.4s', duration: '8.4s', color: '#FFE0B8' },
  { left: '49%', size: 3, delay: '3.5s', duration: '7.1s', color: '#FF9B42' },
  { left: '61%', size: 4, delay: '0.8s', duration: '8.8s', color: '#FFD28A' },
  { left: '73%', size: 3, delay: '2.8s', duration: '7.3s', color: '#FFB86C' },
  { left: '85%', size: 4, delay: '1.9s', duration: '8.1s', color: '#FFE0B8' },
];

/**
 * Effet visuel d'ambiance subtil en CSS pur (GPU friendly, désactivé si prefers-reduced-motion) :
 * - 'drink' : glaçons translucides flottants, givre sur les bords, éclats cristallins et bulles glacées
 * - 'dish'  : vapeur chaude, fumée légère et particules d'épices dorées
 */
export function AmbientMoodEffect({ kind }: AmbientMoodEffectProps) {
  if (kind === 'drink') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] overflow-hidden"
      >
        {/* Frosty icy edge vignette */}
        <div
          className="absolute inset-0"
          style={{
            boxShadow: 'inset 0 0 130px rgba(205, 240, 255, 0.34)',
            background:
              'radial-gradient(circle at 15% 15%, rgba(215, 246, 255, 0.24), transparent 38%), radial-gradient(circle at 85% 20%, rgba(200, 240, 255, 0.22), transparent 36%), radial-gradient(circle at 50% 100%, rgba(195, 236, 255, 0.18), transparent 45%)',
          }}
        />

        {/* Floating translucent ice cubes */}
        {ICE_CUBES.map((c, i) => (
          <span
            key={i}
            className="ambient-ice-cube absolute rounded-xl border border-white/60 backdrop-blur-[2px]"
            style={{
              left: c.left,
              top: c.top,
              width: `${c.size}px`,
              height: `${c.size}px`,
              transform: `rotate(${c.rotate}deg)`,
              background:
                'linear-gradient(135deg, rgba(255,255,255,0.42) 0%, rgba(200,240,255,0.16) 48%, rgba(255,255,255,0.06) 100%)',
              boxShadow:
                'inset 2px 2px 8px rgba(255,255,255,0.65), inset -2px -2px 10px rgba(150,220,255,0.28), 0 10px 26px rgba(0,25,45,0.22)',
              animationDelay: c.delay,
              animationDuration: c.duration,
            }}
          >
            {/* Specular ice reflection line */}
            <span className="absolute left-1.5 right-2.5 top-1.5 h-1 rounded-full bg-white/70 blur-[0.5px]" />
          </span>
        ))}

        {/* Crisp frost crystal sparkles */}
        {FROST_SPARKLES.map((s, i) => (
          <span
            key={i}
            className="ambient-frost-sparkle absolute rounded-full bg-white"
            style={{
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              boxShadow: '0 0 12px rgba(220, 248, 255, 0.95), 0 0 4px #ffffff',
              animationDelay: s.delay,
            }}
          />
        ))}

        {/* Rising icy water bubbles */}
        {ICE_BUBBLES.map((b, i) => (
          <span
            key={i}
            className="ambient-bubble absolute -bottom-8 rounded-full border border-cyan-100/80"
            style={{
              left: b.left,
              width: `${b.size}px`,
              height: `${b.size}px`,
              opacity: b.opacity,
              background:
                'radial-gradient(circle at 28% 28%, rgba(255,255,255,0.92), rgba(190,238,255,0.26) 62%, transparent 100%)',
              boxShadow:
                'inset 0 0 7px rgba(255,255,255,0.7), 0 0 10px rgba(190,238,255,0.35)',
              animationDelay: b.delay,
              animationDuration: b.duration,
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-[2] overflow-hidden"
    >
      {/* Warm gentle heat glow */}
      <div
        className="absolute inset-x-0 bottom-0 h-1/2 opacity-40"
        style={{
          background:
            'radial-gradient(ellipse at 50% 100%, rgba(255, 166, 77, 0.28), transparent 70%)',
        }}
      />
      {/* Soft rising smoke / steam wisps */}
      {SMOKE_WISPS.map((w, i) => (
        <span
          key={i}
          className="ambient-smoke absolute -bottom-24 rounded-full blur-3xl"
          style={{
            left: w.left,
            width: `${w.width}px`,
            height: `${w.width * 1.4}px`,
            background:
              'radial-gradient(circle, rgba(255, 224, 184, 0.16) 0%, rgba(255, 178, 102, 0.06) 55%, transparent 80%)',
            animationDelay: w.delay,
            animationDuration: w.duration,
          }}
        />
      ))}
      {/* Subtle floating spice embers */}
      {SPICE_EMBERS.map((e, i) => (
        <span
          key={i}
          className="ambient-ember absolute -bottom-4 rounded-full"
          style={{
            left: e.left,
            width: `${e.size}px`,
            height: `${e.size}px`,
            backgroundColor: e.color,
            boxShadow: `0 0 8px ${e.color}`,
            animationDelay: e.delay,
            animationDuration: e.duration,
          }}
        />
      ))}
    </div>
  );
}
