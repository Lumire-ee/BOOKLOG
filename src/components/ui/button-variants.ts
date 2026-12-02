import { cva } from "class-variance-authority";

export const buttonVariants = cva(
  "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md typo-label-md transition-[color,background-color,border-color,box-shadow,opacity] duration-150 active:opacity-80 focus-visible:elevation-focus disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground elevation-inset hover:bg-action-primary-hover",
        destructive:
          "text-text-primary bg-transparent hover:text-accent-red focus-visible:text-accent-red",
        outline:
          "border border-border-interactive bg-transparent text-text-primary hover:bg-bg-surface-hover typo-label-sm",
        secondary:
          "bg-secondary text-secondary-foreground hover:bg-bg-surface-active",
        ghost:
          "hover:bg-bg-surface-hover hover:text-text-primary",
        link: "text-text-primary underline-offset-4 decoration-border-interactive hover:underline",
        authPrimary:
          "w-full rounded-md btn-primary py-2 typo-label-sm font-medium",
        authText:
          "h-auto p-0 bg-transparent text-text-primary hover:bg-transparent hover:underline typo-label-sm",
        oauthGoogle:
          "w-full h-10 rounded-md border border-brand-google-border bg-brand-google-bg flex items-center justify-center gap-2 hover:brightness-95 active:brightness-90",
        oauthKakao:
          "w-full h-10 rounded-md bg-brand-kakao-bg flex items-center justify-center gap-2 hover:brightness-95 active:brightness-90",
        iconRound:
          "rounded-full text-text-primary hover:bg-bg-surface-hover active:opacity-80",
        iconGhost: "rounded-md bg-transparent hover:bg-bg-surface-hover",
        dateTrigger:
          "h-10 w-full justify-between bg-transparent px-3 typo-body-sm font-normal hover:bg-bg-surface-hover focus-visible:bg-bg-surface-hover",
        dialogCancel:
          "min-w-28 rounded-md border border-border-interactive bg-transparent text-text-primary shadow-none hover:bg-bg-surface-hover",
        dialogDanger:
          "min-w-28 rounded-md border border-transparent bg-[#dc2626] text-white elevation-inset hover:bg-[#b91c1c]",
        dialogPositive:
          "min-w-28 rounded-md border border-transparent bg-[#15803d] text-white elevation-inset hover:bg-[#166534]",
      },
      size: {
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-10 px-6 has-[>svg]:px-4",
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
