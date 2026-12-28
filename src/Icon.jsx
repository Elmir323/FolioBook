import React from 'react';
const strokes = {
  library:
    'M3 4h4v16H3z M7 5h5v15H7z M13 5l4-1 4 15-4 1z M3 8h4 M7 16h5 M16 16l4-1',
  list: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  add: 'M12 4v16 M4 12h16',
  stats: 'M4 20v-8h3v8z M11 20V4h3v16z M18 20V9h3v11z',
  settings:
    'M10 2h4l.6 2.5 2.3 1.3 2.5-.7 2 3.5-1.9 1.8v3.2l1.9 1.8-2 3.5-2.5-.7-2.3 1.3L14 22h-4l-.6-2.5-2.3-1.3-2.5.7-2-3.5 1.9-1.8v-3.2L2.6 8.6l2-3.5 2.5.7 2.3-1.3z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
  edit: 'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4',
  done: 'M3 12l6 6L21 5',
  back: 'M15 4l-8 8 8 8',
  camera: 'M2 8h4l2-3h8l2 3h4v12H2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
};
export default function Icon({ name }) {
  return (
    <svg
      aria-hidden="true"
      width="23"
      height="23"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={strokes[name]} />
    </svg>
  );
}
