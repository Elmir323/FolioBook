import React, { useEffect, useState } from 'react';
export const names = {
  auto: 'По календарю',
  normal: 'Без эффектов',
  winter: 'Зима',
  spring: 'Весна',
  summer: 'Лето',
  autumn: 'Осень',
};
function current() {
  return ['winter', 'spring', 'summer', 'autumn'][
    Math.floor(((new Date().getMonth() + 1) % 12) / 3)
  ];
}
export function useSeason(mode) {
  const [local, set] = useState(current);
  useEffect(() => {
    const update = () => set(current());
    const timer = setInterval(update, 60000);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return mode === 'auto' || !mode ? local : mode;
}
function Flake() {
  return (
    <svg
      viewBox="-12 -12 24 24"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.5"
      strokeLinecap="round"
    >
      {Array.from({ length: 6 }, (_, n) => (
        <path
          key={n}
          transform={'rotate(' + n * 60 + ')'}
          d="M0 0V11 M-3 5L0 8L3 5 M0 4L3.46 2"
        />
      ))}
    </svg>
  );
}
export default React.memo(function Weather({ season }) {
  if (season === 'normal') return null;
  const snow = season === 'winter';
  return (
    <div className="atmosphere" aria-hidden="true" key={season}>
      {Array.from({ length: snow ? 42 : 16 }, (_, i) => (
        <i
          key={i}
          style={{
            '--size':
              (snow && i % 3
                ? 2 + (i % 4)
                : season === 'summer'
                  ? 3 + (i % 4)
                  : 9 + ((i * 7) % 10)) + 'px',
            '--sway': (i % 2 ? 1 : -1) * (10 + (i % 6) * 5) + 'px',
            left: ((i * 37.72 + 3) % 100) + '%',
            animationDelay: -(i * 7.631 + 0.7) + 's',
            animationDuration: (snow ? 9 : 12) + (i % 9) + 's',
            opacity: 0.4 + (i % 5) * 0.11,
          }}
        >
          <b>{snow && i % 3 === 0 && <Flake />}</b>
        </i>
      ))}
    </div>
  );
});
