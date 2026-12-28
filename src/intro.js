// The same four-second timeline drives the launch screen and standalone preview.
export function playIntro() {
  const root = document.getElementById('root');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stage = document.createElement('div');
  stage.className = 'sh-intro';
  stage.setAttribute('role', 'status');
  stage.setAttribute('aria-label', 'Шабаш. Открываем библиотеку');
  const jewel =
    '<path fill="currentColor" d="M0 -10Q1 -1 8 0Q1 1 0 10Q-1 1 -8 0Q-1 -1 0 -10"/>';
  const corner =
    '<svg viewBox="0 0 80 80" fill="none" stroke="currentColor"><path d="M2 79V2H79M8 56V8H56M2 35Q26 35 35 2M8 60C35 25 47 56 29 53C9 52 46 9 53 29C56 47 25 35 60 8"/><g transform="translate(16 16) rotate(45)">' +
    jewel +
    '</g></svg>';
  const dial = Array.from(
    { length: 60 },
    (_, i) =>
      '<g transform="rotate(' +
      i * 6 +
      ') translate(0 -143)">' +
      (i % 15 === 0
        ? jewel
        : i % 5 === 0
          ? '<path d="M0 -5L3 0L0 5L-3 0Z" fill="currentColor"/>'
          : '<path d="M0 -2V2" stroke="currentColor"/>') +
      '</g>',
  ).join('');
  stage.innerHTML = `<div class="sh-border">${corner.repeat(4)}</div>
 <div class="sh-dust"></div>
 <div class="sh-center">
  <div class="sh-seal">
   <div class="sh-aura"></div>
   <svg class="sh-dial" viewBox="-160 -160 320 320" fill="none">
    <circle r="151" stroke="currentColor" opacity=".45"/><circle r="136" stroke="currentColor" opacity=".7"/>
    <circle r="132" stroke="currentColor" stroke-dasharray="1 4" opacity=".6"/>
    ${dial}
   </svg>
   <div class="sh-mark"><img src="./shabash.webp" alt=""><i></i><b></b></div>
  </div>
  <div class="sh-title">Шабаш</div>
  <div class="sh-caption">Личная библиотека</div>
  <div class="sh-track"><div class="sh-fill"></div><div class="sh-tip"></div></div>
 </div>`;
  root.inert = true;
  document.body.append(stage);
  const select = (s) => stage.querySelector('.sh-' + s);
  const animate = (
    el,
    frames,
    duration,
    delay = 0,
    easing = 'cubic-bezier(.22,.76,.23,1)',
  ) => {
    if (!reduced) el.animate(frames, { duration, delay, easing, fill: 'both' });
  };
  const dust = select('dust');
  for (let i = 0; i < 52 && !reduced; i++) {
    const spark = document.createElement('i');
    spark.style.left = ((i * 41.7) % 100) + '%';
    spark.style.top = ((i * 17.35) % 108) + '%';
    spark.style.width = 1 + (i % 3) + 'px';
    dust.append(spark);
    animate(
      spark,
      [
        { opacity: 0, transform: 'translate(0,30px)' },
        { opacity: 0.84, offset: 0.42 },
        {
          opacity: 0,
          transform: 'translate(' + Math.sin(i * 2) * 37 + 'px,-110px)',
        },
      ],
      2450 + (i % 7) * 250,
      (i % 13) * 205 - 1300,
      'ease-in-out',
    );
  }
  animate(select('border'), [{ opacity: 0 }, { opacity: 1 }], 1200);
  animate(
    select('aura'),
    [
      { opacity: 0, transform: 'scale(.42)' },
      { opacity: 1, transform: 'scale(1.14)', offset: 0.62 },
      { opacity: 0.75, transform: 'scale(1)' },
    ],
    3400,
  );
  animate(
    select('dial'),
    [
      { transform: 'rotate(-48deg) scale(.67)', opacity: 0 },
      { transform: 'rotate(0deg) scale(1)', opacity: 1 },
    ],
    2700,
  );
  animate(
    select('mark'),
    [
      { opacity: 0, transform: 'perspective(700px) rotateY(-48deg) scale(.6)' },
      { opacity: 1, transform: 'perspective(700px) rotateY(0) scale(1)' },
    ],
    1400,
    140,
  );
  animate(
    select('mark').querySelector('i'),
    [
      { transform: 'translateX(-115%) skewX(-22deg)' },
      { transform: 'translateX(115%) skewX(-22deg)' },
    ],
    1450,
    860,
    'ease-in-out',
  );
  animate(
    select('mark').querySelector('b'),
    [
      { opacity: 0, transform: 'scale(.3)' },
      { opacity: 1, transform: 'scale(1.3)', offset: 0.45 },
      { opacity: 0.42, transform: 'scale(.75)' },
    ],
    1520,
    1670,
    'ease-in-out',
  );
  for (const [s, delay] of [
    ['title', 650],
    ['caption', 1030],
  ])
    animate(
      select(s),
      [
        { opacity: 0, transform: 'translateY(14px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      920,
      delay,
    );
  animate(select('track'), [{ opacity: 0 }, { opacity: 1 }], 400, 120);
  const progress = 'cubic-bezier(.28,.08,.25,.97)';
  animate(
    select('fill'),
    [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }],
    3150,
    240,
    progress,
  );
  animate(
    select('tip'),
    [{ transform: 'translateX(0%)' }, { transform: 'translateX(100%)' }],
    3150,
    240,
    progress,
  );
  animate(
    select('center'),
    [{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }],
    590,
    3410,
    'ease-in',
  );
  animate(stage, [{ opacity: 1 }, { opacity: 0 }], 480, 3520, 'ease-in-out');
  setTimeout(() => {
    stage.remove();
    root.inert = false;
  }, 4000);
}
