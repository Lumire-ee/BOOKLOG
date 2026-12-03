import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const inputVariants = cva(
  "file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground text-base leading-relaxed font-normal [@media(hover:hover)_and_(pointer:fine)]:text-sm [@media(hover:hover)_and_(pointer:fine)]:leading-relaxed text-text-primary h-9 w-full min-w-0 px-3 py-1 transition-[background-color,border-color,color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "rounded-md bg-bg-surface border border-input hover:border-border-interactive focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-2 focus-visible:elevation-focus",
        interactiveRow:
          "rounded-md border-0 bg-transparent hover:bg-bg-surface-hover focus-visible:bg-bg-surface-hover",
        unstyled: "border-0 bg-transparent shadow-none focus-visible:ring-0",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Input({
  className,
  type,
  variant,
  ...props
}: React.ComponentProps<"input"> & VariantProps<typeof inputVariants>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        inputVariants({ variant }),
        "aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
