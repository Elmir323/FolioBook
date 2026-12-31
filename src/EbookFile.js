import {prepareEbookCover} from './coverExposure.js';
import {analyze} from './coverTools.js';
import {archive} from './EbookZip.js';

const MB = 1024 * 1024;
const clean = (s = '') => String(s || '').replace(/\s+/g, ' ').trim();
const all = (node, tag) => Array.from(node?.getElementsByTagNameNS('*',tag) || []);
const first = (node, tag) => node?.getElementsByTagNameNS('*',tag)[0];
const get = (node, tag) => clean(first(node,tag)?.textContent);
const attr = (node, key) => node?.getAttribute(key) || '';
const href = node => attr(node,'href') || node?.getAttributeNS('http://www.w3.org/1999/xlink', 'href');
const bad = () => { throw Error('book'); };

function decode(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', {fatal:true}).decode(bytes);
  } catch {
    const header = new TextDecoder().decode(bytes.subarray(0,200));
    const encoding = header.match(/<\?xml.*?encoding=["']([^"']+)/i)?.[1];
    return new TextDecoder(encoding || 'windows-1251').decode(bytes);
  }
}

// The detached XML is never rendered as markup. Only text, local archive
// references and raster image bytes cross the boundary into the interface.
function xml(bytes) {
  const s = decode(bytes);
  if (/<!ENTITY|<\?xml-stylesheet/i.test(s)) bad();
  const doc = new DOMParser().parseFromString(
    s.replace(/&nbsp;/g,' ').replace(/&mdash;/g,'—').replace(/&ndash;/g,'–'),
    'application/xml',
  );
  if (first(doc,'parsererror')) bad();
  return doc;
}
function plain(node, limit = Infinity) {
  if (!node) return '';
  const walker = node.ownerDocument.createTreeWalker(node, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_CDATA_SECTION);
  let current, last, length = 0;
  const parts = [];
  while ((current = walker.nextNode())) {
    const text = current.nodeValue.replace(/\s+/g,' ');
    if (!text.trim()) continue;
    const block = current.parentElement.closest('p, h1, h2, h3, h4, h5, h6, title, div, li, v, subtitle');
    if (block !== last && parts.length) parts.push('\n\n');
    last = block;
    parts.push(text);
    length += text.length;
    if (length >= limit) break;
  }
  return parts.join('').trim();
}
function sections(text) {
  const pages = [];
  while (text.length > 12000) {
    let i = text.lastIndexOf('\n',12000);
    if (i < 7000) i = text.lastIndexOf(' ',12000);
    if (i < 7000) i = 12000;
    pages.push(text.slice(0,i));
    text = text.slice(i);
  }
  pages.push(text);
  return {count:pages.length, page: async i => ({text:pages[i]})};
}
function fb2(bytes, inspect) {
  const doc = xml(bytes);
  const info = first(doc,'title-info');
  const bodies = all(doc,'body');
  if (!info || !bodies.length) bad();
  if (!inspect) return sections(bodies.map(node => plain(node)).join('\n\n'));
  const id = href(first(first(info,'coverpage'),'image'))?.replace(/^#/,'');
  const binary = id && all(doc,'binary').find(el => attr(el,'id') === id);
  let cover;
  if (binary) {
    try {
      const decoded = atob(binary.textContent);
      const data = new Uint8Array(decoded.length);
      for (let i = 0; i < decoded.length; i++) data[i] = decoded.charCodeAt(i);
      cover = new Blob([data]);
    } catch { /* A damaged cover should not prevent importing the text. */ }
  }
  return {
    title: get(info,'book-title'),
    author: all(info,'author').map(a =>
      ['first-name','middle-name','last-name'].map(tag => get(a,tag)).filter(Boolean).join(' ') ||
      get(a,'nickname')).filter(Boolean).join(', '),
    description: plain(first(info,'annotation'),600),
    excerpt: plain(bodies[0],600),
    cover,
  };
}

function relative(path, ref) {
  try {
    if (!ref || /^(?:[a-z]+:|\/\/)/i.test(ref)) return '';
    const url = new URL(ref,'https://archive.invalid/' + path);
    return decodeURIComponent(url.pathname.slice(1));
  } catch { return ''; }
}
async function epub(file, inspect) {
  const read = await archive(file);
  const container = xml(await read('META-INF/container.xml', 256 * 1024));
  const opf = attr(first(container,'rootfile'),'full-path');
  const pkg = xml(await read(opf, 2 * MB));
  const meta = first(pkg,'metadata');
  const items = all(first(pkg,'manifest'),'item');
  const byId = new Map(items.map(x => [attr(x,'id'), x]));
  const path = item => relative(opf,href(item));
  const coverId = attr(all(meta,'meta').find(x => attr(x,'name') === 'cover'),'content');
  const art = items.find(x => attr(x,'properties').split(/\s+/).includes('cover-image'))
    || byId.get(coverId)
    || items.find(x => attr(x,'media-type').startsWith('image/') && /cover/i.test(href(x)));
  const guide = all(pkg,'reference').find(x=>attr(x,'type') === 'cover');
  const spine = all(first(pkg,'spine'),'itemref').map(x => byId.get(attr(x,'idref'))).filter(Boolean);
  if (!spine.length) bad();

  async function chapter(p) {
    const doc = xml(await read(p, 6 * MB));
    for (const tag of ['script','style','nav','noscript','iframe'])
      for (const element of all(doc,tag)) element.remove();
    const body = first(doc,'body') || doc.documentElement;
    const src = attr(first(body,'img'),'src') || href(first(body,'image'));
    return {text:plain(body,inspect ? 650 : Infinity), src: relative(p,src)};
  }
  async function page(i) {
    const {text,src} = await chapter(path(spine[i]));
    const image = !text && src ? await prepareEbookCover(new Blob([await read(src,12*MB)])) : '';
    return {text,image};
  }
  if (!inspect) return {count:spine.length, page};

  const description = clean(plain(first(meta,'description'),1500).replace(/<[^>]{1,500}>/g,' '));
  let excerpt = '', cover;
  const paths = new Set([path(art), path(guide), ...spine.slice(0,5).map(path)]);
  for (const p of paths) {
    if (!p) continue;
    if (cover && (description || excerpt.length > 450)) break;
    try {
      let src = p;
      if (p !== path(art) || !/^image\/(?!svg)/.test(attr(art,'media-type'))) {
        const ch = await chapter(p);
        src = ch.src;
        if (ch.text.length > 35) excerpt += ' ' + ch.text.slice(0,650);
      }
      if (!cover && src) cover = new Blob([await read(src,12*MB)]);
    } catch { /* A missing illustration can be substituted in the editor. */ }
  }
  return {
    title:get(meta,'title'),
    author:all(meta,'creator').map(x => clean(x.textContent)).join(', '),
    description, excerpt, cover,
  };
}

export async function openEbook(file, format, inspect = false) {
  if (format === 'PDF') return (await import('./EbookPdf.js')).pdf(file,inspect);
  if (format === 'EPUB') return epub(file,inspect);
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (format === 'FB2') return fb2(bytes,inspect);
  const text = decode(bytes).trim();
  if (!text || text.includes('\0')) bad();
  return inspect ? {excerpt:text} : sections(text);
}
export async function inspectEbook(file) {
  const format = file.name.split('.').pop().toUpperCase();
  if (!['EPUB','FB2','TXT','PDF'].includes(format))
    throw new TypeError('Выберите книгу в формате EPUB, FB2, PDF или TXT.');
  const max = ['FB2','TXT'].includes(format) ? 20 : 64;
  if (file.size > max * MB) throw new TypeError('Файл ' + format + ' должен быть не больше ' + max + ' МБ.');
  if (!file.size) bad();
  const info = await openEbook(file,format,true);
  let front = '', color = '#64352b';
  if (info.cover) {
    try {
      front = await prepareEbookCover(info.cover);
      color = (await analyze(front)).color;
    } catch { /* Use the built-in binding when a raster image is unavailable. */ }
  }
  const text = clean(info.description || info.excerpt?.slice(0,1000));
  const description = text.length <= 480 ? text : text.slice(0,480).replace(/\s+\S*$/,'') + '…';
  return {
    ebook:{ name:file.name, format, size:file.size, excerpt:!info.description && !!text },
    title:(clean(info.title) || file.name.replace(/\.[^.]+$/, '')).slice(0,200),
    author:clean(info.author).slice(0,200),
    description, front, color,
    design: front ? null : 'classic',
    faceOut: true,
    original:'',
    estimated:true,
  };
}
