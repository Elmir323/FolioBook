import React, { useEffect, useRef, useState } from 'react';
import { paintBinding } from './binding.js';

export default function Binding({ book, side = 'front' }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(null);
  const photo = side !== 'back' && book[side] && book[side] !== failed;
  useEffect(() => {
    if (ref.current) paintBinding(ref.current.getContext('2d'), book, side);
  }, [book.id, book.title, book.author, book.color, book.design, side, photo]);
  if (photo)
    return (
      <img
        src={book[side]}
        alt=""
        draggable="false"
        onError={() => setFailed(book[side])}
      />
    );
  return (
    <canvas
      aria-hidden="true"
      width={side === 'spine' ? 96 : 315}
      height={480}
      ref={ref}
    />
  );
}
