import { cn } from "@/lib/utils";

interface ExactaLogoProps {
  className?: string;
}

/**
 * Exacta diamond-C emblem rendered with mix-blend-screen so the black backdrop
 * blends seamlessly into dark slate or near-black surfaces.
 */
export function ExactaLogo({ className }: ExactaLogoProps) {
  return (
    <div
      className={cn(
        "relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg",
        className
      )}
    >
      <img
        src="/icons/exacta-logo.jpg"
        alt="Exacta logo"
        className="h-full w-full scale-[1.45] object-contain mix-blend-screen select-none"
      />
    </div>
  );
}
