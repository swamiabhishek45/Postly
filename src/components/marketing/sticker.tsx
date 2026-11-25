import { cn } from "@/lib/utils";

const SIZES = {
  xs: { box: "size-6 border-2 rounded-[30%]", icon: "size-3.5" },
  sm: { box: "size-10 border-[3px] rounded-[30%]", icon: "size-5" },
  md: { box: "size-14 border-[3px] rounded-[30%]", icon: "size-7" },
  lg: { box: "size-20 border-[3px] rounded-[30%]", icon: "size-10" },
  fill: { box: "size-full border-[3px] rounded-[30%]", icon: "size-1/2" },
} as const;

/** A die-cut "sticker": an icon on a thick white border with a soft shadow, slightly tilted. */
export function Sticker({
  icon: Icon,
  color,
  rotate = 0,
  size = "md",
  className,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  color: string;
  rotate?: number;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      style={{ transform: rotate ? `rotate(${rotate}deg)` : undefined, background: color }}
      className={cn(
        "inline-flex items-center justify-center border-white text-white shadow-[0_6px_16px_-4px_rgba(0,0,0,0.25)] transition-transform duration-200 ease-out",
        SIZES[size].box,
        className,
      )}
    >
      <Icon className={SIZES[size].icon} strokeWidth={2.25} />
    </span>
  );
}
