import {
  PASSPORT_GENRE_STAMPS,
  PASSPORT_SEASONS,
  type PassportGenreSymbol,
  type PassportStamp,
  type PassportStampShape,
} from "@/features/stats/lib/passport";

type PassportStampSvgProps = {
  stamp: PassportStamp;
  size?: number;
  className?: string;
};

function truncateTitle(title: string, maxChars = 7): string {
  const trimmed = title.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, maxChars)}…`;
}

function formatStampDate(completedDate: string | null): string {
  if (!completedDate) return "미기재";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(completedDate.trim());
  if (!match) return "미기재";
  return `${match[1].slice(2)}.${match[2]}.${match[3]}`;
}

function renderGenreSymbol(symbol: PassportGenreSymbol, color: string) {
  switch (symbol) {
    case "book":
      return (
        <>
          <path d="M2 5.5A3.5 3.5 0 0 1 5.5 4H12v15.5a2.5 2.5 0 0 0-2.5-2.5H2V5.5Z" />
          <path d="M22 5.5A3.5 3.5 0 0 0 18.5 4H12v15.5a2.5 2.5 0 0 1 2.5-2.5H22V5.5Z" />
        </>
      );
    case "hourglass":
      return (
        <>
          <line x1="6" y1="3.5" x2="18" y2="3.5" />
          <line x1="6" y1="20.5" x2="18" y2="20.5" />
          <path d="M7.5 3.5v3.2a4.5 4.5 0 0 0 1.8 3.6L12 12l2.7-1.7a4.5 4.5 0 0 0 1.8-3.6V3.5" />
          <path d="M7.5 20.5v-3.2a4.5 4.5 0 0 1 1.8-3.6L12 12l2.7 1.7a4.5 4.5 0 0 1 1.8 3.6v3.2" />
        </>
      );
    case "atom":
      return (
        <>
          <ellipse
            cx="12"
            cy="12"
            rx="9"
            ry="3.8"
            transform="rotate(35 12 12)"
          />
          <ellipse
            cx="12"
            cy="12"
            rx="9"
            ry="3.8"
            transform="rotate(-35 12 12)"
          />
          <circle cx="12" cy="12" r="1.8" fill={color} stroke="none" />
        </>
      );
    case "scale":
      return (
        <>
          <line x1="12" y1="4" x2="12" y2="20" />
          <line x1="7.5" y1="20" x2="16.5" y2="20" />
          <line x1="4.5" y1="7.5" x2="19.5" y2="7.5" />
          <path d="M4.5 7.5 2.8 13.5a2.5 2.5 0 0 0 3.4 0L4.5 7.5Z" />
          <path d="M19.5 7.5 17.8 13.5a2.5 2.5 0 0 0 3.4 0L19.5 7.5Z" />
        </>
      );
    case "compass":
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <polygon
            points="15.5,8.5 13.2,13.2 8.5,15.5 10.8,10.8"
            fill={color}
            fillOpacity="0.25"
          />
        </>
      );
    case "gear":
      return (
        <>
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6" />
          <circle cx="12" cy="12" r="6.4" />
        </>
      );
    case "music":
      return (
        <>
          <path d="M9 17.5V6.5l10-2v11" />
          <circle cx="6.8" cy="17.5" r="2.3" />
          <circle cx="16.8" cy="15.5" r="2.3" />
        </>
      );
    case "sun":
      return (
        <>
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
        </>
      );
    case "feather":
      return (
        <>
          <path d="M19.5 4.5a5.5 5.5 0 0 0-7.8 0L5 11.2V19h7.8l6.7-6.7a5.5 5.5 0 0 0 0-7.8Z" />
          <line x1="4" y1="20" x2="15" y2="9" />
        </>
      );
    case "layers":
      return (
        <>
          <polygon points="12,3 21,7.5 12,12 3,7.5" />
          <polyline points="3,12 12,16.5 21,12" />
          <polyline points="3,16.5 12,21 21,16.5" />
        </>
      );
    case "bookmark":
      return (
        <path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-4-6.5 4V5.5a1 1 0 0 1 1-1Z" />
      );
  }
}

function renderShape(shape: PassportStampShape, color: string) {
  switch (shape) {
    case "arch":
      return (
        <>
          <path
            d="M 11 89 L 11 48 A 39 39 0 0 1 89 48 L 89 89 Z"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M 16.5 83.5 L 16.5 48 A 33.5 33.5 0 0 1 83.5 48 L 83.5 83.5 Z"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.8"
          />
        </>
      );
    case "circle":
      return (
        <>
          <circle
            cx="50"
            cy="50"
            r="43.5"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
          />
          <circle
            cx="50"
            cy="50"
            r="38"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.8"
          />
        </>
      );
    case "hex":
      return (
        <>
          <polygon
            points="50,6 91,28 91,72 50,94 9,72 9,28"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="50,12 85.5,31 85.5,69 50,88 14.5,69 14.5,31"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.8"
          />
        </>
      );
    case "stamp":
      return (
        <>
          <rect
            x="9"
            y="9"
            width="82"
            height="82"
            rx="10"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
            strokeDasharray="6 2.5"
          />
          <rect
            x="15"
            y="15"
            width="70"
            height="70"
            rx="6"
            fill="none"
            stroke={color}
            strokeWidth="1.1"
            strokeOpacity="0.85"
          />
        </>
      );
    case "rect":
      return (
        <>
          <rect
            x="7"
            y="13"
            width="86"
            height="74"
            rx="6"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
          />
          <rect
            x="12.5"
            y="18.5"
            width="75"
            height="63"
            rx="3.5"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.8"
          />
        </>
      );
    case "octagon":
      return (
        <>
          <polygon
            points="31,7.5 69,7.5 92.5,31 92.5,69 69,92.5 31,92.5 7.5,69 7.5,31"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="33,13 67,13 87,33 87,67 67,87 33,87 13,67 13,33"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.8"
          />
        </>
      );
    case "scallop":
      return (
        <>
          <path
            d="M 90 50 A 11 11 0 0 1 84.6 70 A 11 11 0 0 1 70 84.6 A 11 11 0 0 1 50 90 A 11 11 0 0 1 30 84.6 A 11 11 0 0 1 15.4 70 A 11 11 0 0 1 10 50 A 11 11 0 0 1 15.4 30 A 11 11 0 0 1 30 15.4 A 11 11 0 0 1 50 10 A 11 11 0 0 1 70 15.4 A 11 11 0 0 1 84.6 30 A 11 11 0 0 1 90 50 Z"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle
            cx="50"
            cy="50"
            r="35.5"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.8"
          />
        </>
      );
    case "diamond":
      return (
        <>
          <path
            d="M 43 7 Q 50 3 57 7 L 93 43 Q 97 50 93 57 L 57 93 Q 50 97 43 93 L 7 57 Q 3 50 7 43 Z"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M 44 13 Q 50 9.5 56 13 L 87 44 Q 90.5 50 87 56 L 56 87 Q 50 90.5 44 87 L 13 56 Q 9.5 50 13 44 Z"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.8"
          />
        </>
      );
    case "pill":
      return (
        <>
          <rect
            x="6"
            y="14"
            width="88"
            height="72"
            rx="36"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
          />
          <rect
            x="11.5"
            y="19.5"
            width="77"
            height="61"
            rx="30.5"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.8"
          />
        </>
      );
    case "shield":
      return (
        <>
          <path
            d="M 12 11 L 88 11 L 88 56 Q 88 83 50 94 Q 12 83 12 56 Z"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M 17.5 16.5 L 82.5 16.5 L 82.5 55 Q 82.5 77.5 50 88 Q 17.5 77.5 17.5 55 Z"
            fill="none"
            stroke={color}
            strokeWidth="1"
            strokeDasharray="2.5 2.5"
            strokeOpacity="0.8"
          />
        </>
      );
  }
}

export default function PassportStampSvg({
  stamp,
  size = 96,
  className,
}: PassportStampSvgProps) {
  const seasonMeta = PASSPORT_SEASONS[stamp.season];
  const genreMeta = PASSPORT_GENRE_STAMPS[stamp.genreKey];
  const shortTitle = truncateTitle(stamp.title, 7);
  const formattedDate = formatStampDate(stamp.completedDate);
  const badgeSummary = stamp.badges
    .slice(0, 2)
    .map((badge) => badge.short)
    .join(" ");

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={`${stamp.title} ${seasonMeta.label} ${genreMeta.label} 스탬프`}
      className={className}
    >
      {renderShape(genreMeta.shape, seasonMeta.color)}

      <g
        transform="translate(43 15) scale(0.58)"
        fill="none"
        stroke={seasonMeta.color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {renderGenreSymbol(genreMeta.symbol, seasonMeta.color)}
      </g>

      <text
        x="50"
        y="38"
        textAnchor="middle"
        fill={seasonMeta.color}
        fontSize="6.6"
        fontWeight="700"
        letterSpacing="0.8"
      >
        {`${seasonMeta.en} ${genreMeta.label}`}
      </text>

      <line
        x1="27"
        y1="42"
        x2="73"
        y2="42"
        stroke={seasonMeta.color}
        strokeWidth="0.8"
        strokeOpacity="0.45"
      />

      <text
        x="50"
        y="56"
        textAnchor="middle"
        fill={seasonMeta.color}
        fontSize="9.8"
        fontWeight="700"
      >
        {shortTitle}
      </text>

      <text
        x="50"
        y="68"
        textAnchor="middle"
        fill={seasonMeta.color}
        fontSize="7.5"
        fontWeight="600"
        opacity="0.9"
      >
        {formattedDate}
      </text>

      {badgeSummary ? (
        <text
          x="50"
          y="79"
          textAnchor="middle"
          fill={seasonMeta.color}
          fontSize="6.4"
          fontWeight="700"
          letterSpacing="0.4"
          opacity="0.85"
        >
          {badgeSummary}
        </text>
      ) : null}
    </svg>
  );
}
