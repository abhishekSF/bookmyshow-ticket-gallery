import { PERSON_FT, type DrawnHall } from "@/lib/scale";

/** Pixels per foot. Small screens use a smaller scale and scroll sideways. */
export function Person({ px }: { px: number }) {
  const h = PERSON_FT * px;
  return (
    <svg className="person" width={h * 0.42} height={h} viewBox="0 0 42 100" aria-hidden="true" focusable="false">
      <circle cx="21" cy="10" r="8" fill="currentColor" />
      <path d="M21 20v40M21 28 8 46M21 28l13 18M21 60 11 98M21 60l10 38" stroke="currentColor" strokeWidth="6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function ScaleWall({ drawn, px, label }: { drawn: DrawnHall; px: number; label: string }) {
  return (
    <div
      className="wall"
      style={{ width: drawn.widthFt * px, height: drawn.wallHeightFt * px }}
      role="img"
      aria-label={label}
    >
      <div className="picture" style={{ width: drawn.imageWidthFt * px, height: drawn.imageHeightFt * px }} />
      <Person px={px} />
    </div>
  );
}
