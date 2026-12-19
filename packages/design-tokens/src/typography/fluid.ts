/** Fluid value that scales smoothly between two viewport widths (no breakpoint jumps). */
export function fluid(minPx: number, maxPx: number, minVw = 360, maxVw = 1440): string {
  const slope = ((maxPx - minPx) / (maxVw - minVw)) * 100;
  const intercept = (minPx - (slope * minVw) / 100) / 16;
  return `clamp(${minPx / 16}rem, ${intercept.toFixed(4)}rem + ${slope.toFixed(4)}vw, ${maxPx / 16}rem)`;
}

export const fluidType = {
  xs: fluid(12, 14),
  sm: fluid(14, 16),
  base: fluid(16, 18),
  lg: fluid(18, 22),
  xl: fluid(22, 30),
  '2xl': fluid(28, 42),
  '3xl': fluid(34, 56),
  '4xl': fluid(40, 76),
} as const;

export const fluidSpace = {
  xs: fluid(4, 8),
  sm: fluid(8, 12),
  md: fluid(16, 24),
  lg: fluid(24, 48),
  xl: fluid(40, 80),
  '2xl': fluid(64, 128),
} as const;

export const breakpoints = { tablet: 1024, mobile: 640 } as const;
