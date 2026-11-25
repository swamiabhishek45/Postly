import { cn } from "@/lib/utils";

export const APP_NAME = "Apptics";

/** The pen-and-lines drawing, in a 24 × 24 box. Shared by the logo mark and the favicon (src/app/icon.svg). */
const PEN_MARK = (
  <>
    {/* Lines of a post, getting shorter as the pen writes */}
    <path d="M4.5 7.5h9M4.5 11.5h7M4.5 15.5h4" strokeWidth="2.2" opacity="0.92" />
    {/* The line being written, ending at the nib */}
    <path d="M4.5 19h5.2" strokeWidth="1.8" />
    {/* Pen: body, then the nib */}
    <path d="M13.9 14.05 19.5 5" strokeWidth="3.6" />
    <path d="M14.36 16.34 11.1 18.56 11.64 14.66Z" fill="currentColor" stroke="none" />
  </>
);

/** A pen writing lines of text: the app's own mark. */
export function PenMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0.3 -0.6 24 24" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {PEN_MARK}
    </svg>
  );
}

/** The app icon: the white pen mark on a blue gradient rounded square. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-[28%] bg-gradient-to-b from-[#4c9bff] to-[#1f5fe0] text-white shadow-sm ring-1 ring-inset ring-white/20 [&_svg]:size-[70%]",
        className,
      )}
      aria-hidden
    >
      <PenMark />
    </span>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="text-[17px] leading-none font-semibold tracking-tight lowercase">{APP_NAME}</span>
    </span>
  );
}
