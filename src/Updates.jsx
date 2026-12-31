import React, {useEffect, useState, useRef} from 'react';
import {flushed} from './libraryStore.js';
import './settings.css';

const bridge = window.ShabashUpdates;
const messages = {
  available: 'Доступно обновление',
  checking: 'Проверяю обновления…',
  loading: 'Загружаю обновление',
  ready: 'Обновление загружено',
  error: 'Не удалось загрузить обновление',
  rollback: 'Восстановлена предыдущая версия',
  offline: 'Проверка недоступна. Попробуйте позже.',
  current: 'Установлена последняя версия',
};
export function Updates({settings, enabled, editing, saving}) {
  const [state, set] = useState({phase:'idle'});
  const [hidden, hide] = useState(false);
  const manual = useRef(false);
  useEffect(() => {
    if (!bridge || !enabled) return;
    bridge.healthy();
    let timer, lastCheck = 0;
    const sync = () => {
      clearTimeout(timer);
      const data = JSON.parse(bridge.status());
      set(old=>!manual.current && data.phase==='checking' && old.phase==='available'? old : data);
      if (['checking','loading'].includes(data.phase)) timer = setTimeout(sync,250);
      else if (data.phase === 'available') {
        hide(!manual.current && localStorage.getItem('later-build') === String(data.next));
      }
      if (data.phase!=='checking') manual.current = false;
    };
    function check(force=false) {
      if (!force && (document.hidden || Date.now()-lastCheck < 45000)) return;
      const {phase} = JSON.parse(bridge.status());
      if (!force && ['ready','loading','checking'].includes(phase)) return sync();
      if (!force && ['error','rollback'].includes(phase) && !lastCheck) {
        lastCheck=Date.now(); return sync();
      }
      if (force) { hide(false); manual.current = true; }
      lastCheck = Date.now();
      bridge.check();
      sync();
    }
    const auto = () => check();
    const interact = (e) => {
      if (e.detail === 'check') check(true);
      else { hide(false); bridge.download(); sync(); }
    };
    sync();
    const startup = setTimeout(auto,600);
    const interval = setInterval(auto,60000);
    document.addEventListener('visibilitychange', auto);
    window.addEventListener('online',auto);
    window.addEventListener('shabash-update', interact);
    return () => {
      clearTimeout(timer); clearTimeout(startup); clearInterval(interval);
      document.removeEventListener('visibilitychange',auto);
      window.removeEventListener('online',auto);
      window.removeEventListener('shabash-update', interact);
    };
  },[enabled]);
  if (!bridge || !enabled) return null;
  const {phase, next, current, percent} = state;
  const busy = ['checking','loading'].includes(phase);
  const banner = !hidden && ['available','loading','ready','error','rollback'].includes(phase);
  if (!settings && !banner) return null;
  const run = detail => window.dispatchEvent(new CustomEvent('shabash-update',{detail}));
  const dismiss = () => {
    if (phase==='available') localStorage.setItem('later-build',String(next));
    hide(true);
  };
  const restart = async () => {
    if (saving || (editing && !confirm('Несохранённые правки будут потеряны. Перезапустить?'))) return;
    await flushed();
    bridge.restart();
  };
  return <section className={'release-box '+(settings?'inside':'floating')} role="status">
    <div><strong>{messages[phase] || 'Обновления'}</strong>
      <small>{phase==='loading' ? percent+'%' : phase==='ready'
        ? 'Перезапустите приложение, чтобы установить обновление.'
        : phase==='error' ? 'Текущая версия сохранена. Проверьте соединение и свободное место.'
        : 'Шабаш 2 · сборка '+(phase==='available'?next:current)}</small>
      {phase==='loading' && <progress max="100" value={percent}/>}
    </div>
    {phase==='ready' ? <button disabled={saving} onClick={restart}>Перезапустить</button>
      : phase==='available' || phase==='error' ? <button onClick={()=>run('download')}>{phase==='error'?'Повторить':'Обновить'}</button>
      : !busy && settings && <button onClick={()=>run('check')}>Проверить</button>}
    {!settings && !busy && <button className="later" aria-label="Позже" onClick={dismiss}>×</button>}
  </section>;
}
