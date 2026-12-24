import { useId } from 'react';

export function BrandMark({ small = false }: { small?: boolean }) {
  return <span className={small ? 'brand-mark small' : 'brand-mark'} aria-hidden="true">
    <img src="/sage-logo.png" alt="" draggable={false}/>
  </span>;
}


export function LeafPet({ className = '' }: { className?: string }) {
  const filter = 'grain' + useId().replace(/[^a-zA-Z0-9]/g, '');
  return <svg className={`leaf-pet smooth-pet ${className}`} viewBox="0 0 180 180" fill="none" aria-hidden="true">
    <defs>
      <filter id={filter} x="-12%" y="-12%" width="124%" height="124%">
        <feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" seed="8" result="noise"/>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.3" xChannelSelector="R" yChannelSelector="G" result="rough"/>
        <feColorMatrix in="noise" type="saturate" values="0" result="grain"/>
        <feComposite in="grain" in2="rough" operator="in" result="clipped"/>
        <feBlend in="rough" in2="clipped" mode="multiply" result="mixed"/>
        <feComposite in="mixed" in2="rough" operator="in"/>
      </filter>
    </defs>
    <g transform="translate(0 -16)"><g className="smooth-body">
      <g filter={`url(#${filter})`}>
        <path d="M22 48c-10 20-7 55 19 77 23 20 67 25 96 4 21-16 32-46 28-83l-8-5-130 4Z" fill="#72a51c"/>
        <path d="M26 44c25-5 84-4 131-7 9 29 0 58-19 77-23 24-65 29-91 7-20-17-27-47-21-77Z" fill="#e8e9a9"/>
        <g fill="#b2ce56" stroke="#dce596" strokeWidth="2.5" strokeLinejoin="round">
          <path d="M34 48 83 46c2 0 3 2 1 5L51 88c-3 3-5 3-7-1-7-11-10-24-10-39Z"/>
          <path d="m53 95 34-43c2-2 4-1 3 2l-12 56c-1 4-3 5-7 3-7-3-13-8-18-14Z"/>
          <path d="m85 114 9-62c1-3 3-3 5 0l27 55c2 4 0 6-4 7-13 6-26 7-37 5Z"/>
          <path d="m130 103-29-52c-2-3 0-5 3-3l45 29c3 2 4 4 2 8-4 8-10 15-17 20Z"/>
          <path d="m108 44 45-3c3 11 4 22 1 32l-46-26c-2-1-2-3 0-3Z"/>
        </g>
        <path d="M20 64c0 24 11 45 27 58" stroke="#58891b" strokeWidth="2" strokeLinecap="round"/>
      </g>
      <g className="pet-hands" fill="#a87536">
        <g className="left-hand"><path d="M23 86c-5 1-8 5-8 10" fill="none" stroke="#91632e" strokeWidth="5" strokeLinecap="round"/>
        <ellipse cx="15" cy="98" rx="5.5" ry="7" transform="rotate(-18 15 98)"/></g>
        <g className="wave-hand">
        <path d="M157 78c6 1 9 5 10 10" fill="none" stroke="#91632e" strokeWidth="5" strokeLinecap="round"/>
        <ellipse cx="168" cy="90" rx="5.5" ry="7" transform="rotate(18 168 90)"/>
        </g>
      </g>
      <g className="sprout-face face-happy" fill="#142016">
        <ellipse cx="94" cy="92" rx="2.2" ry="3.3"/>
        <ellipse cx="113" cy="91" rx="2.2" ry="3.3"/>
        <path d="M99 99q6 8 13-1" fill="none" stroke="#142016" strokeWidth="2.4" strokeLinecap="round"/>
      </g>
      <g className="face-amused" fill="none" stroke="#142016" strokeWidth="2.8" strokeLinecap="round">
        <path d="M90 92q4-5 8 0M109 91q4-5 8 0"/>
        <path d="M97 98q8 12 17-1"/>
      </g>
      <g className="face-surprised" fill="#142016">
        <ellipse cx="94" cy="91" rx="3.2" ry="4.8"/>
        <ellipse cx="113" cy="90" rx="3.2" ry="4.8"/>
        <ellipse cx="104" cy="102" rx="3.5" ry="5"/>
      </g>
    </g>
    <g transform="translate(0 30)" fill="#a87536">
      <g className="foot-left">
        <path d="M80 119h8l-1 13h-8Z" fill="#91632e"/>
        <ellipse cx="84" cy="132" rx="8" ry="11" transform="rotate(12 84 132)"/>
      </g>
      <g className="foot-right">
        <path className="pet-leg" d="M119 114h8l1 13h-8Z" fill="#91632e"/>
        <ellipse cx="124" cy="126" rx="8" ry="11" transform="rotate(-12 124 126)"/>
      </g>
    </g></g>
  </svg>;
}

export function HeroArt() {
  return <div className="hero-art" aria-hidden="true">
    <svg className="pet-backdrop" viewBox="0 0 300 220" fill="none" aria-hidden="true">
      <circle cx="150" cy="110" r="87" stroke="#c7ddc4" strokeDasharray="3 5"/>
      <circle cx="150" cy="110" r="68" stroke="#d4e5d1"/>
      <g fill="#91b68a">
        <path d="M243 40c2 9 5 12 14 14-9 2-12 5-14 14-2-9-5-12-14-14 9-2 12-5 14-14Z"/>
        <path d="M57 135c1.5 7 4 9 11 11-7 1.5-9.5 4-11 11-2-7-4-9.5-11-11 7-2 9-4 11-11Z"/>
        <circle cx="76" cy="62" r="3"/><circle cx="231" cy="167" r="3"/>
      </g>
    </svg>
  </div>;
}
