export interface IncandescentBulb {
  x: number;
  y: number;
  /** Independent baseline filament brightness (0.86..1.00) */
  b: number;
  /** 0 = standard warm tungsten glass, 1 = slightly warmer lower-voltage bulb */
  w: 0 | 1;
  /** Optional subtle asynchronous natural flicker / breathing class */
  cls?: string;
}

/** Shared geometry for the 36-bulb incandescent LIVE sign in TelemetryHeader and exported SVG plates. */
export const SIGN_X = 676;
export const SIGN_Y = 33;
export const SIGN_W = 444;
export const SIGN_H = 162;
export const BULB_ORIGIN_X = 704;
export const BULB_R = 11.3;

export const LIVE_BULBS: readonly IncandescentBulb[] = [
  // L (x = 0, 26, 52)
  { x: 0, y: 58, b: 0.99, w: 0 },
  { x: 0, y: 86, b: 0.91, w: 1, cls: "tungsten-breathe-2" },
  { x: 0, y: 114, b: 1.0, w: 0 },
  { x: 0, y: 142, b: 0.95, w: 0 },
  { x: 0, y: 170, b: 0.98, w: 0 },
  { x: 26, y: 170, b: 0.88, w: 1 },
  { x: 52, y: 170, b: 0.95, w: 0, cls: "tungsten-blink-c" },

  // I (serifed 3-wide: x = 104, 130, 156)
  { x: 104, y: 58, b: 0.93, w: 1 },
  { x: 130, y: 58, b: 1.0, w: 0, cls: "tungsten-breathe-1" },
  { x: 156, y: 58, b: 0.96, w: 0 },
  { x: 130, y: 86, b: 0.97, w: 0 },
  { x: 130, y: 114, b: 0.9, w: 1 },
  { x: 130, y: 142, b: 0.99, w: 0 },
  { x: 104, y: 170, b: 0.95, w: 0 },
  { x: 130, y: 170, b: 0.98, w: 0, cls: "tungsten-breathe-2" },
  { x: 156, y: 170, b: 0.89, w: 1 },

  // V (symmetrical taper: top x = 208..284, apex x = 246)
  { x: 208, y: 58, b: 0.97, w: 0 },
  { x: 208, y: 86, b: 0.92, w: 1 },
  { x: 221, y: 114, b: 0.99, w: 0, cls: "tungsten-breathe-1" },
  { x: 233, y: 142, b: 0.94, w: 0 },
  { x: 246, y: 170, b: 1.0, w: 0 },
  { x: 259, y: 142, b: 0.9, w: 1 },
  { x: 271, y: 114, b: 0.97, w: 0 },
  { x: 284, y: 86, b: 0.86, w: 1, cls: "tungsten-blink-a" },
  { x: 284, y: 58, b: 0.96, w: 0 },

  // E (x = 336, 362, 388)
  { x: 336, y: 58, b: 0.98, w: 0 },
  { x: 362, y: 58, b: 0.92, w: 1, cls: "tungsten-breathe-1" },
  { x: 388, y: 58, b: 0.99, w: 0, cls: "tungsten-blink-b" },
  { x: 336, y: 86, b: 0.95, w: 0 },
  { x: 336, y: 114, b: 1.0, w: 0 },
  { x: 362, y: 114, b: 0.94, w: 0 },
  { x: 384, y: 114, b: 0.88, w: 1 },
  { x: 336, y: 142, b: 0.96, w: 0 },
  { x: 336, y: 170, b: 0.99, w: 0, cls: "tungsten-breathe-2" },
  { x: 362, y: 170, b: 0.91, w: 1 },
  { x: 388, y: 170, b: 0.97, w: 0 },
];
