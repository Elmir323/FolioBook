import { createPortal } from 'react-dom';
import { paintRim, sprite, randomStream } from './seasonArt.js';

import React, { useEffect, useState } from 'react';
function current() {
  return ['winter', 'spring', 'summer', 'autumn'][
    Math.floor(((new Date().getMonth() + 1) % 12) / 3)
  ];
}
export function useSeason() {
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
  return local;
}
export const Rim = React.memo(function Rim({ season, shelf }) {
  const ref = React.useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const paint = () => paintRim(canvas, season, shelf);
    // Long libraries should not rasterise every shelf on startup.
    if (shelf < 3 || !window.IntersectionObserver) {
      paint();
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        paint();
      }
    }, { rootMargin: '400px' });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [season, shelf]);
  if (season === 'normal') return null;
  return (
    <canvas
      aria-hidden="true"
      width={1200}
      height={100}
      ref={ref}
      className="rim"
    />
  );
});
export default React.memo(function Weather({ season }) {
  const ref = React.useRef(null);
  useEffect(() => {
    const surface = ref.current;
    if (!surface) return;
    const ctx = surface.getContext('2d');
    if (!ctx) return;
    const compact = navigator.deviceMemory <= 4 || navigator.hardwareConcurrency <= 4;
    const frameInterval = compact ? 48 : 30;
    const rnd = randomStream(1537);
    const layers = Array.from({ length: 6 }, (_, i) => sprite(season, i));
    const snow = season === 'winter',
      summer = season === 'summer';
    const density = snow ? 59 : summer ? 36 : 28;
    const dots = Array.from(
      { length: compact ? Math.ceil(density / 2) : density },
      (_, i) => ({
        x: rnd(),
        y: rnd(),
        phase: rnd() * 6.28,
        rate: 0.042 + rnd() * 0.068,
        size: snow
          ? i % 3
            ? 8 + rnd() * 12
            : 8 + rnd() * 15
          : summer
            ? 12 + rnd() * 24
            : 14 + rnd() * 12,
        speed: 0.34 + rnd() * 0.55,
      }),
    );
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame,
      last = 0,
      t = 0,
      w = 0,
      h = 0;
    function render() {
      ctx.clearRect(0, 0, w, h);
      const count = Math.min(dots.length, Math.round((dots.length * h) / 640));
      for (let i = 0; i < count; i++) {
        const d = dots[i];
        const phase = t * d.speed + d.phase;
        const x = d.x * w + Math.sin(phase) * (summer ? 32 : 18);
        const y = summer
          ? d.y * h + Math.cos(phase * 0.75) * 33
          : ((d.y + t * d.rate) % 1) * (h + 54) - 27;
        ctx.save();
        ctx.globalAlpha = summer
          ? 0.6 + 0.36 * Math.sin(phase * 3)
          : 0.68 + 0.25 * Math.cos(d.phase);
        ctx.translate(x, y);
        if (!summer) {
          ctx.rotate(phase * (i % 2 ? -1 : 1));
          if (!snow) ctx.scale(0.72 + 0.28 * Math.cos(phase * 2), 1);
        }
        ctx.drawImage(
          layers[snow && i % 4 === 1 ? 0 : i % 6],
          -d.size / 2,
          -d.size / 2,
          d.size,
          d.size,
        );
        ctx.restore();
      }
    }
    function tick(now) {
      if (now - last >= frameInterval) {
        t += Math.min(now - last, 55) / 1000;
        last = now;
        render();
      }
      frame = requestAnimationFrame(tick);
    }
    function start() {
      cancelAnimationFrame(frame);
      render();
      if (!document.hidden && !motion.matches) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }
    const top = document.querySelector('.cozy-head'),
      nav = document.querySelector('nav');
    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1 : 1.5);
      w = surface.clientWidth;
      h = surface.clientHeight;
      if (!h || !w) return;
      surface.width = Math.round(w * ratio);
      surface.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      render();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(surface);
    const bounds = new ResizeObserver(() => {
      surface.parentElement.style.top = top.offsetHeight + 'px';
      surface.parentElement.style.bottom = nav.offsetHeight + 'px';
    });
    bounds.observe(top);
    bounds.observe(nav);
    resize();
    start();
    document.addEventListener('visibilitychange', start);
    motion.addEventListener('change', start);
    return () => {
      observer.disconnect();
      bounds.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', start);
      motion.removeEventListener('change', start);
    };
  }, [season]);
  if (season === 'normal') return null;
  return createPortal(
    <div className={'atmosphere ' + season} aria-hidden="true">
      <canvas ref={ref} />
    </div>,
    document.body,
  );
});
