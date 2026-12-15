import { cn } from "@/lib/utils";

type BookLogLogoProps = {
  className?: string;
};

/**
 * BookLog 워드마크 로고 (C-2: 펼친 책 'oo' + 좌측 기록 라인 + 우측 앰버 책갈피)
 */
export default function BookLogLogo({ className }: BookLogLogoProps) {
  return (
    <svg
      viewBox="0 0 198 46"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("h-7 w-auto shrink-0 select-none", className)}
    >
      <text
        x="2"
        y="36"
        aria-hidden="true"
        className="fill-accent-indigo"
        fontSize="34"
        fontWeight="800"
        letterSpacing="-0.03em"
      >
        B
      </text>
      <g transform="translate(27, 9)">
        <path
          d="M23 26.5C18.4 23.3 11 22.5 4.4 24.1C3.5 24.3 3 23.6 3 22.7V8.9C3 8.1 3.5 7.5 4.3 7.3C11 5.8 18.4 6.7 23 10.7C27.6 6.7 35 5.8 41.7 7.3C42.5 7.5 43 8.1 43 8.9V22.7C43 23.6 42.5 24.3 41.6 24.1C35 22.5 27.6 23.3 23 26.5Z"
          className="stroke-accent-indigo"
          strokeWidth="3.6"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          d="M23 10.7V26.2"
          className="stroke-accent-indigo"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M9 13C12.3 12.5 15.6 12.9 17.8 14"
          className="stroke-accent-indigo opacity-65"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M9 17.8C11.8 17.4 14.6 17.7 16.5 18.5"
          className="stroke-accent-indigo opacity-65"
          strokeWidth="2.3"
          strokeLinecap="round"
        />
        <path
          d="M30 2.3C30 1.6 30.6 1 31.4 1H35.6C36.4 1 37 1.6 37 2.3V14.8L33.5 12L30 14.8V2.3Z"
          className="fill-[#f59e0b] dark:fill-[#fbbf24]"
        />
      </g>
      <text
        x="75"
        y="36"
        aria-hidden="true"
        className="fill-accent-indigo"
        fontSize="34"
        fontWeight="800"
        letterSpacing="-0.03em"
      >
        k
      </text>
      <text
        x="98"
        y="36"
        aria-hidden="true"
        className="fill-accent-indigo"
        fontSize="34"
        fontWeight="800"
        letterSpacing="-0.03em"
      >
        Log
      </text>
    </svg>
  );
}
