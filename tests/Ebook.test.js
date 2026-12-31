import {test} from 'node:test';
import assert from 'node:assert/strict';
import {zipSync} from 'three/examples/jsm/libs/fflate.module.js';
import {archive} from '../src/EbookZip.js';
import {inspectEbook, openEbook} from '../src/EbookFile.js';

test('TXT excerpt, generated binding and all sections survive a file round trip', async () => {
  const text = 'Строка из новой книги.\n'.repeat(1450);
  const file = new File([text], 'Любимая книга.TXT');
  const fields = await inspectEbook(file);
  assert.equal(fields.title,'Любимая книга');
  assert.equal(fields.design,'classic');
  assert.equal(fields.ebook.excerpt,true);
  assert(fields.description.endsWith('…'));
  assert(fields.description.length <= 481);
  const reader = await openEbook(structuredClone(file),fields.ebook.format);
  assert(reader.count > 1);
  const pages = await Promise.all(Array.from({length:reader.count}, (_,i)=>reader.page(i)));
  assert.equal(pages.map(p=>p.text).join(''),text.trim());
});

test('Windows-1251 Russian text is detected', async () => {
  const file = new File([Uint8Array.of(0xca,0xed,0xe8,0xe3,0xe0)], 'book.txt');
  assert.equal((await inspectEbook(file)).description,'Книга');
});

test('EPUB reads just the selected entries and respects inflated limits', async () => {
  const text = new TextEncoder().encode('Текст. '.repeat(200));
  const zip = zipSync({
    'chapter.xhtml':text,
    'отрывок.txt':[text,{level:0}],
    'extra.bin':new Uint8Array(100000),
  });
  const read = await archive(new Blob([zip]));
  assert.deepEqual(await read('chapter.xhtml',4096),text);
  assert.deepEqual(await read('отрывок.txt',4096),text);
  await assert.rejects(read('extra.bin',1024));
  await assert.rejects(read('missing',1024));
  await assert.rejects(archive(new Blob([zip.slice(0,-5)])));
});

test('Reject unsupported, corrupt, empty, binary or oversized books', async () => {
  await assert.rejects(inspectEbook(new File(['DOC'],'test.doc')));
  await assert.rejects(inspectEbook(new File(['Invalid'],'invalid.epub')));
  await assert.rejects(inspectEbook(new File([],'empty.fb2')));
  await assert.rejects(inspectEbook(new File(['a\0b'],'binary.txt')));
  await assert.rejects(inspectEbook({name:'huge.pdf',size:65*1024*1024}),/64 МБ/);
});
