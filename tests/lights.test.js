import test from 'node:test';
import assert from 'node:assert/strict';
import { candlePosition } from '../src/lights.js';
import { arrange } from '../src/placement.js';

test('candles fit in free gaps or on the side rail and never displace a book', () => {
  for (let shelf = 0; shelf < 3; shelf++) {
    const books = [];
    assert.notEqual(candlePosition([], shelf), null);
    for (let i = 0; i < 20; i++) {
      books.push({
        id: String(i),
        shelfX: (i * 37 + 21) % 100,
        faceOut: i % 3 === 0,
      });
      const { items, total } = arrange(books, shelf, []);
      const saved = structuredClone(items);
      const x = candlePosition(items, shelf);
      assert.deepEqual(items, saved);
      if (total > 100) assert.equal(x, null);
      if (x !== null) {
        assert.ok(x >= 7 && x <= 93);
        for (const item of items) assert.ok(Math.abs(item.x - x) >= item.width / 2 + 4.99);
      }
    }
  }
});
