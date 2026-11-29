import { PITCH_LENGTH, PITCH_WIDTH } from '@fc/shared';

// The simulation works in flat pitch metres. The renderer looks at the pitch
// from one touchline, slightly above: the far side is narrower and the depth
// is foreshortened. This is the only place that knows about the camera.

const CAMERA_DISTANCE = 170;
const FAR = CAMERA_DISTANCE + PITCH_WIDTH;

export interface Projection {
  /** Pitch metres (x along the length, y across, z up) to canvas pixels. */
  toScreen(x: number, y: number, z?: number): { x: number; y: number };
  /** Pixels per metre at depth y. */
  scaleAt(y: number): number;
}

export function makeProjection(viewW: number, viewH: number): Projection {
  const marginX = Math.max(8, Math.round(viewW * 0.03));
  const marginTop = Math.max(20, Math.round(viewH * 0.13));
  const marginBottom = Math.max(6, Math.round(viewH * 0.04));
  const nearWidth = viewW - marginX * 2;
  const f = (nearWidth * CAMERA_DISTANCE) / PITCH_LENGTH;
  const height = Math.min(viewH - marginTop - marginBottom, nearWidth * 0.54);
  const cameraHeight = height / (f * (1 / CAMERA_DISTANCE - 1 / FAR));
  const bottom = marginTop + height + Math.max(0, (viewH - marginTop - marginBottom - height) / 2);
  const originY = bottom - (f * cameraHeight) / CAMERA_DISTANCE;
  return {
    toScreen(x, y, z = 0) {
      const depth = CAMERA_DISTANCE + (PITCH_WIDTH - y);
      return {
        x: viewW / 2 + (f * (x - PITCH_LENGTH / 2)) / depth,
        y: originY + (f * (cameraHeight - z * 1.6)) / depth,
      };
    },
    scaleAt(y) {
      return f / (CAMERA_DISTANCE + (PITCH_WIDTH - y));
    },
  };
}
