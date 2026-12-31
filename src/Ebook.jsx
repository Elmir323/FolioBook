import React, {useEffect, useRef, useState} from 'react';
import './Ebook.css';

function failure(error) {
  if (error?.name === 'PasswordException') return 'Эта книга защищена паролем. Выберите открытую копию.';
  if (error?.name === 'NotReadableError') return 'Файл недоступен. Сохраните его на телефон и выберите снова.';
  if (error instanceof TypeError && /^(Файл|Выберите)/.test(error.message)) return error.message;
  return 'Не удалось прочитать книгу. Проверьте, что файл не повреждён и не защищён.';
}

export function EbookImport({draft,onImport,onBusy,disabled}) {
  const input = useRef(null);
  const active = useRef(true);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; onBusy?.(false); };
  },[onBusy]);
  async function pick(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    onBusy?.(true);
    setMessage('');
    try {
      const {inspectEbook} = await import('./EbookFile.js');
      const fields = await inspectEbook(file);
      if (active.current) onImport(fields,file);
    } catch(error) {
      setMessage(failure(error));
    } finally {
      setBusy(false);
      if (active.current) onBusy?.(false);
    }
  }
  return (
    <section className="ebook-import">
      <input hidden type="file" ref={input} aria-label="Файл электронной книги"
        accept=".epub,.fb2,.txt,.pdf,application/epub+zip,application/pdf,text/plain,application/x-fictionbook+xml"
        onChange={pick} />
      <button type="button" disabled={busy || disabled} onClick={()=>input.current.click()}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 19V5a2 2 0 012-2h11v14H7a2 2 0 000 4h11M17 17v4M12 6v8m-3-3 3 3 3-3"/>
        </svg>
        <span>{busy ? 'Читаю файл…' : draft.ebook ? 'Заменить файл' : 'Загрузить электронную книгу'}
          <small>{draft.ebook?.name || 'EPUB · FB2 · PDF · TXT'}</small>
        </span>
      </button>
      <div role="status">
        {message || (!busy && draft.ebook && (
          <>
            {draft.front ? 'Обложка добавлена. ' : 'Используется оформление Шабаша. '}
            {draft.ebook.excerpt && 'В описании — отрывок из начала книги. '}
          </>
        ))}
      </div>
    </section>
  );
}

export function EbookReader({book,loadFile}) {
  const [opened,open] = useState(false);
  return <>
    <button className="primary" onClick={()=>open(true)}>Читать · {book.ebook.format}</button>
    {opened && <Reader book={book} loadFile={loadFile} dismiss={()=>open(false)} />}
  </>;
}

function Reader({book,loadFile,dismiss}) {
  const dialog = useRef(null);
  const content = useRef(null);
  const source = useRef(loadFile);
  const marker = 'reading-' + book.id;
  const [page,turn] = useState(() => Math.max(0,parseInt(localStorage.getItem(marker)) || 0));
  const [reader,setReader] = useState(null);
  const [data,show] = useState(null);
  const [error,warn] = useState('');
  const [zoom,setZoom] = useState(1);
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    let active = true, doc;
    (async () => {
      const file = await source.current();
      const {openEbook} = await import('./EbookFile.js');
      doc = await openEbook(file,book.ebook.format);
      if (!active) return doc.close?.();
      turn(i => Math.min(i, doc.count - 1));
      setReader(doc);
    })().catch(e => warn(failure(e)));
    return () => {
      active = false;
      doc?.close?.();
      el.close();
    };
  }, [book.ebook.format]);
  useEffect(() => {
    if (!reader) return;
    let active = true;
    show(null);
    warn('');
    reader.page(page).then(result => {
      if (!active) return;
      show(result);
      content.current.scrollTo(0,0);
      try { localStorage.setItem(marker,String(page)); } catch { /* Optional bookmark. */ }
    }).catch(() => {
      if (active) warn('Эту страницу не удалось отобразить.');
    });
    return () => { active = false; };
  },[reader,page,marker]);
  const loading = !data && !error;
  return (
    <dialog className="ebook-reader" ref={dialog} onCancel={dismiss} aria-label={book.title}>
      <div className="ebook-line">
        <strong>{book.title}</strong>
        <button onClick={()=>setZoom(z=>z >= 1.75 ? 1 : z + .25)} aria-label="Изменить масштаб">
          {Math.round(100 * zoom)}%
        </button>
        <button className="dismiss" onClick={dismiss} aria-label="Закрыть книгу">×</button>
      </div>
      <div className="ebook-content" ref={content}>
        {data?.image
          ? <img src={data.image} alt="Страница книги" style={{width:zoom*100+'%'}}/>
          : <div style={{fontSize:zoom*19+'px'}}>{error || (loading ? 'Открываю книгу…' : data?.text || 'На этой странице нет текста.')}</div>}
      </div>
      {reader && <div className="ebook-line">
        <button aria-label="Назад" disabled={loading || !page} onClick={()=>turn(page-1)}>←</button>
        <span>{page+1} / {reader.count}</span>
        <button aria-label="Вперёд" disabled={loading || page+1 >= reader.count} onClick={()=>turn(page+1)}>→</button>
      </div>}
    </dialog>
  );
}
