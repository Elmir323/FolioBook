import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrange, place } from '../src/placement.js';

const makeBook = (id, shelf = 0) => ({
  id: String(id),
  cabinet: 0,
  shelf,
  faceOut: false,
  d: 3,
});
const row = (books, s = 0) =>
  arrange(
    books.filter((v) => v.shelf === s),
    s,
    [],
  );
function verify({ items, total }) {
  let end = 2.45;
  for (const v of items) {
    assert.ok(v.x - v.width / 2 >= end - 0.000001, 'overlap or left overhang');
    end = v.x + v.width / 2 + 0.68;
  }
  assert.ok(end - 0.68 <= total - 2.45 + 0.000001, 'right overhang');
}
test('free positions survive reload without closing an intentional gap', () => {
  let books = [makeBook(1), makeBook(2), makeBook(3)];
  books = place(books, [], '1', 0, 8.25);
  books = place(books, [], '3', 0, 92.14);
  const layout = row(JSON.parse(JSON.stringify(books)));
  assert.equal(layout.items[0].x, 8.25);
  assert.equal(layout.items[2].x, 92.14);
  verify(layout);
});
test('transfer preserves the original orientation, position of bystanders and cabinet', () => {
  const books = [
    makeBook(1),
    makeBook(2),
    makeBook(3),
    { ...makeBook(4), cabinet: 1 },
  ];
  const initial = arrange(books.slice(0, 3), 0, []).items;
  const changed = place(books, [], '2', 2, 42.1);
  assert.equal(changed[1].shelfX, 42.1);
  assert.equal(changed[1].shelf, 2);
  assert.equal(changed[1].faceOut, false);
  assert.equal(changed[0].shelfX, initial[0].x);
  assert.equal(changed[2].shelfX, initial[2].x);
  assert.equal(changed[3], books[3]);
});
test('favorites have an independent arrangement', () => {
  const books = [{ ...makeBook(1, 2), shelfX: 46 }];
  const changed = place(books, ['1'], '1', 2, 80, { favorites: true });
  assert.equal(changed[0].shelfX, 46);
  assert.equal(changed[0].favoriteX, 80);
});
test('moving and rotating on full shelves leaves every book accessible', () => {
  let books = Array.from({ length: 28 }, (_, i) => ({
    ...makeBook(i),
    d: 1 + (i % 5),
  }));
  for (let i = 0; i < 180; i++) {
    const idx = (i * 17) % 28;
    books = place(books, [], String(idx), i % 3, (i * 37) % 101, {
      turn: i % 4 === 0,
    });
    let count = 0;
    for (let s = 0; s < 3; s++) {
      const layout = row(books, s);
      count += layout.items.length;
      verify(layout);
    }
    assert.equal(count, 28);
  }
});

test('Legacy back photos never become a shelf orientation', () => {
  let books = [{ ...makeBook(1), back: 'legacy', front: 'cover' }];
  for (const turn of [true, false, true]) {
    books = place(books, ['1'], '1', 0, 52, { turn });
    assert.equal(row(books).items[0].front, turn);
    assert.equal(arrange(books, 0, ['1'], true).items[0].front, turn);
    assert.equal(books[0].back, 'legacy');
  }
});

test('book heights stay in shelf-width units across every bay and fit the shortest one', () => {
  const width = 412;
  const scale = (548 / 1024) * (1 - 0.063);
  const shortest = (464 / 1024) * (1 - 0.08) * width;
  for (const h of [10, 18, 21, 23, 30, 60]) {
    for (const front of [true, false]) {
      let books = [{ ...makeBook(1), h, faceOut: front }];
      const expected = Math.max(43, Math.min(82, h * 3.45)) * scale;
      for (const shelf of [0, 1, 2, 1, 0, 5, 0]) {
        books = place(books, [], '1', shelf, 50);
        const item = row(books, shelf).items[0];
        assert.equal(item.height, expected);
        assert.equal(item.front, front);
        assert.equal(books[0].h, h);
        assert.ok(item.height * width / 100 <= shortest);
      }
    }
  }
});
