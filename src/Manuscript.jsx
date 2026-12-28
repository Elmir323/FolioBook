import React from 'react';

// Brass bookplate, cut corners and chased leaf motif.
export function Crest() {
  return (
    <svg aria-hidden="true" className="crest" viewBox="0 0 46 56">
      <defs>
        <linearGradient id="brass" x2=".82" y2="1">
          {['#8d5224', '#ffe5a4', '#b57b34', '#ffedb3', '#825024'].map(
            (color, i) => (
              <stop key={i} offset={i / 4} stopColor={color} />
            ),
          )}
        </linearGradient>
        <radialGradient id="hide" cx=".32" cy=".2" r=".82">
          <stop stopColor="#903a24" />
          <stop offset="1" stopColor="#3b0b09" />
        </radialGradient>
      </defs>
      <path
        fill="url(#hide)"
        stroke="url(#brass)"
        strokeWidth="2"
        d="M23 2 Q32 8 43 7L42 29 Q41 44 23 54 Q5 44 4 29L3 7Q14 8 23 2Z"
      />
      <g fill="none" stroke="url(#brass)" strokeLinejoin="round">
        <path d="M23 6 Q31 11 40 10L39 29 Q38 42 23 50 Q8 42 7 29L6 10Q15 11 23 6Z" />
        <path
          strokeWidth="1.6"
          d="M23 35 Q17 31 10 32V18 Q18 17 23 21 Q28 17 36 18V32 Q29 31 23 35V21 M12 34 Q18 34 23 37 Q28 34 34 34"
        />
        <path d="M13 22l7 1.5M13 25l7 1.5M13 28l7 1.5M26 23.5l7-1.5M26 26.5l7-1.5M26 29.5l7-1.5" />
      </g>
      <path
        fill="url(#brass)"
        d="M23 9l1.5 4 3.5 1-3.5 1-1.5 4-1.5-4-3.5-1 3.5-1z M23 39l2.7 3-2.7 4-2.7-4z"
      />
    </svg>
  );
}
export function Flourish() {
  return (
    <svg
      aria-hidden="true"
      className="flourish"
      viewBox="0 0 180 18"
      fill="none"
      stroke="currentColor"
    >
      {[false, true].map((flip) => (
        <g
          key={String(flip)}
          transform={flip ? 'translate(180 0) scale(-1 1)' : ''}
        >
          <path d="M0 9H55C68 9 71 1 63 2C53 3 66 18 85 9C73 9 76 1 69 4M57 13Q69 19 80 12" />
          <path fill="currentColor" d="M48 9l-6 2-7-2 7-2zM85 9Q72 0 79 2Z" />
        </g>
      ))}
      <path d="M90 2L96 9 90 16 84 9Z" />
      <path fill="currentColor" d="M90 6l2 3-2 3-2-3z" />
    </svg>
  );
}
