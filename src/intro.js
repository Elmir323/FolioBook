const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// A static dial and a single small jewel flare. The compositor runs the
// animation while the main thread reads IndexedDB and mounts the shelves.
export async function playIntro(shelves, loadLibrary) {
  const root = document.getElementById('root');
  const stage = document.createElement('div');
  stage.className = 'sh-intro';
  stage.setAttribute('role', 'status');
  stage.setAttribute('aria-label', 'Шабаш. Открываем библиотеку');
  const corner =
    '<svg viewBox="0 0 80 80" fill="none" stroke="currentColor"><path d="M2 79V2H79M8 56V8H56M2 35Q26 35 35 2M8 60C35 25 47 56 29 53C9 52 46 9 53 29C56 47 25 35 60 8"/><path d="M16 9Q17 15 22 16Q17 17 16 23Q15 17 10 16Q15 15 16 9" fill="currentColor"/></svg>';
  stage.innerHTML = `<div class="sh-border">${corner.repeat(4)}</div>
    <div class="sh-center">
      <div class="sh-seal">
        <svg class="sh-dial" viewBox="-160 -160 320 320" fill="none" stroke="currentColor">
          <circle r="151" opacity=".55"/>
          <circle r="136" opacity=".7"/>
          <circle r="143" pathLength="60" stroke-width="4" stroke-dasharray=".08 .92"/>
          <circle r="143" pathLength="12" stroke-width="8" stroke-dasharray=".05 .95"/>
          <path d="M0 -153Q1 -144 8 -143Q1 -142 0 -133Q-1 -142 -8 -143Q-1 -144 0 -153" fill="currentColor"/>
        </svg>
        <div class="sh-mark"><img src="./shabash.webp" alt=""><b></b></div>
      </div>
      <div class="sh-title">Шабаш</div>
      <div class="sh-track"><div class="sh-fill"></div></div>
    </div>`;
  root.inert = true;
  document.body.append(stage);

  // Let the first frame reach the screen before starting the clock.
  const logo = stage.querySelector('img');
  if (logo.decode) await Promise.race([logo.decode().catch(() => {}), wait(500)]);
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  stage.classList.add('lit');
  setTimeout(loadLibrary, 2050);
  await Promise.all([wait(3680), shelves]);
  stage.classList.add('leaving');
  await wait(320);
  stage.remove();
  root.inert = false;
}
