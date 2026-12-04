import * as React from "react";
import { cn } from "@/lib/utils";

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>;

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[96px] w-full rounded-lg border border-[#1E2630] bg-[#11151B] px-3 py-2 text-sm text-[#E2E8F0] placeholder:text-[#4A5568] transition-colors",
          "focus-visible:outline-none focus-visible:border-[#29D5F2] focus-visible:ring-1 focus-visible:ring-[#29D5F2]",
          "disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Textarea.displayName = "Textarea";

export { Textarea };
