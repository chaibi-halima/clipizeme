/** Logo ClipizeMe : un trombone (« clip ») plié en C, avec une étincelle à son ouverture. */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path
        d="M24.43 8.93A11 11 0 1 0 24.43 23.07A2.75 2.75 0 0 0 20.21 19.54A5.5 5.5 0 1 1 20.21 12.46"
        fill="none" stroke="#ffc9da" strokeWidth="2.4" strokeLinecap="round"
      />
      <path d="M27.5 1q.7 3.6 4.3 4.3-3.6.7-4.3 4.3-.7-3.6-4.3-4.3 3.6-.7 4.3-4.3Z" fill="#ffe4c4" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="logo" aria-label="ClipizeMe">
      <LogoMark />
      <span aria-hidden="true">Clipize<em>Me</em></span>
    </span>
  );
}
