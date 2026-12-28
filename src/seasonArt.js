// Small cached sprites keep the foreground to one composited layer.
const tau = Math.PI * 2;
export function randomStream(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}
function bloom(c, r, rgb) {
  const halo = c.createRadialGradient(0, 0, 0, 0, 0, r);
  halo.addColorStop(0, 'rgba(' + rgb + ',.97)');
  halo.addColorStop(0.18, 'rgba(' + rgb + ',.68)');
  halo.addColorStop(0.43, 'rgba(' + rgb + ',.23)');
  halo.addColorStop(1, 'rgba(' + rgb + ',0)');
  c.fillStyle = halo;
  c.fillRect(-r, -r, 2 * r, 2 * r);
}
function dot(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fill();
}
function line(c, x, y, u, v) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.stroke();
}
function leaf(c, w, h, first, last) {
  const grad = c.createLinearGradient(-w, 0, w, 0);
  grad.addColorStop(0, first);
  grad.addColorStop(0.49, last);
  grad.addColorStop(0.51, first);
  grad.addColorStop(1, last);
  c.fillStyle = grad;
  c.beginPath();
  c.moveTo(0, -h);
  c.bezierCurveTo(w * 1.36, -h * 0.44, w, h * 0.6, 0, h);
  c.bezierCurveTo(-w, h * 0.6, -w * 1.36, -h * 0.44, 0, -h);
  c.fill();
}
function blossom(c, r) {
  for (let i = 0; i < 5; i++) {
    c.rotate(tau / 5);
    const grad = c.createLinearGradient(0, 0, 0, r);
    grad.addColorStop(0, '#b93454');
    grad.addColorStop(1, '#ffe8e5');
    c.fillStyle = grad;
    c.beginPath();
    c.ellipse(0, r * 0.53, r * 0.35, r * 0.52, 0, 0, tau);
    c.fill();
  }
  dot(c, 0, 0, r * 0.2, '#ffda78');
}
export function sprite(season, index) {
  const image = document.createElement('canvas');
  image.width = image.height = 80;
  const c = image.getContext('2d');
  c.translate(40, 40);
  if (season === 'winter') {
    if (index % 3 === 0) {
      bloom(c, 38, '212,233,255');
      dot(c, 0, 0, 12, 'white');
    } else {
      c.shadowBlur = 4;
      c.shadowColor = '#6f91be';
      c.lineCap = 'round';
      c.strokeStyle = '#fffffc';
      c.lineWidth = 3.7;
      for (let i = 0; i < 6; i++) {
        c.rotate(tau / 6);
        line(c, 0, 0, 0, 34);
        line(c, -9, 17, 0, 26);
        line(c, 9, 17, 0, 26);
        line(c, 0, 11, 9.52, 5.5);
        if (index % 2) line(c, -6, 31, 6, 31);
      }
    }
  } else if (season === 'autumn') {
    const grad = c.createLinearGradient(-30, -24, 23, 25);
    grad.addColorStop(0, '#ffda52');
    grad.addColorStop(0.5, index % 2 ? '#f87519' : '#ffb630');
    grad.addColorStop(1, '#982908');
    c.fillStyle = grad;
    c.fill(
      new Path2D(
        'M0 -36 L7 -14 18 -22 15 -4 34 -11 28 4 34 10 6 20 8 26 -8 26 -6 20 -34 10 -27 4 -34 -11 -15 -4 -18 -22 -7 -14 Z',
      ),
    );
    c.strokeStyle = '#9a3718';
    c.lineWidth = 1.6;
    line(c, 0, -27, 0, 36);
    line(c, -25, -2, 0, 16);
    line(c, 25, -2, 0, 16);
  } else if (season === 'spring') {
    if (index % 3 === 0) blossom(c, 32);
    else {
      const paint = c.createLinearGradient(0, -24, 0, 28);
      paint.addColorStop(0, '#fff4e8');
      paint.addColorStop(0.65, '#ffa8b9');
      paint.addColorStop(1, '#d05375');
      c.fillStyle = paint;
      c.fill(new Path2D('M0 32 C-36 8 -27 -43 -1 -23 C25 -46 30 10 0 32'));
    }
  } else {
    bloom(c, 40, index % 2 ? '255,202,59' : '255,244,128');
    dot(c, 0, 0, 6, '#fffbd6');
  }
  return image;
}

// Decorations sit on the lip of the wood, in front of the feet of the books.
export function paintRim(canvas, season, shelf) {
  const w = 1200,
    h = 100,
    c = canvas.getContext('2d');
  const rnd = randomStream(533 + shelf * 791);
  c.clearRect(0, 0, w, h);
  const base = 51;
  if (season === 'winter') {
    c.save();
    const snow = c.createLinearGradient(0, 34, 0, 61);
    snow.addColorStop(0, '#faffff');
    snow.addColorStop(0.57, '#e7f2fc');
    snow.addColorStop(1, '#96b0c8');
    c.fillStyle = snow;
    c.shadowColor = '#0c162784';
    c.shadowBlur = 7;
    c.shadowOffsetY = 6;
    c.beginPath();
    c.moveTo(0, 58);
    for (let x = 0; x <= w; x += 3) {
      const y =
        base -
        7 -
        4 * Math.sin(x / 56 + shelf) -
        3 * Math.cos(x / 27) -
        1.7 * Math.sin(x / 9) -
        rnd() * 2;
      c.lineTo(x, y);
    }
    for (let x = w; x >= 0; x -= 5)
      c.lineTo(x, 58 + Math.sin(x / 29) * 2 + rnd() * 1.5);
    c.closePath();
    c.fill();
    c.restore();
    for (let i = 0; i < 540; i++)
      dot(c, rnd() * w, base - 5 + rnd() * 9, rnd() * 1.5, '#ffffffaa');
  } else {
    c.strokeStyle = '#644621';
    c.lineWidth = 2;
    c.beginPath();
    for (let x = 0; x <= w; x += 3)
      c.lineTo(x, base + 4 + 4 * Math.cos(x / 48 + shelf));
    c.stroke();
  }
  for (const side of [-1, 1]) {
    c.save();
    c.translate(side === -1 ? 0 : w, base);
    c.scale(-side, 1);
    const length = (shelf % 2 === 0) === (side === -1) ? 180 : 108;
    for (let n = 0; n < length; n += season === 'winter' ? 3 : 13) {
      c.save();
      const k = (length - n) / length;
      c.translate(n, 5 * Math.sin(n / 53));
      c.rotate(Math.PI / 2 + (rnd() - 0.5) * 1.7);
      if (season === 'winter') {
        c.strokeStyle = ['#1b4126', '#405e35', '#788747', '#315037', '#99a776'][
          Math.floor(rnd() * 5)
        ];
        c.lineWidth = 2.5;
        line(c, 0, 0, 0, -(18 + 24 * k) * (0.6 + rnd() * 0.4));
      } else {
        const fall = season === 'autumn';
        leaf(
          c,
          6 + rnd() * 5,
          12 + 9 * k,
          fall ? '#a63815' : '#315122',
          fall ? '#ffb434' : '#9db753',
        );
      }
      c.restore();
    }
    for (let j = 15; j < length - 4; j += 47) {
      c.save();
      c.translate(j, rnd() * 10 - 4);
      if (season === 'winter') {
        for (let k = 0; k < 3; k++) {
          c.rotate(tau / 3);
          dot(c, 8, 0, 6, '#9c151c');
          dot(c, 6, -2, 2, '#ffb592');
        }
      } else if (season === 'spring') blossom(c, 14 + rnd() * 5);
      else if (season === 'autumn')
        c.drawImage(sprite('autumn', j), -21, -26, 42, 42);
      else {
        for (let k = 0; k < 9; k++) {
          c.rotate(tau / 9);
          dot(c, 9, 0, 4, '#fff6c3');
        }
        dot(c, 0, 0, 6, '#ffc040');
      }
      c.restore();
    }
    c.restore();
  }
  if (season === 'winter' || season === 'summer') {
    for (let x = 28; x < w; x += 76) {
      c.save();
      c.translate(x, base + 10 + Math.sin(x / 25) * 4);
      bloom(c, 24, '255,165,52');
      dot(c, 0, 0, 4, '#fffce0');
      c.restore();
    }
  }
}
