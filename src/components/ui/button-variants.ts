import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md typo-label-md transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive:
          "text-text-primary bg-transparent hover:text-accent-red focus-visible:text-accent-red",
        outline:
          "border border-border-default bg-bg-surface rounded-xl shadow-xs hover:bg-bg-surface-hover typo-label-sm text-text-primary bg-transparent",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:
          "hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
        link: "text-primary underline-offset-4 hover:underline",
        authPrimary:
          "w-full rounded-full btn-primary py-2 typo-label-sm font-medium",
        authText:
          "h-auto p-0 bg-transparent text-text-primary hover:bg-transparent hover:underline typo-label-sm",
        oauthGoogle:
          "w-full h-10 rounded-xl border border-brand-google-border bg-brand-google-bg flex items-center justify-center gap-2",
        oauthKakao:
          "w-full h-10 rounded-xl bg-brand-kakao-bg flex items-center justify-center gap-2",
        iconRound: "rounded-full text-text-primary",
        iconGhost: "bg-transparent hover:bg-bg-surface-hover",
        dateTrigger:
          "h-10 w-full justify-between bg-bg-surface px-3 typo-body-sm font-normal hover:bg-bg-surface-hover",
        dialogCancel:
          "min-w-28 border border-border-default rounded-xl bg-bg-surface text-text-primary shadow-none hover:bg-bg-surface-hover",
        dialogDanger:
          "min-w-28 border border-border-default rounded-xl bg-accent-red/65 text-white shadow-none hover:bg-accent-red/75",
        dialogPositive:
          "min-w-28 border border-border-default rounded-xl bg-accent-green/65 text-white shadow-none hover:bg-accent-green/75",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
