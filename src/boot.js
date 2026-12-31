import './intro.css';
import { playIntro } from './intro.js';

let ready;
const shelves = new Promise(resolve => { ready = resolve; });
const intro = playIntro(shelves, async () => {
  try {
    const { start } = await import('./main.jsx');
    start(ready, intro);
  } catch {
    document.getElementById('root').textContent =
      'Не удалось открыть библиотеку. Перезапустите приложение.';
    ready();
  }
});
