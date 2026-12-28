import React, { useRef, useState, useEffect } from 'react';
import Binding from './Binding.jsx';
export function isFaceOut(b, featured, count) {
  return b.faceOut ?? (featured.includes(b.id) || !!b.front || count <= 2);
}
export default function OpenShelves({
  favoritesOnly,
  books,
  shelves,
  featured,
  editing,
  onOpen,
  onMove,
  onFeature,
  onAdd,
  onNewShelf,
}) {
  const [drag, Drag] = useState(null);
  const pointer = useRef(null),
    timer = useRef(null),
    suppress = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  function begin(e, b) {
    suppress.current = false;
    if (!editing || favoritesOnly || !e.isPrimary) return;
    pointer.current = {
      id: b.id,
      b,
      x: e.clientX,
      y: e.clientY,
      active: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    timer.current = setTimeout(() => {
      const p = pointer.current;
      if (!p) return;
      p.active = true;
      suppress.current = true;
      navigator.vibrate?.(15);
      Drag({ b, x: p.x, y: p.y });
    }, 100);
  }
  function move(e) {
    const p = pointer.current;
    if (!p) return;
    if (!p.active) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 7) return;
      clearTimeout(timer.current);
      p.active = true;
      suppress.current = true;
    }
    Drag({ b: p.b, x: e.clientX, y: e.clientY });
    document
      .querySelectorAll('.cozy-drop')
      .forEach((n) => n.classList.remove('cozy-drop'));
    document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest('[data-cozy-shelf]')
      ?.classList.add('cozy-drop');
  }
  function end(e, cancel = false) {
    clearTimeout(timer.current);
    const p = pointer.current;
    pointer.current = null;
    Drag(null);
    document
      .querySelectorAll('.cozy-drop')
      .forEach((n) => n.classList.remove('cozy-drop'));
    if (!p?.active || cancel) return;
    const el = document.elementFromPoint(e.clientX, e.clientY),
      row = el?.closest('[data-cozy-shelf]'),
      target = el?.closest('[data-cozy-book]');
    if (row && target?.dataset.cozyBook !== p.id)
      onMove(p.id, Number(row.dataset.cozyShelf), target?.dataset.cozyBook);
  }
  function item(b, front) {
    const height = Math.max(43, Math.min(82, (+b.h || 21) * 3.45));
    const width = front
      ? Math.min(30, Math.max(16, (+b.w || 14) * 1.73))
      : Math.min(12, Math.max(6.8, (+b.d || 3) * 2.42));
    const starred = featured.includes(b.id);
    return (
      <div
        key={b.id}
        className="volume"
        data-cozy-book={b.id}
        style={{ '--height': height + '%', '--width': width + 'cqw' }}
      >
        <button
          className={
            'cozy-book ' +
            (front ? 'face-out' : 'spine') +
            (drag?.b.id === b.id ? ' lifted' : '')
          }
          onPointerDown={(e) => begin(e, b)}
          onPointerMove={move}
          onPointerUp={(e) => end(e)}
          onPointerCancel={(e) => end(e, true)}
          onContextMenu={(e) => e.preventDefault()}
          onClick={() => {
            if (!suppress.current) onOpen(b);
            suppress.current = false;
          }}
          aria-label={b.title}
        >
          <Binding book={b} side={front ? 'front' : 'spine'} />
        </button>
        {editing && (
          <button
            className="cozy-star"
            aria-label={'Избранное — ' + b.title}
            aria-pressed={starred}
            onClick={() => onFeature(b.id, !starred)}
          >
            {starred ? '★' : '☆'}
          </button>
        )}
      </div>
    );
  }
  const rows = favoritesOnly
    ? [books.filter((b) => featured.includes(b.id))]
    : Array.from({ length: shelves }, () => []);
  if (!favoritesOnly) for (const b of books) rows[b.shelf]?.push(b);
  return (
    <div className={'cozy-shelves ' + (editing ? 'editing' : '')}>
      {rows.map((list, s) => (
        <section
          key={s}
          id={'cozy-shelf-' + s}
          data-cozy-shelf={s}
          aria-label={favoritesOnly ? 'Избранное' : 'Полка ' + (s + 1)}
          className={'cozy-row bay-' + (s % 3)}
        >
          <div className="cozy-books">
            {list.map((b) =>
              item(b, favoritesOnly || isFaceOut(b, featured, list.length)),
            )}
            {!list.length &&
              (favoritesOnly ? (
                <div className="cozy-empty">
                  Нажмите ☆ в режиме редактирования полок, чтобы выбрать книги.
                </div>
              ) : (
                <button className="cozy-empty" onClick={() => onAdd(s)}>
                  ＋ Добавить книгу
                </button>
              ))}
          </div>
        </section>
      ))}
      {!favoritesOnly && (
        <button className="cozy-new" onClick={onNewShelf}>
          ＋ Создать полку
        </button>
      )}
      {drag && (
        <div className="cozy-drag" style={{ left: drag.x, top: drag.y }}>
          <Binding book={drag.b} />
        </div>
      )}
    </div>
  );
}
