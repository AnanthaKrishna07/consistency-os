import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[#29D5F2]/15 text-[#29D5F2]",
        secondary:
          "border-transparent bg-[#1E2630] text-[#A0ADB8]",
        destructive:
          "border-transparent bg-[#EF4444]/15 text-[#EF4444]",
        success:
          "border-transparent bg-[#37D99A]/15 text-[#37D99A]",
        warning:
          "border-transparent bg-[#F5A623]/15 text-[#F5A623]",
        outline:
          "border-[#1E2630] text-[#A0ADB8]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
