import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "placeholder:text-muted-foreground aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive text-text-primary hover:bg-bg-surface-hover/50 focus-visible:bg-bg-surface-hover/60 focus-visible:border-ring focus-visible:ring-ring/50 flex field-sizing-content min-h-16 w-full rounded-md border-0 bg-transparent px-3 py-2 text-base leading-relaxed font-normal shadow-none transition-colors outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 [@media(hover:hover)_and_(pointer:fine)]:text-sm [@media(hover:hover)_and_(pointer:fine)]:leading-relaxed",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
