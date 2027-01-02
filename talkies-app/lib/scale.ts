import type { HallSpec } from "./types";

export const PERSON_FT = 6;

export type DrawnHall = {
  widthFt: number;
  wallHeightFt: number;
  wallHeightBasis: "published" | "calculated" | "shape";
  /** The 2.20:1 picture, fitted inside the wall: full width on a taller wall, full height on a wider one. */
  imageWidthFt: number;
  imageHeightFt: number;
};

export function aspectOf(shape: string | null): number | null {
  if (!shape) return null;
  const [w, h] = shape.split(":").map(Number);
  return w && h ? w / h : null;
}

/**
 * Size of one published width. Returns null when the wall's height cannot be
 * known, because a guessed height would draw a guessed picture.
 */
export function drawHall(spec: HallSpec | null, widthFt: number, filmAspect: number): DrawnHall | null {
  if (!spec) return null;
  const aspect = aspectOf(spec.shape);
  let wallHeightFt: number;
  let wallHeightBasis: DrawnHall["wallHeightBasis"];

  // A published height belongs to the hall, so it holds for each claimed width.
  // A height calculated from one width does not carry over to a competing width.
  if (spec.height && (spec.height.basis === "published" || spec.widths.length === 1)) {
    wallHeightFt = spec.height.ft;
    wallHeightBasis = spec.height.basis;
  } else if (aspect) {
    wallHeightFt = widthFt / aspect;
    wallHeightBasis = "shape";
  } else {
    return null;
  }

  const imageWidthFt = Math.min(widthFt, wallHeightFt * filmAspect);
  return {
    widthFt,
    wallHeightFt,
    wallHeightBasis,
    imageWidthFt,
    imageHeightFt: imageWidthFt / filmAspect,
  };
}

export function filmAspect(ratio: string): number {
  const value = aspectOf(ratio);
  if (!value) throw new Error(`Bad aspect ratio: ${ratio}`);
  return value;
}

/** Square feet, rounded to the nearest foot. */
export function area(widthFt: number, heightFt: number): number {
  return Math.round(widthFt * heightFt);
}
