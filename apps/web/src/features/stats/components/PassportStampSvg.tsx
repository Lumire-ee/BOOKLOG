import {
  PASSPORT_SEASONS,
  type PassportStamp,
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

function renderShape(
  shape: (typeof PASSPORT_SEASONS)[PassportStamp["season"]]["shape"],
  color: string,
) {
  switch (shape) {
    case "arch":
      return (
        <>
          <path
            d="M 14 87 L 14 45 A 36 36 0 0 1 86 45 L 86 87 Z"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M 19 82 L 19 45 A 31 31 0 0 1 81 45 L 81 82 Z"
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
            r="43"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
          />
          <circle
            cx="50"
            cy="50"
            r="37.5"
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
            points="50,7 88,28.5 88,71.5 50,93 12,71.5 12,28.5"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <polygon
            points="50,13 83,31.5 83,68.5 50,87 17,68.5 17,31.5"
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
            x="10"
            y="10"
            width="80"
            height="80"
            rx="10"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
            strokeDasharray="6 2.5"
          />
          <rect
            x="16"
            y="16"
            width="68"
            height="68"
            rx="6"
            fill="none"
            stroke={color}
            strokeWidth="1.2"
            strokeOpacity="0.85"
          />
        </>
      );
    case "rect":
      return (
        <>
          <rect
            x="9"
            y="15"
            width="82"
            height="70"
            rx="6"
            fill={color}
            fillOpacity="0.07"
            stroke={color}
            strokeWidth="2.4"
          />
          <rect
            x="14"
            y="20"
            width="72"
            height="60"
            rx="3.5"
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
      aria-label={`${stamp.title} ${seasonMeta.label} 스탬프`}
      className={className}
    >
      {renderShape(seasonMeta.shape, seasonMeta.color)}

      <text
        x="50"
        y="31"
        textAnchor="middle"
        fill={seasonMeta.color}
        fontSize="7.5"
        fontWeight="700"
        letterSpacing="1.1"
      >
        {seasonMeta.en}
      </text>

      <line
        x1="26"
        y1="36"
        x2="74"
        y2="36"
        stroke={seasonMeta.color}
        strokeWidth="0.8"
        strokeOpacity="0.45"
      />

      <text
        x="50"
        y="52"
        textAnchor="middle"
        fill={seasonMeta.color}
        fontSize="10.5"
        fontWeight="700"
      >
        {shortTitle}
      </text>

      <text
        x="50"
        y="65"
        textAnchor="middle"
        fill={seasonMeta.color}
        fontSize="8"
        fontWeight="600"
        opacity="0.9"
      >
        {formattedDate}
      </text>

      {badgeSummary ? (
        <text
          x="50"
          y="77"
          textAnchor="middle"
          fill={seasonMeta.color}
          fontSize="6.8"
          fontWeight="700"
          letterSpacing="0.5"
          opacity="0.85"
        >
          {badgeSummary}
        </text>
      ) : null}
    </svg>
  );
}
