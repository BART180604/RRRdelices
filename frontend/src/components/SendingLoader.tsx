'use client';

interface SendingLoaderProps {
  title: string;
  subtitle?: string;
}

const PETALS = Array.from({ length: 8 }).map((_, i) => ({
  angle: i * 45,
  delay: `${(i * 0.14).toFixed(2)}s`,
  color: i % 2 === 0 ? '#E91E63' : '#B82E58',
}));

/**
 * Animation de chargement / envoi de code inspirée de references/sendingAnimate.jpeg
 * (couronne de pétales rotative), adaptée à la palette Triple R Délices.
 */
export function SendingLoader({ title, subtitle }: SendingLoaderProps) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="relative flex h-28 w-28 items-center justify-center">
        <div className="auth-petal-ring relative h-24 w-24">
          {PETALS.map((petal, idx) => (
            <span
              key={idx}
              className="auth-petal absolute left-1/2 top-1/2 -ml-2 -mt-9 h-7 w-4 rounded-full"
              style={{
                background: `linear-gradient(180deg, ${petal.color}, #FFE0B8)`,
                transform: `rotate(${petal.angle}deg) translateY(-18px)`,
                transformOrigin: 'center 36px',
                animationDelay: petal.delay,
              }}
            />
          ))}
        </div>
        <span className="absolute flex h-11 w-11 items-center justify-center rounded-full bg-[#1C1412] text-xs font-black text-[#FFE0B8] shadow-md">
          3R
        </span>
      </div>

      <h2 className="mt-6 font-serif text-2xl font-bold text-[#1C1412]">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-2 max-w-xs text-sm text-neutral-500">{subtitle}</p>
      )}
    </div>
  );
}
