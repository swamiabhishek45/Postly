/* eslint-disable @next/next/no-img-element -- slides are exported to images, so they use plain <img>. */
import { forwardRef, type CSSProperties } from "react";
import { fitFontSize } from "@/lib/carousel/split";
import { FONT_STACKS, THEMES, type CarouselTheme } from "@/lib/carousel/themes";
import { SLIDE_HEIGHT, SLIDE_WIDTH, type CarouselDesign, type CarouselSlide } from "@/lib/carousel/types";

const PAD = 96;
const BODY_FONT = FONT_STACKS.sans;

function decoration(theme: CarouselTheme): CSSProperties {
  const line = theme.dark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)";
  if (theme.decoration === "grid") {
    return {
      backgroundImage: `linear-gradient(${line} 2px, transparent 2px), linear-gradient(90deg, ${line} 2px, transparent 2px)`,
      backgroundSize: "72px 72px",
    };
  }
  if (theme.decoration === "dots") {
    return { backgroundImage: `radial-gradient(${theme.dark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.1)"} 3px, transparent 3px)`, backgroundSize: "48px 48px" };
  }
  return {};
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "•"
  );
}

function Avatar({ src, name, size, theme }: { src: string | null; name: string; size: number; theme: CarouselTheme }) {
  const style: CSSProperties = { width: size, height: size, borderRadius: "9999px", flexShrink: 0, objectFit: "cover" };
  if (src) return <img src={src} alt="" style={style} crossOrigin="anonymous" />;
  return (
    <div
      style={{
        ...style,
        background: theme.accent,
        color: theme.onAccent,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.38,
        fontWeight: 700,
        fontFamily: BODY_FONT,
      }}
    >
      {initials(name)}
    </div>
  );
}

export interface SlideProps {
  slide: CarouselSlide;
  index: number;
  total: number;
  design: CarouselDesign;
  avatarSrc: string | null;
}

/** One carousel slide at full export size (1080 × 1350). Scale it with <ScaledSlide> for previews. */
export const Slide = forwardRef<HTMLDivElement, SlideProps>(function Slide({ slide, index, total, design, avatarSrc }, ref) {
  const theme = THEMES[design.theme];
  const heading = FONT_STACKS[theme.headingFont];
  const isOutro = slide.layout === "outro";
  const showFooter = design.showSignature && !isOutro;
  const centered = slide.layout === "cover" || slide.layout === "stat" || slide.layout === "quote" || isOutro;

  const headingStyle = (size: number): CSSProperties => ({
    fontFamily: heading,
    fontSize: size,
    lineHeight: 1.08,
    fontWeight: theme.headingFont === "serif" ? 600 : 700,
    letterSpacing: theme.headingFont === "mono" ? "-0.02em" : "-0.025em",
    margin: 0,
    overflowWrap: "anywhere",
  });
  const bodyStyle = (size: number): CSSProperties => ({
    fontFamily: BODY_FONT,
    fontSize: size,
    lineHeight: 1.38,
    color: theme.muted,
    margin: 0,
    overflowWrap: "anywhere",
    whiteSpace: "pre-wrap",
  });
  const eyebrow = slide.eyebrow.trim() ? (
    <p
      style={{
        fontFamily: BODY_FONT,
        fontSize: 28,
        fontWeight: 700,
        letterSpacing: "0.14em",
        textTransform: "uppercase",
        color: theme.accent,
        margin: 0,
      }}
    >
      {slide.eyebrow}
    </p>
  ) : null;

  let content: React.ReactNode;
  switch (slide.layout) {
    case "cover":
      content = (
        <>
          {eyebrow}
          <h2 style={headingStyle(fitFontSize(slide.title, 96, 58, 48))}>{slide.title || "Your hook goes here"}</h2>
          {slide.body ? <p style={bodyStyle(fitFontSize(slide.body, 40, 30, 110))}>{slide.body}</p> : null}
        </>
      );
      break;
    case "list":
      content = (
        <>
          {eyebrow}
          {slide.title ? <h2 style={headingStyle(fitFontSize(slide.title, 64, 44, 50))}>{slide.title}</h2> : null}
          <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 22 }}>
            {slide.items
              .filter((item) => item.trim())
              .map((item, i) => (
                <li
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 28,
                    background: theme.surface,
                    borderRadius: 28,
                    padding: "26px 30px",
                    fontFamily: BODY_FONT,
                    fontSize: fitFontSize(item, 38, 30, 60),
                    lineHeight: 1.3,
                    color: theme.text,
                    overflowWrap: "anywhere",
                  }}
                >
                  <span
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 9999,
                      background: theme.accent,
                      color: theme.onAccent,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 30,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {i + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
          </ol>
        </>
      );
      break;
    case "quote":
      content = (
        <>
          <span style={{ fontFamily: FONT_STACKS.serif, fontSize: 240, lineHeight: 0.6, color: theme.accent, height: 110 }} aria-hidden>
            &ldquo;
          </span>
          <h2 style={{ ...headingStyle(fitFontSize(slide.title, 66, 42, 80)), fontStyle: theme.headingFont === "serif" ? "italic" : "normal" }}>
            {slide.title || "A line worth repeating"}
          </h2>
          {slide.body ? <p style={{ ...bodyStyle(34), fontWeight: 600 }}>{slide.body}</p> : null}
        </>
      );
      break;
    case "stat":
      content = (
        <>
          {eyebrow}
          <h2 style={{ ...headingStyle(fitFontSize(slide.title, 240, 120, 5)), color: theme.accent, lineHeight: 1 }}>{slide.title || "0"}</h2>
          {slide.body ? <p style={{ ...bodyStyle(fitFontSize(slide.body, 50, 34, 80)), color: theme.text }}>{slide.body}</p> : null}
        </>
      );
      break;
    case "outro":
      content = (
        <>
          {eyebrow}
          <h2 style={headingStyle(fitFontSize(slide.title, 78, 50, 50))}>{slide.title || "Thanks for reading"}</h2>
          {slide.body ? <p style={bodyStyle(fitFontSize(slide.body, 40, 30, 120))}>{slide.body}</p> : null}
          {design.showSignature ? (
            <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 24 }}>
              <Avatar src={avatarSrc} name={design.name} size={128} theme={theme} />
              <div style={{ fontFamily: BODY_FONT }}>
                <p style={{ margin: 0, fontSize: 40, fontWeight: 700, color: theme.text }}>{design.name || "Your name"}</p>
                {design.handle ? <p style={{ margin: 0, fontSize: 30, color: theme.muted }}>{design.handle}</p> : null}
              </div>
            </div>
          ) : null}
        </>
      );
      break;
    default:
      content = (
        <>
          <span style={{ fontFamily: FONT_STACKS.mono, fontSize: 36, fontWeight: 700, color: theme.accent }}>{String(index).padStart(2, "0")}</span>
          {eyebrow}
          {slide.title ? <h2 style={headingStyle(fitFontSize(slide.title, 72, 46, 60))}>{slide.title}</h2> : null}
          {slide.body ? <p style={bodyStyle(fitFontSize(slide.body, 42, 30, 170))}>{slide.body}</p> : null}
        </>
      );
  }

  return (
    <div
      ref={ref}
      style={{
        width: SLIDE_WIDTH,
        height: SLIDE_HEIGHT,
        position: "relative",
        overflow: "hidden",
        background: theme.background,
        color: theme.text,
        fontFamily: BODY_FONT,
        display: "flex",
        flexDirection: "column",
        boxSizing: "border-box",
      }}
    >
      <div style={{ position: "absolute", inset: 0, ...decoration(theme) }} />
      {theme.decoration === "corner" ? (
        <div
          style={{
            position: "absolute",
            width: 620,
            height: 620,
            right: -220,
            top: -220,
            borderRadius: 9999,
            background: theme.accent,
            opacity: 0.12,
          }}
        />
      ) : null}
      {theme.decoration === "bar" ? <div style={{ position: "absolute", left: PAD, top: 72, width: 120, height: 14, borderRadius: 8, background: theme.accent }} /> : null}

      <div
        style={{
          position: "relative",
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: centered ? "center" : "flex-start",
          gap: 36,
          padding: `${centered ? PAD : 170}px ${PAD}px ${PAD}px`,
          minHeight: 0,
        }}
      >
        {content}
      </div>

      {showFooter || design.showNumbers || slide.layout === "cover" ? (
        <div
          style={{
            position: "relative",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
            padding: `0 ${PAD}px 72px`,
            fontFamily: BODY_FONT,
          }}
        >
          {showFooter ? (
            <div style={{ display: "flex", alignItems: "center", gap: 20, minWidth: 0 }}>
              <Avatar src={avatarSrc} name={design.name} size={72} theme={theme} />
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 28, fontWeight: 700, color: theme.text, whiteSpace: "nowrap" }}>{design.name || "Your name"}</p>
                {design.handle ? <p style={{ margin: 0, fontSize: 24, color: theme.muted, whiteSpace: "nowrap" }}>{design.handle}</p> : null}
              </div>
            </div>
          ) : (
            <span />
          )}
          {slide.layout === "cover" && total > 1 ? (
            <span
              style={{
                background: theme.accent,
                color: theme.onAccent,
                borderRadius: 9999,
                padding: "16px 30px",
                fontSize: 28,
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
            >
              Swipe &rarr;
            </span>
          ) : design.showNumbers ? (
            <span style={{ fontSize: 28, fontWeight: 600, color: theme.muted, fontVariantNumeric: "tabular-nums" }}>
              {index + 1}/{total}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
});

/** A slide scaled to `width` CSS pixels, for on-screen previews and thumbnails. */
export function ScaledSlide({ width, ...props }: SlideProps & { width: number }) {
  const scale = width / SLIDE_WIDTH;
  return (
    <div style={{ width, height: SLIDE_HEIGHT * scale, overflow: "hidden", position: "relative" }}>
      <div style={{ width: SLIDE_WIDTH, height: SLIDE_HEIGHT, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <Slide {...props} />
      </div>
    </div>
  );
}
