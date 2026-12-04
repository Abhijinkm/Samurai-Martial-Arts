/**
 * Official SAMURAI Martial Arts Academy logo wordmark
 * featuring the red slanted SAMURAI lettering with the kicking martial artist
 * silhouette inside the second 'A', and grey MARTIAL ARTS ACADEMY subtitle.
 */
export function SamuraiLogo({ className = 'w-52 h-auto', showSubtitle = true }) {
  const height = showSubtitle ? 132 : 90;

  return (
    <svg
      viewBox={`0 0 630 ${height}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Samurai Martial Arts Academy"
    >
      <defs>
        <mask id="samuraiAKickMask">
          <rect x="0" y="0" width="630" height="140" fill="white" />
          {/* Negative-space martial artist performing a high flying kick inside the second A */}
          <g fill="black">
            {/* Head */}
            <circle cx="513" cy="24" r="5.2" />
            {/* Torso leaning back-left */}
            <path d="M510 29 C504 33, 498 41, 498 50 L508 53 C513 46, 517 38, 517 31 Z" />
            {/* Extended high kicking leg toward upper-right */}
            <path d="M506 49 L547 21 L551 26 L512 56 Z" />
            {/* Guarding arms */}
            <path d="M508 33 L496 38 L498 42 L511 38 Z" />
            <path d="M514 33 L525 38 L523 42 L512 37 Z" />
            {/* Bent supporting/trailing leg down-left */}
            <path d="M499 49 L492 61 L504 67 L502 72 L486 63 L495 47 Z" />
          </g>
        </mask>
      </defs>

      {/* Bold slanted crimson SAMURAI wordmark */}
      <g transform="translate(26, 2) skewX(-14)" fill="#EE1D23">
        {/* S */}
        <path d="M86 10 H24 Q10 10 10 24 V38 Q10 51 24 51 H68 V62 H10 V78 H72 Q86 78 86 64 V48 Q86 35 72 35 H28 V25 H86 Z" />

        {/* A (first) */}
        <path
          fillRule="evenodd"
          d="M112 10 H164 Q178 10 178 24 V78 H160 V58 H116 V78 H98 V24 Q98 10 112 10 Z M116 26 V43 H160 V26 Z"
        />

        {/* M */}
        <path d="M190 10 H272 Q284 10 284 22 V78 H266 V26 H246 V78 H228 V26 H208 V78 H190 Z" />

        {/* U */}
        <path d="M296 10 H314 V62 H356 V10 H374 V64 Q374 78 360 78 H310 Q296 78 296 64 Z" />

        {/* R */}
        <path
          fillRule="evenodd"
          d="M386 10 H448 Q462 10 462 24 V38 Q462 50 448 52 L463 78 H443 L429 52 H404 V78 H386 Z M404 25 V38 H444 V25 Z"
        />

        {/* A (second, with martial artist silhouette cut out via mask) */}
        <path
          mask="url(#samuraiAKickMask)"
          fillRule="evenodd"
          d="M490 10 H544 Q558 10 558 24 V78 H539 V59 H495 V78 H476 V24 Q476 10 490 10 Z M496 31 V46 H538 V31 Z"
        />

        {/* I */}
        <path d="M570 10 H590 V78 H570 Z" />
      </g>

      {/* MARTIAL ARTS ACADEMY subtitle */}
      {showSubtitle && (
        <text
          x="312"
          y="116"
          textAnchor="middle"
          fill="#9CA3AF"
          fontFamily="'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif"
          fontSize="27"
          fontWeight="600"
          fontStyle="italic"
          letterSpacing="9.5"
        >
          MARTIAL ARTS ACADEMY
        </text>
      )}
    </svg>
  );
}

export default SamuraiLogo;
