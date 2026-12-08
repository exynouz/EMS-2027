import React, { useId } from "react";

export function BrandMark() {
  const id = useId().replace(/:/g, "");
  return <span className="brand-mark" aria-hidden="true">
    <svg viewBox="0 0 64 64" fill="none" width="48" height="48">
      <defs>
        <linearGradient id={`${id}-blue`} x1="6" y1="3" x2="59" y2="62" gradientUnits="userSpaceOnUse">
          <stop stopColor="#63B6EA"/><stop offset=".45" stopColor="#3478C4"/><stop offset="1" stopColor="#193760"/>
        </linearGradient>
        <radialGradient id={`${id}-light`} cx="0" cy="0" r="1" gradientTransform="translate(14 9) rotate(48) scale(48)">
          <stop stopColor="#fff" stopOpacity=".22"/><stop offset="1" stopColor="#fff" stopOpacity="0"/>
        </radialGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="17" fill={`url(#${id}-blue)`}/>
      <rect x="2" y="2" width="60" height="60" rx="17" fill={`url(#${id}-light)`}/>
      <g stroke="#fff" strokeWidth="6" strokeLinecap="round">
        <path className="logo-stroke logo-spine" pathLength="1" d="M21 45V19"/>
        <path className="logo-stroke logo-top" pathLength="1" d="M21 19H45"/>
        <path className="logo-stroke logo-middle" pathLength="1" d="M21 32H37"/>
        <path className="logo-stroke logo-bottom" pathLength="1" d="M21 45H45"/>
      </g>
      <g className="logo-plus" stroke="#8FD3EF" strokeWidth="2.5" strokeLinecap="round">
        <path d="M45 28v8m-3-4h6"/>
      </g>
    </svg>
  </span>;
}
