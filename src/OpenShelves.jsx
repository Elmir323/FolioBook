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
  onTurn,
  onView,
  onMove,
  onFeature,
  onAdd,
  onNewShelf,
}) {
  const [menu, setMenu] = useState(null);
  const [drag, Drag] = useState(null);
  const pointer = useRef(null),
    suppress = useRef(false),
    dialog = useRef(null);
  function clear() {
    const p = pointer.current;
    if (!p) return;
    clearTimeout(p.timer);
    cancelAnimationFrame(p.frame);
    p.mark?.classList.remove('cozy-drop');
    pointer.current = null;
  }
  useEffect(() => clear, []);
  useEffect(() => {
    if (!menu) return;
    const d = dialog.current;
    d.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      d.close();
      document.body.style.overflow = old;
    };
  }, [menu]);
  function begin(e, b, front) {
    if (!e.isPrimary || e.button !== 0) return;
    suppress.current = false;
    clear();
    const p = (pointer.current = {
      b,
      x: e.clientX,
      y: e.clientY,
      el: e.currentTarget,
      pid: e.pointerId,
    });
    p.el.setPointerCapture(p.pid);
    p.timer = setTimeout(() => {
      suppress.current = true;
      p.held = true;
      navigator.vibrate?.(18);
      setMenu({ b, front });
    }, 480);
  }
  function hover(p) {
    const row = document
      .elementFromPoint(p.x, p.y)
      ?.closest('[data-cozy-shelf]');
    if (p.mark !== row) {
      p.mark?.classList.remove('cozy-drop');
      row?.classList.add('cozy-drop');
      p.mark = row;
    }
    const top = document
      .querySelector('.cozy-head')
      .getBoundingClientRect().bottom;
    const bottom = document.querySelector('nav').getBoundingClientRect().top;
    if (p.y < top + 30 || p.y > bottom - 30)
      window.scrollBy(0, p.y < top + 30 ? -7 : 7);
    const strip = row?.querySelector('.cozy-books');
    if (strip) {
      const box = strip.getBoundingClientRect();
      if (p.x < box.left + 22 || p.x > box.right - 22)
        strip.scrollLeft += p.x < box.left + 22 ? -5 : 5;
    }
    p.frame = requestAnimationFrame(() => hover(p));
  }
  function move(e) {
    const p = pointer.current;
    if (!p || p.held || p.pid !== e.pointerId) return;
    if (!p.active) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
      clearTimeout(p.timer);
      suppress.current = true;
      p.active = true;
      p.frame = requestAnimationFrame(() => hover(p));
    }
    p.x = e.clientX;
    p.y = e.clientY;
    Drag({ b: p.b, x: p.x, y: p.y });
  }
  function end(e, cancel = false) {
    const p = pointer.current;
    if (!p || p.pid !== e.pointerId) return;
    clear();
    Drag(null);
    if (!p.active || cancel) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const row = el?.closest('[data-cozy-shelf]');
    const target = el?.closest('[data-cozy-book]');
    if (!row || target?.dataset.cozyBook === p.b.id) return;
    const rect = target?.getBoundingClientRect();
    const after = rect && e.clientX > rect.left + rect.width / 2;
    const dest = favoritesOnly ? p.b.shelf : Number(row.dataset.cozyShelf);
    const first = row.querySelector('[data-cozy-book]');
    const beforeFirst =
      !target && first && e.clientX < first.getBoundingClientRect().left;
    onMove(
      p.b.id,
      dest,
      (beforeFirst ? first : target)?.dataset.cozyBook,
      after,
    );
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
          onPointerDown={(e) => begin(e, b, front)}
          onPointerMove={move}
          onPointerUp={(e) => end(e)}
          onPointerCancel={(e) => end(e, true)}
          onLostPointerCapture={(e) => end(e, true)}
          onContextMenu={(e) => {
            e.preventDefault();
            if (e.pointerType !== 'touch' && !pointer.current)
              setMenu({ b, front });
          }}
          onKeyDown={(e) => {
            if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
              e.preventDefault();
              setMenu({ b, front });
            }
          }}
          aria-haspopup="dialog"
          onClick={() => {
            if (!suppress.current) onOpen(b);
            suppress.current = false;
          }}
          data-finish={b.material || 'leather'}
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
              item(
                b,
                favoritesOnly
                  ? b.faceOut !== false
                  : isFaceOut(b, featured, list.length),
              ),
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
      {menu && (
        <dialog
          ref={dialog}
          className="actions"
          onCancel={() => setMenu(null)}
          aria-label="Действия с книгой"
          onPointerDownCapture={() => {
            suppress.current = false;
          }}
          onClickCapture={(e) => {
            if (suppress.current && e.detail) {
              e.stopPropagation();
              e.preventDefault();
              suppress.current = false;
            }
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setMenu(null);
          }}
        >
          <div>
            <div className="action-title">
              <div className="mini">
                <Binding book={menu.b} />
              </div>
              <div>
                <strong>{menu.b.title}</strong>
                <small>{menu.b.author}</small>
              </div>
            </div>
            <button
              onClick={() => {
                onTurn(menu.b, !menu.front);
                setMenu(null);
              }}
            >
              {menu.front ? 'Повернуть корешком' : 'Повернуть обложкой'}
            </button>
            <button
              onClick={() => {
                setMenu(null);
                onView(menu.b);
              }}
            >
              Вращать в 3D
            </button>
            <button
              onClick={() => {
                onFeature(menu.b.id, !featured.includes(menu.b.id));
                setMenu(null);
              }}
            >
              {featured.includes(menu.b.id)
                ? 'Убрать из избранного'
                : 'Добавить в избранное'}
            </button>
            <label>
              Переместить на полку
              <select
                value={menu.b.shelf}
                onChange={(e) => {
                  onMove(menu.b.id, +e.target.value);
                  setMenu(null);
                }}
              >
                {Array.from({ length: shelves }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <button
              onClick={() => {
                setMenu(null);
                onOpen(menu.b);
              }}
            >
              Открыть карточку
            </button>
            <button className="dismiss" onClick={() => setMenu(null)}>
              Закрыть
            </button>
          </div>
        </dialog>
      )}
      {drag && (
        <div className="cozy-drag" style={{ left: drag.x, top: drag.y }}>
          <Binding book={drag.b} />
        </div>
      )}
    </div>
  );
}
