let grain;
// Shared artwork for the shelf, list and Three.js materials. User photos take priority.
export function paintBinding(ctx, book, side) {
  const spine = side === 'spine',
    w = spine ? 128 : 420,
    h = 640;
  ctx.save();
  ctx.scale(ctx.canvas.width / w, ctx.canvas.height / h);
  const ivories = ['demo0', 'demo4', 'demo9'];
  const ivory =
    (book.design === 'ivory' || (!book.design && ivories.includes(book.id))) &&
    side === 'front';
  const base = side === 'back' ? '#43221c' : ivory ? '#ead6ae' : book.color || '#71362b';
  const ink = ivory ? '#492117' : '#fff0bf';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  let seed = 3321;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Reuse a small tile instead of painting thousands of grain marks per book.
  if(!grain){
    grain=document.createElement('canvas')
    grain.width=grain.height=96
    const tile=grain.getContext('2d')
    for(let i=0;i<690;i++){
      tile.fillStyle=random()>.5?'#fff4d61a':'#210e0321'
      tile.fillRect(random()*96,random()*96,random()*3,random()*4)
    }
  }
  ctx.fillStyle=ctx.createPattern(grain,'repeat')
  ctx.fillRect(0,0,w,h)
  const gold = ctx.createLinearGradient(0, 0, w, h);
  ['#9b622b', '#fff1ad', '#b68141', '#ffe196', '#ac7138'].forEach((c, i) =>
    gold.addColorStop(i / 4, c),
  );
  ctx.strokeStyle = ivory ? '#956532' : gold;
  ctx.lineWidth = 2;
  const line = (x, y, a, b) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(a, b);
    ctx.stroke();
  };
  const gem = (x, y, r) => {
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.6, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r * 0.6, y);
    ctx.closePath();
    ctx.fill();
  };
  ctx.fillStyle = gold;
  ctx.textAlign = 'center';
  const title = book.title || 'Новая книга';
  if (side === 'back') {
    // One walnut binding and foil maker's mark for all editions. Leave old
    // photos in storage for backwards compatibility, but never draw them.
    ctx.strokeRect(18, 18, 375, 604);
    ctx.strokeRect(24, 24, 363, 592);
    ctx.translate(205, 320);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      line(0, 17, 0, 55);
      line(-18, 34, 0, 52);
      line(18, 34, 0, 52);
      gem(0, 67, 8);
      gem(32, 32, 5);
    }
    ctx.font = 'bold 30px Georgia, serif';
    ctx.fillText('Ш', 0, 10);
  } else if (spine) {
    for (const y of [24, 55, 113, 523, 575, 608]) {
      ctx.fillStyle = '#1c07068c';
      ctx.fillRect(0, y, w, 9);
      ctx.fillStyle = gold;
      ctx.fillRect(0, y, w, 4);
      line(0, y - 5, w, y - 5);
    }
    for (const y of [87, 551]) {
      gem(64, y, 17);
      gem(38, y, 6);
      gem(90, y, 6);
      line(8, y, 24, y);
      line(104, y, 120, y);
    }
    ctx.translate(64, 320);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = ink;
    ctx.font = '51px Georgia, serif';
    ctx.fillText(title, 0, 15, 374);
  } else {
    ctx.strokeRect(27, 17, 376, 606);
    ctx.strokeRect(33, 23, 364, 594);
    for (const x of [50, 380])
      for (const y of [40, 600]) {
        ctx.beginPath();
        ctx.arc(x, y, 16, 0, Math.PI * 2);
        ctx.stroke();
      }
    ctx.fillStyle = ink;
    ctx.font = 'italic 31px Georgia, serif';
    ctx.fillText(book.author || '', 215, 100, 310);
    line(137, 130, 200, 130);
    gem(215, 130, 8);
    line(230, 130, 293, 130);
    if (side === 'front') {
      ctx.font = 'bold 43px Georgia, serif';
      const lines = [];
      for (const word of title.trim().split(/\s+/)) {
        const last = lines.length - 1;
        if (last < 0 || ctx.measureText(lines[last] + ' ' + word).width > 326)
          lines.push(word);
        else lines[last] += ' ' + word;
      }
      lines
        .slice(0, 4)
        .forEach((s, i) =>
          ctx.fillText(
            s,
            215,
            245 + (i - (Math.min(lines.length, 4) - 1) / 2) * 47,
            328,
          ),
        );
    }
    if (book.design === 'night') {
      ctx.translate(215, 459);
      for (let i = 0; i < 85; i++)
        gem((random() - 0.5) * 320, (random() - 0.5) * 212, 1 + random() * 3);
      for (let i = 0; i < 32; i++) {
        ctx.rotate(Math.PI / 16);
        line(0, 71, 0, i % 2 ? 86 : 105);
        if (!(i % 4)) gem(0, 113, 6);
      }
      ctx.fillStyle = gold;
      ctx.beginPath();
      ctx.arc(0, 0, 63, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = base;
      ctx.beginPath();
      ctx.arc(20, -13, 54, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillStyle = gold;
      gem(24, -10, 26);
      ctx.restore();
      return;
    }
    // Botanical foil stamp
    ctx.translate(215, 554);
    for (let i = -2; i <= 2; i++) {
      ctx.save();
      ctx.rotate(i * 0.37);
      const length = 182 - Math.abs(i) * 21;
      line(0, 0, 0, -length);
      for (let j = 0; j < 6; j++) {
        const sign = j % 2 ? 1 : -1;
        ctx.beginPath();
        ctx.ellipse(13 * sign, -26 - j * 17, 8, 22, sign * 0.8, 0, Math.PI * 2);
        ctx.fillStyle = ivory ? (j % 3 ? '#65704a' : '#344f3d') : gold;
        ctx.fill();
      }
      ctx.translate(0, -length);
      for (let j = 0; j < 17; j++) {
        ctx.rotate(2.4);
        ctx.beginPath();
        ctx.ellipse(
          0,
          -19 + j * 0.95,
          17 - j * 0.66,
          15 - j * 0.6,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = ivory
          ? ['#993f3c', '#db9075', '#f2b694', '#b34c48'][j % 4]
          : base;
        ctx.fill();
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }
    gem(0, 14, 15);
  }
  ctx.restore();
}
