import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import Scanner from './Scanner.jsx';
import OpenShelves from './OpenShelves.jsx';
import { place, isFaceOut } from './placement.js';
import Icon from './Icon.jsx';
import Binding from './Binding.jsx';
import Book3D from './Book3D.jsx';
import './upgrade.css';
import './cozy.css';
import './atmosphere.css';
import './oak.css';
import { Crest, Flourish } from './Manuscript.jsx';
import Weather, { names, useSeason, SeasonPicker } from './Seasons.jsx';
import CoverStudio from './CoverStudio.jsx';
const seed = [
  ['Гордость и предубеждение', 'Джейн Остин', '#783a35', 21, 14, 3],
  ['Мастер и Маргарита', 'Михаил Булгаков', '#294d46', 22, 14, 3.5],
  ['Идиот', 'Фёдор Достоевский', '#976638', 23, 15, 4],
  ['Джейн Эйр', 'Шарлотта Бронте', '#304659', 20, 13, 2.8],
  ['Маленькие женщины', 'Луиза Мэй Олкотт', '#97643b', 19, 12, 2.6],
  ['Война и мир', 'Лев Толстой', '#59362b', 23, 15, 5],
  ['Белые ночи', 'Фёдор Достоевский', '#335b60', 18, 12, 1.8],
  ['Грозовой перевал', 'Эмили Бронте', '#613543', 21, 14, 3],
  ['Анна Каренина', 'Лев Толстой', '#35452b', 22, 14, 4],
  ['Таинственный сад', 'Фрэнсис Бёрнетт', '#746038', 19, 13, 2.5],
].map(([title, author, color, h, w, d], i) => ({
  id: 'demo' + i,
  title,
  author,
  color,
  h,
  w,
  d,
  shelf: i < 4 ? 0 : i < 8 ? 1 : 2,
  cabinet: 0,
  status: 'В планах',
  description: 'Демонстрационный экземпляр. Добавьте описание своего издания.',
  demo: true,
}));
const blank = () => ({
  title: '',
  author: '',
  description: '',
  h: 21,
  w: 14,
  d: 3,
  color: '#733c32',
  status: 'В планах',
  front: '',
  spine: '',
  back: '',
});
const initial = {
  books: seed,
  cabinets: [{ name: 'Моя библиотека', shelves: 3, hero: 'demo0' }],
  season: 'auto',
};
const db = () =>
  new Promise((resolve, reject) => {
    const q = indexedDB.open('FolioBook', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('library');
    q.onsuccess = () => resolve(q.result);
    q.onerror = () => reject(q.error);
  });
async function store(value) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction('library', value ? 'readwrite' : 'readonly');
    const q = value
      ? t.objectStore('library').put(value, 'state')
      : t.objectStore('library').get('state');
    t.oncomplete = () => {
      d.close();
      resolve(q.result);
    };
    t.onerror = () => {
      d.close();
      reject(t.error);
    };
  });
}
function Model({ book }) {
  const [preview, show] = useState(book);
  useEffect(() => {
    const timer = setTimeout(() => show(book), 180);
    return () => clearTimeout(timer);
  }, [book]);
  return <Book3D book={preview.id === book.id ? preview : book} />;
}
function App() {
  const [data, D] = useState(initial),
    [ready, Ready] = useState(false),
    [page, P] = useState('library'),
    [cab, C] = useState(0),
    [shelf, S] = useState(0),
    [id, I] = useState(null),
    [draft, F] = useState(blank),
    [query, Q] = useState(''),
    [results, R] = useState([]),
    [notice, N] = useState(''),
    [busy, B] = useState(false),
    [sound, U] = useState(false),
    [volume, V] = useState(0.25);
  const season = useSeason(data.season);
  const audio = useRef(null);
  const [loaded, Loaded] = useState(false);
  const [editing, Edit] = useState(false);
  const [scan, Scan] = useState(null);
  const [favoritesOnly, showFavorites] = useState(false);
  const scroll = useRef(0);
  const stored = useRef(null);
  React.useLayoutEffect(() => {
    window.scrollTo(0, page === 'library' ? scroll.current : 0);
    if (page === 'library') {
      const remember = () => {
        scroll.current = window.scrollY;
      };
      window.addEventListener('scroll', remember);
      return () => window.removeEventListener('scroll', remember);
    }
  }, [page, id]);
  useEffect(() => {
    store()
      .then((x) => {
        if (x) {
          stored.current = x;
          D(x);
        }
        Ready(true);
      })
      .catch(() => {
        N('Хранилище недоступно. Изменения не сохранятся.');
      })
      .finally(() => Loaded(true));
  }, []);
  useEffect(() => {
    if (!ready || stored.current === data) return;
    stored.current = data;
    store(data).catch(() => N('Не удалось сохранить библиотеку'));
  }, [data, ready]);
  const books = data.books,
    cabinet = data.cabinets[cab] || data.cabinets[0],
    book = books.find((b) => b.id === id);
  const featured = (cabinet.featured || [cabinet.hero].filter(Boolean)).filter(
    (v) => books.some((b) => b.id === v && b.cabinet === cab),
  );
  const feature = (v, on, ci = cab) =>
    D((x) => ({
      ...x,
      cabinets: x.cabinets.map((c, i) => {
        if (i !== ci) return c;
        const a = c.featured || [c.hero].filter(Boolean);
        return {
          ...c,
          featured: on ? [...new Set([...a, v])] : a.filter((k) => k !== v),
        };
      }),
    }));
  const change = (k, v) => F((x) => ({ ...x, [k]: v }));
  const updateBook = (id, patch) =>
    D((x) => ({
      ...x,
      books: x.books.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  const updateCab = (patch) =>
    D((x) => ({
      ...x,
      cabinets: x.cabinets.map((c, i) => (i === cab ? { ...c, ...patch } : c)),
    }));
  const open = (b) => {
    C(b.cabinet);
    S(b.shelf);
    I(b.id);
    P('detail');
  };
  const add = (s = shelf) => {
    showFavorites(false);
    F({ ...blank(), cabinet: cab, shelf: s });
    Q('');
    R([]);
    N('');
    P('add');
  };
  function jump(index) {
    showFavorites(false);
    S(index);
    requestAnimationFrame(() =>
      document
        .getElementById('cozy-shelf-' + index)
        ?.scrollIntoView({ block: 'start' }),
    );
  }
  const newShelf = () => {
    updateCab({ shelves: cabinet.shelves + 1 });
    jump(cabinet.shelves);
  };
  function save() {
    if (
      !draft.title.trim() ||
      ![draft.h, draft.w, draft.d].every((n) => Number(n) > 0)
    ) {
      N('Введите название и положительные размеры');
      return;
    }
    const b = {
      ...draft,
      id: draft.id || crypto.randomUUID(),
      h: +draft.h,
      w: +draft.w,
      d: +draft.d,
    };
    D((x) => ({
      ...x,
      books: draft.id
        ? x.books.map((v) => (v.id === b.id ? b : v))
        : [...x.books, b],
    }));
    open(b);
    N('');
  }
  async function search() {
    if (!query.trim()) return;
    B(true);
    N('');
    R([]);
    try {
      const res = await fetch(
        'https://www.googleapis.com/books/v1/volumes?q=' +
          encodeURIComponent(query) +
          '&maxResults=12',
      );
      if (!res.ok) throw Error();
      const j = await res.json();
      R(j.items || []);
      if (!j.items?.length) N('Не найдено. Попробуйте ISBN.');
    } catch {
      N('Поиск недоступен. Можно заполнить вручную.');
    } finally {
      B(false);
    }
  }
  async function choose(x) {
    const v = x.volumeInfo;
    const isbn =
      v.industryIdentifiers?.find((a) => a.type === 'ISBN_13')?.identifier ||
      v.industryIdentifiers?.[0]?.identifier;
    F((old) => ({
      ...old,
      title: v.title || old.title,
      author: v.authors?.join(', ') || '',
      description: (v.description || '').replace(/<[^>]*>/g, ''),
      isbn,
      front: old.design
        ? ''
        : old.front ||
          v.imageLinks?.thumbnail?.replace('http:', 'https:') ||
          '',
      source: v.infoLink || '',
      estimated: true,
    }));
    R([]);
    B(true);
    N('Ищу сведения об издании…');
    try {
      let ed = {};
      if (isbn) {
        const res = await fetch(
          'https://openlibrary.org/isbn/' + encodeURIComponent(isbn) + '.json',
          { signal: AbortSignal.timeout(8000) },
        );
        if (res.ok) ed = await res.json();
      }
      const unit = (s) =>
        /inch|\bin\b/i.test(s) ? 2.54 : /mm\b/i.test(s) ? 0.1 : 1;
      const parse = (s) => {
        const n = String(s || '').match(/\d+(?:[.,]\d+)?/);
        return n ? Number(n[0].replace(',', '.')) * unit(s) : 0;
      };
      let h = parse(v.dimensions?.height),
        w = parse(v.dimensions?.width),
        d = parse(v.dimensions?.thickness);
      const raw = ed.physical_dimensions || '';
      const nums = raw
        .match(/\d+(?:[.,]\d+)?/g)
        ?.map((n) => Number(n.replace(',', '.')) * unit(raw));
      if (nums?.length >= 2) {
        h = h || Math.max(nums[0], nums[1]);
        w = w || Math.min(nums[0], nums[1]);
        d = d || nums[2];
      }
      const exact = h > 0 && w > 0 && d > 0;
      const pages = v.pageCount || ed.number_of_pages || 250;
      F((old) =>
        old.isbn === isbn
          ? {
              ...old,
              h: h || 21,
              w: w || 14,
              d:
                d || Math.max(0.6, Math.round((pages * 0.005 + 0.3) * 10) / 10),
              estimated: !exact,
              description:
                old.description ||
                (typeof ed.description === 'string'
                  ? ed.description
                  : ed.description?.value) ||
                '',
            }
          : old,
      );
      N(
        exact
          ? 'Размеры издания найдены'
          : 'Размеры модели рассчитаны приблизительно: каталог не содержит всех измерений',
      );
    } catch {
      N('Каталог недоступен. Используются приблизительные пропорции.');
    } finally {
      B(false);
    }
  }
  function toggleSound() {
    if (sound) {
      audio.current?.ctx.close();
      audio.current = null;
      U(false);
      return;
    }
    try {
      const ctx = new AudioContext(),
        buffer = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate),
        a = buffer.getChannelData(0);
      let last = 0;
      for (let i = 0; i < a.length; i++) {
        last = (last + 0.035 * (Math.random() * 2 - 1)) / 1.035;
        a[i] =
          last * 3 + (Math.random() < 0.0008 ? (Math.random() - 0.5) * 0.7 : 0);
      }
      const src = ctx.createBufferSource(),
        g = ctx.createGain();
      src.buffer = buffer;
      src.loop = true;
      g.gain.value = volume;
      src.connect(g).connect(ctx.destination);
      src.start();
      audio.current = { ctx, g };
      U(true);
    } catch {
      N('Звук недоступен');
    }
  }
  useEffect(() => {
    if (audio.current) audio.current.g.gain.value = volume;
  }, [volume]);
  const positionBook = (id, shelf, x, options) =>
    D((old) => ({
      ...old,
      books: place(old.books, featured, id, shelf, x, options),
    }));
  const shift = (dir) => positionBook(book.id, book.shelf, null, { step: dir });
  const visibleBooks =
    page === 'list'
      ? books.filter((b) =>
          (b.title + ' ' + b.author)
            .toLowerCase()
            .includes(query.trim().toLowerCase()),
        )
      : [];
  const showCover = (b) =>
    isFaceOut(
      b,
      featured,
      books.filter((v) => v.cabinet === b.cabinet && v.shelf === b.shelf)
        .length,
    );
  const nav = [
    ['library', 'Библиотека'],
    ['list', 'Книги'],
    ['add', 'Добавить'],
    ['stats', 'Статистика'],
    ['settings', 'Настройки'],
  ];
  const count = books.filter((b) => b.cabinet === cab).length;
  const noun = new Intl.PluralRules('ru').select(count);
  const selectCab = (e) => {
    C(+e.target.value);
    S(0);
    showFavorites(false);
    scroll.current = 0;
    window.scrollTo(0, 0);
  };
  const findBook = () => {
    Q('');
    P('list');
  };
  if (!loaded) return <div className="app" aria-busy="true" />;
  return (
    <div
      className={'app ' + season + (page === 'library' ? ' cozy-library' : '')}
    >
      <header>
        <button onClick={() => P('library')} aria-label="Библиотека">
          <Icon name="back" />
        </button>
        <div className="brand">
          FolioBook
          <Flourish />
        </div>
        <button onClick={findBook} aria-label="Поиск">
          <Icon name="search" />
        </button>
      </header>
      {page === 'library' && <Weather season={season} />}
      <main>
        {page === 'library' && (
          <>
            <div className="cozy-head">
              <div className="cozy-top">
                <Crest />
                <div className="cozy-title">
                  <select
                    aria-label="Коллекция"
                    value={cab}
                    onChange={selectCab}
                  >
                    {data.cabinets.map((c, i) => (
                      <option key={i} value={i}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <small>
                    {count}{' '}
                    {noun === 'one'
                      ? 'книга'
                      : noun === 'few'
                        ? 'книги'
                        : 'книг'}{' '}
                    в коллекции
                  </small>
                </div>
                <SeasonPicker
                  season={season}
                  mode={data.season}
                  onSelect={(season) => D((x) => ({ ...x, season }))}
                />
                <button aria-label="Поиск" onClick={findBook}>
                  <Icon name="search" />
                </button>
                <button
                  aria-label="Редактирование полок"
                  aria-pressed={editing}
                  onClick={() => Edit((v) => !v)}
                >
                  <Icon name={editing ? 'done' : 'edit'} />
                </button>
              </div>
              <div className="rail">
                <button
                  aria-pressed={!favoritesOnly}
                  onClick={() => {
                    showFavorites(false);
                    S(0);
                    window.scrollTo(0, 0);
                  }}
                >
                  Все полки
                </button>
                <button
                  aria-pressed={favoritesOnly}
                  onClick={() => {
                    showFavorites(true);
                    window.scrollTo(0, 0);
                  }}
                >
                  ☆ Избранное
                </button>
                <select
                  aria-label="Перейти к полке"
                  value=""
                  onChange={(e) =>
                    e.target.value === 'new'
                      ? newShelf()
                      : jump(Number(e.target.value))
                  }
                >
                  <option disabled value="">
                    К полке
                  </option>
                  {Array.from({ length: cabinet.shelves }, (_, i) => (
                    <option key={i} value={i}>
                      Полка {i + 1}
                    </option>
                  ))}
                  <option value="new">＋ Создать полку</option>
                </select>
              </div>
              {editing && (
                <div className="cozy-edit-note">
                  {favoritesOnly
                    ? 'Нажмите ★, чтобы убрать книгу из избранного.'
                    : 'Потяните книгу на свободное место. Удерживайте для поворота.'}
                </div>
              )}
            </div>
            <OpenShelves
              season={season}
              favoritesOnly={favoritesOnly}
              key={cab}
              books={books.filter((b) => b.cabinet === cab)}
              shelves={cabinet.shelves}
              featured={featured}
              editing={editing}
              onOpen={open}
              onView={(b) => {
                open(b);
                P('viewer');
              }}
              onTurn={(b, faceOut) =>
                positionBook(b.id, b.shelf, null, {
                  turn: faceOut,
                  favorites: favoritesOnly,
                })
              }
              onFeature={feature}
              onAdd={add}
              onNewShelf={newShelf}
              onMove={(v, dest, x) =>
                positionBook(v, dest, x, {
                  favorites: favoritesOnly && x != null,
                })
              }
            />
          </>
        )}
        {(page === 'detail' || page === 'viewer') && book && (
          <>
            <div
              className={'modelpanel ' + (page === 'viewer' ? 'expanded' : '')}
            >
              <Model book={book} />
              <small>↔ Вращайте книгу пальцем · 360°</small>
            </div>
            {page === 'viewer' ? (
              <button className="gold wide" onClick={() => P('detail')}>
                Готово
              </button>
            ) : (
              <article className="paper">
                <Flourish />
                <small>ВАШ ЭКЗЕМПЛЯР</small>
                <h1>{book.title}</h1>
                <p>{book.author}</p>
                <div className="pair">
                  {['В планах', 'Читаю', 'Прочитано'].map((s) => (
                    <button
                      key={s}
                      className={book.status === s ? 'chosen' : ''}
                      onClick={() => updateBook(id, { status: s })}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <p>{book.description || 'Описание отсутствует.'}</p>
                <p>
                  {book.h} × {book.w} × {book.d} см
                </p>
                <button className="primary" onClick={() => P('viewer')}>
                  ◇ 3D просмотр
                </button>
                <button
                  onClick={() => {
                    const cc = data.cabinets[book.cabinet];
                    feature(
                      id,
                      !(cc.featured || [cc.hero]).includes(id),
                      book.cabinet,
                    );
                  }}
                >
                  {(
                    data.cabinets[book.cabinet].featured || [
                      data.cabinets[book.cabinet].hero,
                    ]
                  ).includes(id)
                    ? '★ Убрать из избранного'
                    : '☆ Добавить в избранное'}
                </button>
                <button
                  onClick={() =>
                    positionBook(id, book.shelf, null, {
                      turn: !showCover(book),
                    })
                  }
                >
                  {showCover(book)
                    ? 'Повернуть корешком'
                    : 'Повернуть обложкой'}
                </button>
                <label>
                  Шкаф
                  <select
                    value={book.cabinet}
                    onChange={(e) => {
                      selectCab(e);
                      updateBook(id, {
                        cabinet: +e.target.value,
                        shelf: 0,
                        shelfX: undefined,
                        favoriteX: undefined,
                      });
                    }}
                  >
                    {data.cabinets.map((c, i) => (
                      <option key={i} value={i}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Полка
                  <select
                    value={book.shelf}
                    onChange={(e) => {
                      S(+e.target.value);
                      positionBook(id, +e.target.value);
                    }}
                  >
                    {Array.from(
                      { length: data.cabinets[book.cabinet].shelves },
                      (_, i) => (
                        <option key={i} value={i}>
                          Полка {i + 1}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <div className="pair">
                  <button onClick={() => shift(-1)}>← Сдвинуть</button>
                  <button onClick={() => shift(1)}>Сдвинуть →</button>
                </div>
                <button
                  onClick={() => {
                    F({ ...book });
                    Q('');
                    R([]);
                    P('add');
                  }}
                >
                  Редактировать
                </button>
                <button
                  onClick={() => {
                    if (confirm('Удалить книгу?')) {
                      D((x) => ({
                        ...x,
                        books: x.books.filter((b) => b.id !== id),
                      }));
                      P('library');
                    }
                  }}
                >
                  Удалить
                </button>
              </article>
            )}
          </>
        )}
        {page === 'add' && (
          <article className="paper">
            <Flourish />
            <small>ПОПОЛНЕНИЕ КОЛЛЕКЦИИ</small>
            <h1>{draft.id ? 'Редактирование' : 'Новая книга'}</h1>
            <div className="pair">
              <input
                placeholder="Название, автор, ISBN"
                value={query}
                onChange={(e) => Q(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && search()}
              />
              <button className="primary" onClick={search}>
                {busy ? '…' : 'Найти'}
              </button>
            </div>
            {results.map((x) => (
              <button className="result" key={x.id} onClick={() => choose(x)}>
                <span>
                  {x.volumeInfo.title}
                  <small>
                    {x.volumeInfo.authors?.join(', ')} ·{' '}
                    {x.volumeInfo.publishedDate}
                  </small>
                </span>
              </button>
            ))}
            <h2>Сканирование книги</h2>
            <p className="scanintro">
              Снимите обложку и подгоните рамку по краям. Для поиска по ISBN
              оставьте штрихкод целиком в рамке снимка задней стороны.
            </p>
            <div className="captures">
              {[
                ['front', 'Обложка'],
                ['spine', 'Корешок'],
                ['back', 'Задняя'],
              ].map(([side, label]) => (
                <div key={side}>
                  <button className="capture" onClick={() => Scan(side)}>
                    {draft[side] ? (
                      <img src={draft[side]} alt="" />
                    ) : (
                      <Icon name="camera" />
                    )}
                    {label}
                  </button>
                  <button className="gallery" onClick={() => Scan(side)}>
                    Сканировать
                  </button>
                </div>
              ))}
            </div>
            <CoverStudio draft={draft} setDraft={F} query={query} />
            <Model book={draft} />
            {[
              ['title', 'Название'],
              ['author', 'Автор'],
            ].map(([k, l]) => (
              <label key={k}>
                {l}
                <input
                  value={draft[k]}
                  onChange={(e) => change(k, e.target.value)}
                />
              </label>
            ))}
            <label>
              Описание
              <textarea
                rows="5"
                value={draft.description}
                onChange={(e) => change('description', e.target.value)}
              />
            </label>
            <div className="edition-size">
              <small>
                {draft.estimated !== false
                  ? 'Приблизительные пропорции модели'
                  : 'Размеры издания из каталога'}
              </small>
              <strong>
                {draft.h} × {draft.w} × {draft.d} см
              </strong>
            </div>
            {draft.source && (
              <a href={draft.source} target="_blank" rel="noreferrer">
                Источник издания ↗
              </a>
            )}
            <button className="primary" disabled={busy} onClick={save}>
              Сохранить книгу
            </button>
          </article>
        )}
        {page === 'list' && (
          <article className="paper">
            <Flourish />
            <h1>Все книги</h1>
            <input
              autoFocus
              type="search"
              aria-label="Поиск в библиотеке"
              placeholder="Поиск в библиотеке"
              value={query}
              onChange={(e) => Q(e.target.value)}
            />
            {!visibleBooks.length && <p>Книги не найдены.</p>}
            {visibleBooks.map((b) => (
              <button className="result" key={b.id} onClick={() => open(b)}>
                <div className="mini" style={{ background: b.color }}>
                  <Binding book={b} />
                </div>
                <span>
                  {b.title}
                  <small>{b.author}</small>
                </span>
              </button>
            ))}
          </article>
        )}
        {page === 'stats' && (
          <article className="paper">
            <Flourish />
            <h1>Моя статистика</h1>
            {['В планах', 'Читаю', 'Прочитано'].map((s) => (
              <div className="stat" key={s}>
                {s}
                <strong>{books.filter((b) => b.status === s).length}</strong>
              </div>
            ))}
          </article>
        )}
        {page === 'settings' && (
          <article className="paper">
            <Flourish />
            <small>АТМОСФЕРА</small>
            <h1>Настройки</h1>
            <h2>Времена года</h2>
            <p>
              {data.season === 'auto'
                ? 'Сейчас по календарю — ' +
                  names[season].toLowerCase() +
                  '. Сезон меняется сам.'
                : 'Выбран режим «' + names[season] + '».'}
            </p>
            <div className="seasonchoices">
              {Object.entries(names).map(([v, l]) => (
                <button
                  key={v}
                  className={data.season === v ? 'chosen' : ''}
                  onClick={() => D((x) => ({ ...x, season: v }))}
                >
                  {l}
                </button>
              ))}
            </div>
            <h2>Шкафы</h2>
            <select value={cab} onChange={selectCab}>
              {data.cabinets.map((c, i) => (
                <option key={i} value={i}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => {
                const name = prompt('Название шкафа');
                if (name?.trim()) {
                  D((x) => ({
                    ...x,
                    cabinets: [
                      ...x.cabinets,
                      { name: name.trim(), shelves: 3, hero: '' },
                    ],
                  }));
                  C(data.cabinets.length);
                  S(0);
                  showFavorites(false);
                  scroll.current = 0;
                }
              }}
            >
              ＋ Новый шкаф
            </button>
            <h2>Избранная коллекция</h2>
            {books
              .filter((b) => b.cabinet === cab)
              .map((b) => (
                <button
                  key={b.id}
                  className={featured.includes(b.id) ? 'chosen' : ''}
                  onClick={() => feature(b.id, !featured.includes(b.id))}
                >
                  {featured.includes(b.id) ? '★' : '☆'} {b.title}
                </button>
              ))}
            <h2>Звук камина</h2>
            <button onClick={toggleSound}>
              {sound ? 'Выключить' : 'Включить'}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step=".05"
              value={volume}
              onChange={(e) => V(+e.target.value)}
            />
            <button
              onClick={() =>
                D((x) => ({ ...x, books: x.books.filter((b) => !b.demo) }))
              }
            >
              Убрать демонстрационные книги
            </button>
          </article>
        )}
        {notice && (
          <button className="notice" onClick={() => N('')}>
            {notice} ×
          </button>
        )}
      </main>
      {scan && (
        <Scanner
          key={scan}
          side={scan}
          ratio={Math.max(
            0.06,
            Math.min(
              2,
              (scan === 'spine' ? +draft.d || 3 : +draft.w || 14) /
                (+draft.h || 21),
            ),
          )}
          onClose={() => Scan(null)}
          onSave={(v) => {
            if (scan === 'front')
              F((old) => ({
                ...old,
                front: v,
                original: v,
                design: null,
                faceOut: true,
              }));
            else change(scan, v);
            Scan(null);
          }}
        />
      )}
      <nav>
        {nav.map(([v, l]) => (
          <button
            key={v}
            className={page === v ? 'active' : ''}
            onClick={() => {
              N('');
              if (v === 'add') {
                if (page !== 'add') add();
              } else {
                if (v === 'list') Q('');
                if (v === 'library') {
                  showFavorites(false);
                  scroll.current = 0;
                  window.scrollTo(0, 0);
                }
                P(v);
              }
            }}
          >
            <span>
              <Icon name={v} />
            </span>
            <small>{l}</small>
          </button>
        ))}
      </nav>
    </div>
  );
}
createRoot(document.getElementById('root')).render(<App />);
if (
  'serviceWorker' in navigator &&
  import.meta.env.PROD &&
  !window.Capacitor?.isNativePlatform?.()
)
  navigator.serviceWorker.register('./sw.js').catch(console.warn);
