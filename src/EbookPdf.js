// Loaded on demand. The PDF document and worker are disposed on close.
import {getDocument, GlobalWorkerOptions} from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = worker;
export async function pdf(file, inspect) {
  const task = getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
    useWasm: false,
    maxImageSize: 20000000,
    enableXfa: false,
    verbosity: 0,
  });
  const close = () => task.destroy().catch(() => {});
  try {
    const doc = await task.promise;
    async function page(index, width = 1400) {
      const sheet = await doc.getPage(index + 1);
      const original = sheet.getViewport({scale: 1});
      const scale = Math.min(width / original.width, width * 1.6 / original.height);
      const viewport = sheet.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      try {
        await sheet.render({canvas, viewport, annotationMode: 0}).promise;
        return {image: canvas.toDataURL('image/jpeg', 0.92)};
      } finally {
        canvas.width = 0;
        sheet.cleanup();
      }
    }
    if (!inspect) return {count: doc.numPages, page, close};
    const {info} = await doc.getMetadata().catch(() => ({info: {}}));
    const cover = await page(0, 850).catch(() => null);
    const useful = value => typeof value === 'string' &&
      !/^(untitled|unspecified|anonymous|unknown|без названия|не указан)$/i.test(value.trim()) ? value : '';
    const subject = useful(info.Subject);
    let excerpt = '';
    if (!subject) {
      for (let i = 1; i <= Math.min(4, doc.numPages) && excerpt.length < 500; i++) {
        const sheet = await doc.getPage(i);
        const text = await sheet.getTextContent().catch(() => null);
        excerpt += ' ' + (text?.items.map(x => x.str).join(' ') || '');
        sheet.cleanup();
      }
    }
    return {
      title: useful(info.Title),
      author: useful(info.Author),
      description: subject,
      excerpt,
      cover: cover?.image,
    };
  } catch (error) {
    if (!inspect) await close();
    throw error;
  } finally {
    if (inspect) await close();
  }
}
