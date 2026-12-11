import { cn } from "@/lib/utils";

export type SegmentedTabOption<T extends string> = {
  id: T;
  label: string;
};

type SegmentedTabsProps<T extends string> = {
  options: readonly SegmentedTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  idPrefix?: string;
  className?: string;
};

/** 1차 뷰 전환용 공통 세그먼트 탭 컨트롤. */
export default function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  idPrefix,
  className,
}: SegmentedTabsProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      style={
        options.length !== 2
          ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
          : undefined
      }
      className={cn(
        "border-border-default bg-bg-surface-subtitle inline-grid w-full max-w-xs grid-cols-2 rounded-xl border p-1",
        className,
      )}
    >
      {options.map((option) => {
        const isSelected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="tab"
            id={idPrefix ? `${idPrefix}-tab-${option.id}` : undefined}
            aria-selected={isSelected}
            aria-controls={
              idPrefix ? `${idPrefix}-panel-${option.id}` : undefined
            }
            onClick={() => onChange(option.id)}
            className={cn(
              "typo-label-md focus-visible:ring-ring/50 inline-flex cursor-pointer items-center justify-center rounded-lg px-3 py-1.5 whitespace-nowrap transition-colors outline-none focus-visible:ring-2",
              isSelected
                ? "bg-bg-surface text-text-primary elevation-inset"
                : "text-text-secondary hover:text-text-primary",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
