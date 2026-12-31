import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { softenHighlights } from './coverExposure.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// The four handles move the edges of an axis-aligned crop. Let the browser
// resample that rectangle in one pass instead of interpolating every pixel.
function crop(image, box, ratio) {
  const canvas = document.createElement('canvas');
  const w = canvas.width = Math.max(60, Math.round(1200 * ratio));
  const h = canvas.height = 1200;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { naturalWidth: iw, naturalHeight: ih } = image;
  ctx.fillStyle = '#f5ecd8';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(image, box.left * iw, box.top * ih,
    (box.right - box.left) * iw, (box.bottom - box.top) * ih, 0, 0, w, h);
  const frame = ctx.getImageData(0, 0, w, h);
  const original = canvas.toDataURL('image/jpeg', 0.94);
  if (!softenHighlights(frame.data)) return { original };
  ctx.putImageData(frame, 0, 0);
  return { original, corrected: canvas.toDataURL('image/jpeg', 0.94) };
}

export default function Scanner({ side, ratio, onSave, onClose }) {
  const video = useRef(null), stream = useRef(null), file = useRef(null);
  const board = useRef(null), image = useRef(null), drag = useRef(null);
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [box, setBox] = useState(null);
  const [aspect, setAspect] = useState(1);
  const [preview, setPreview] = useState(null);
  const [automatic, setAutomatic] = useState(true);
  const chosen = automatic && preview?.corrected || preview?.original;

  function stop() {
    stream.current?.getTracks().forEach(t => t.stop());
    stream.current = null;
  }
  useEffect(() => {
    if (url) return () => {
      if (url.startsWith('blob:')) URL.revokeObjectURL(url);
    };
    let alive = true;
    async function start() {
      if (window.Capacitor?.isNativePlatform?.()) {
        const p = await Camera.requestPermissions({ permissions: ['camera'] });
        if (p.camera !== 'granted') throw Error('permission');
      }
      return navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
    }
    start().then(s => {
      if (!alive) {
        s.getTracks().forEach(t => t.stop());
        return;
      }
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        video.current.play().catch(() => {});
      }
    }).catch(() => {
      if (alive) setError('Камера недоступна. Выберите снимок из галереи.');
    });
    return () => { alive = false; stop(); };
  }, [url]);

  function load(src) {
    const im = new Image();
    im.onload = () => {
      setError('');
      image.current = im;
      const aspect = im.naturalWidth / im.naturalHeight;
      setAspect(aspect);
      const r = ratio / aspect;
      const w = Math.min(0.82, 0.82 * r), h = Math.min(0.82, 0.82 / r);
      setBox({ left: (1-w)/2, top: (1-h)/2, right: (1+w)/2, bottom: (1+h)/2 });
      setUrl(src);
      setPreview(null);
    };
    im.onerror = () => {
      if (src.startsWith('blob:')) URL.revokeObjectURL(src);
      setError('Не удалось открыть фотографию');
    };
    im.src = src;
  }

  async function shot() {
    const v = video.current;
    if (!v?.videoWidth) {
      try {
        const p = await Camera.getPhoto({
          source: CameraSource.Camera, resultType: CameraResultType.DataUrl,
          quality: 95, allowEditing: false,
        });
        load(p.dataUrl);
      } catch {
        setError('Разрешите камеру в настройках Android или выберите фото');
      }
      return;
    }
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    load(c.toDataURL('image/jpeg', 0.95));
  }

  function point(e) {
    const r = board.current.getBoundingClientRect();
    return {
      x: clamp((e.clientX - r.left) / r.width, 0, 1),
      y: clamp((e.clientY - r.top) / r.height, 0, 1),
      width: r.width, height: r.height,
    };
  }

  function startDrag(e) {
    const { x, y, width, height } = point(e);
    const distances = [
      [Math.abs(x - box.left) * width, 'left'],
      [Math.abs(x - box.right) * width, 'right'],
      [Math.abs(y - box.top) * height, 'top'],
      [Math.abs(y - box.bottom) * height, 'bottom'],
    ].sort((a,b) => a[0] - b[0]);
    // Reserve a central grip even for very narrow spines.
    const middle = Math.abs(x - (box.left + box.right) / 2) < (box.right - box.left) * 0.22 &&
      Math.abs(y - (box.top + box.bottom) / 2) < (box.bottom - box.top) * 0.22;
    const edge = !middle && distances[0][0] < 28 ? distances[0][1] : 'center';
    drag.current = { edge, x, y, box };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function move(e) {
    const d = drag.current;
    if (!d) return;
    const { x, y } = point(e);
    let { left, top, right, bottom } = d.box;
    if (d.edge === 'left') left = Math.max(0, Math.min(x, right - 0.02));
    if (d.edge === 'right') right = Math.min(1, Math.max(x, left + 0.02));
    if (d.edge === 'top') top = Math.max(0, Math.min(y, bottom - 0.02));
    if (d.edge === 'bottom') bottom = Math.min(1, Math.max(y, top + 0.02));
    if (d.edge === 'center') {
      const dx = clamp(x - d.x, -left, 1 - right), dy = clamp(y - d.y, -top, 1 - bottom);
      left += dx;
      right += dx;
      top += dy;
      bottom += dy;
    }
    setBox({ left, top, right, bottom });
  }

  function finish() {
    try {
      setError('');
      setAutomatic(true);
      setPreview(crop(image.current, box, ratio));
    } catch {
      setError('Не удалось обработать снимок. Попробуйте другое фото.');
    }
  }
  const outline = box && `M${box.left * 100} ${box.top * 100}H${box.right * 100}V${box.bottom * 100}H${box.left * 100}Z`;

  return (
    <div className="scanner">
      <div className="scanhead">
        <button onClick={onClose} aria-label="Закрыть камеру">×</button>
        <div>
          <small>СКАНИРОВАНИЕ КНИГИ</small>
          <strong>{side === 'front' ? 'Обложка' : 'Корешок'}</strong>
        </div>
        <span>{side === 'front' ? 1 : 2}/2</span>
      </div>
      <div className="scanbody" style={{ gridTemplate: 'minmax(0, 1fr) / minmax(0, 1fr)' }}>
        {preview ? (
          <img className="scanpreview" src={chosen} alt="Снимок после обрезки" />
        ) : url ? (
          <div className="scanboard" ref={board}
            style={{ aspectRatio: aspect, width: 'min(94vw, ' + (52 * aspect) + 'dvh)' }}
            onPointerDown={startDrag} onPointerMove={move}
            onLostPointerCapture={() => drag.current = null}
          >
            <img src={url} alt="" draggable="false" />
            <svg viewBox="0 0 100 100" preserveAspectRatio="none">
              <path d={'M0 0H100V100H0Z ' + outline} fill="rgba(0,0,0,.56)" fillRule="evenodd" />
              <path d={outline} fill="none" stroke="#f4d395" strokeWidth=".45" />
            </svg>
            <div className="crop-label">Сохранится область внутри рамки</div>
          </div>
        ) : (
          <>
            <video ref={video} autoPlay playsInline muted style={{visibility: error ? 'hidden' : 'visible'}} />
            <div className="scanframe" style={{
              aspectRatio: ratio, width: side === 'spine' ? 'min(25vw, 10dvh)' : 'min(76vw, 43dvh)',
            }} />
          </>
        )}
      </div>
      <div className="scanfoot">
        <p>
          {error || (preview?.corrected ? (
            <label>
              <input type="checkbox" style={{ accentColor: '#e7bd7d', marginRight: 8 }} checked={automatic} onChange={e => setAutomatic(e.target.checked)} />
              Смягчить яркий свет
            </label>
          ) : preview ? 'Проверьте снимок перед сохранением.'
            : url ? 'Передвигайте рамку или тяните за её края.'
            : 'Совместите книгу с рамкой и сделайте снимок.')}
        </p>
        <input ref={file} type="file" accept="image/*" hidden onChange={e => {
          const photo = e.target.files?.[0];
          if (photo) load(URL.createObjectURL(photo));
          e.target.value = '';
        }} />
        {preview ? (
          <div className="pair">
            <button onClick={() => setPreview(null)}>Назад</button>
            <button className="gold" onClick={() => onSave(chosen)}>Готово</button>
          </div>
        ) : url ? (
          <div className="pair">
            <button onClick={() => file.current.click()}>Другой снимок</button>
            <button className="gold" onClick={finish}>Выпрямить</button>
          </div>
        ) : (
          <div className="scanactions">
            <button onClick={() => file.current.click()}>Галерея</button>
            <button className="shutter" aria-label="Снять" onClick={shot} />
          </div>
        )}
      </div>
    </div>
  );
}
