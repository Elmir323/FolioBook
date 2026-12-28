import React, { useState, useEffect, useRef } from 'react';
import { analyze, barcode, lookup } from './coverTools.js';
import Binding from './Binding.jsx';
const themes = [
  ['classic', 'Тиснение', '#31524a'],
  ['ivory', 'Акварель', '#784036'],
  ['night', 'Созвездия', '#182940'],
];
export default function CoverStudio({ draft, setDraft, query }) {
  const source = draft.original || draft.front;
  const [sample, setSample] = useState(null);
  const [status, setStatus] = useState('');
  const [code, setCode] = useState('');
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState('');
  const request = useRef(null);
  const designPreview = draft.title;
  const term =
    input.trim() ||
    code ||
    draft.isbn ||
    [draft.title, draft.author].filter(Boolean).join(' ') ||
    query;
  useEffect(() => {
    let active = true;
    setSample(null);
    if (source?.startsWith('data:'))
      analyze(source)
        .then((x) => {
          if (active) setSample(x);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [source]);
  useEffect(() => {
    let active = true;
    setCode('');
    if (draft.back?.startsWith('data:'))
      barcode(draft.back)
        .then((v) => {
          if (active) setCode(v);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [draft.back]);
  useEffect(() => {
    setLoading(false);
    setStatus('');
    setList([]);
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [source, term]);
  async function search() {
    if (!term?.trim()) {
      setStatus('Снимите штрихкод на задней обложке или введите название.');
      return;
    }
    request.current?.abort();
    const controller = (request.current = new AbortController());
    const timer = setTimeout(() => controller.abort(), 14000);
    setList([]);
    setStatus('');
    setLoading(true);
    try {
      const count = await lookup(
        term,
        sample?.grid,
        controller.signal,
        (results) => {
          setList(results);
          setStatus(
            sample
              ? 'Сначала показаны наиболее похожие по цвету и композиции. Сверьте издание.'
              : 'Выберите подходящее издание.',
          );
        },
      );
      if (request.current !== controller || controller.signal.aborted) return;
      if (!count)
        setStatus(
          'Нет доступных обложек. Уточните запрос или выберите оформление ниже.',
        );
    } catch {
      setStatus('Поиск недоступен. Можно создать обложку без интернета.');
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        setLoading(false);
        if (controller.signal.aborted)
          setStatus(
            'Поиск завершён по времени. Если нужной обложки нет, попробуйте ещё раз.',
          );
      }
    }
  }
  function useCover(patch) {
    request.current?.abort();
    request.current = null;
    setLoading(false);
    setDraft((old) => ({ ...old, original: source, faceOut: true, ...patch }));
    setList([]);
    setStatus('Обложка применена. Проверьте модель ниже.');
  }
  return (
    <section className="studio">
      <h2>Мастер обложки</h2>
      {sample?.issue && source === draft.front && (
        <p className="warning">{sample.issue}. Попробуйте другой вариант.</p>
      )}
      {draft.back && (
        <p>
          {code
            ? 'Штрихкод распознан · ISBN ' + code
            : 'Штрихкод не распознан. Можно указать ISBN вручную.'}
        </p>
      )}
      <p>
        Для точного поиска снимите заднюю сторону с ISBN. В каталоги
        отправляется только текст запроса.
      </p>
      <input
        type="search"
        aria-label="Запрос обложки"
        placeholder={term || 'Название и автор или ISBN'}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && search()}
      />
      <button className="primary" disabled={loading} onClick={search}>
        {loading ? 'Ищу в каталогах…' : 'Найти обложку'}
      </button>
      <div role="status">{status}</div>
      {list.length > 0 && (
        <div className="offers">
          {list.map((x) => (
            <button
              key={x.url}
              onClick={() =>
                useCover({
                  front: x.data,
                  design: null,
                  isbn: x.isbn || draft.isbn,
                  title:
                    draft.title ||
                    (!x.title.startsWith('ISBN ') ? x.title : ''),
                  author: draft.author || x.author || '',
                })
              }
            >
              <img src={x.data} alt="" />
              {x.title}
              <small>{x.isbn}</small>
            </button>
          ))}
        </div>
      )}
      <strong>Создать на устройстве</strong>
      <div className="designs">
        {themes.map(([design, name, base]) => {
          const patch = {
            design,
            color: design === 'classic' ? sample?.color || base : base,
            front: '',
          };
          return (
            <button
              key={design}
              aria-pressed={draft.design === design}
              onClick={() => useCover(patch)}
            >
              <Binding book={{ ...draft, title: designPreview, ...patch }} />
              {name}
            </button>
          );
        })}
      </div>
      {draft.original && draft.original !== draft.front && (
        <button
          onClick={() => useCover({ front: draft.original, design: null })}
        >
          Вернуть исходное фото
        </button>
      )}
      <label>
        Материал переплёта
        <select
          value={draft.material || 'leather'}
          onChange={(e) => setDraft({ ...draft, material: e.target.value })}
        >
          <option value="leather">Кожа</option>
          <option value="linen">Лён</option>
          <option value="satin">Глянцевая бумага</option>
        </select>
      </label>
    </section>
  );
}
