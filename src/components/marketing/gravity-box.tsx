"use client";

import GravityLetters from "@/components/ui/gravity-letters";

/** Anything that should keep its own click instead of dropping a letter. */
const INTERACTIVE = "a, button, input, select, textarea, [role='button'], [data-no-drop]";

/**
 * A box that drops letters wherever you press inside it (hold to pour). The
 * letters pile up behind the box's content, which needs `relative z-10`.
 */
export function GravityBox({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <GravityLetters
      type="letters"
      size={34}
      color="rgba(255,255,255,0.85)"
      gravity={1100}
      maxGlyphs={90}
      // Tilt asks iPhones for motion-sensor permission on the first tap; not here.
      deviceTilt={false}
      className={className}
      onPointerDown={(event) => {
        // Pressing a link, button or sticker keeps its normal click. The component
        // skips prevented events, so it won't capture the pointer and swallow the click.
        if ((event.target as Element).closest(INTERACTIVE)) event.preventDefault();
      }}
    >
      {children}
    </GravityLetters>
  );
}
