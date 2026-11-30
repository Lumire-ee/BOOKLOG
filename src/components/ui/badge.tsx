import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";

import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-full border border-transparent px-2 py-0.5 text-xs font-medium w-fit whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary:
          "bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90",
        to_read:
          "bg-accent-indigo/18 text-[color-mix(in_srgb,var(--color-accent-indigo)_72%,black)] dark:bg-accent-indigo/25 dark:text-[color-mix(in_srgb,var(--color-accent-indigo)_45%,white)] [&>svg]:text-current hover:bg-accent-indigo/24 dark:hover:bg-accent-indigo/32",
        reading:
          "bg-accent-blue/18 text-[color-mix(in_srgb,var(--color-accent-blue)_68%,black)] dark:bg-accent-blue/25 dark:text-[color-mix(in_srgb,var(--color-accent-blue)_45%,white)] [&>svg]:text-current hover:bg-accent-blue/24 dark:hover:bg-accent-blue/32",
        completed:
          "bg-accent-green/18 text-[color-mix(in_srgb,var(--color-accent-green)_58%,black)] dark:bg-accent-green/25 dark:text-[color-mix(in_srgb,var(--color-accent-green)_45%,white)] [&>svg]:text-current hover:bg-accent-green/24 dark:hover:bg-accent-green/32",
        quit: "bg-accent-orange/18 text-[color-mix(in_srgb,var(--color-accent-orange)_62%,black)] dark:bg-accent-orange/25 dark:text-[color-mix(in_srgb,var(--color-accent-orange)_45%,white)] [&>svg]:text-current hover:bg-accent-orange/24 dark:hover:bg-accent-orange/32",
        destructive:
          "bg-destructive text-white [a&]:hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60",
        outline:
          "border-border text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        ghost: "[a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        link: "text-primary underline-offset-4 [a&]:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span";

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge };

