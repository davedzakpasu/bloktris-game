import { BOARD_SIZE } from '../../../constants';

/**
 * The home scene's camera. The board lies flat (x right, y towards the
 * viewer, z up, all in cells) and turns around its centre; phones have no
 * real 3D transforms in React Native, so points are projected by hand.
 */
export type Camera = {
  /** Tilt away from straight overhead, in radians. */
  pitch: number;
  /** Turn of the board on the table, in radians. */
  yaw: number;
  /** Size of a cell at the board's centre, in px. */
  unit: number;
  /** Where the board's centre is on screen. */
  cx: number;
  cy: number;
  /** Distance to the board's centre, in cells: smaller is more dramatic. */
  dist: number;
};

export type Pt = [number, number];
export type Projector = (x: number, y: number, z: number) => Pt;

const MID = BOARD_SIZE / 2;

export function projector(cam: Camera): Projector {
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);
  return (x, y, z) => {
    const px = x - MID;
    const py = y - MID;
    const sx = px * cosY - py * sinY;
    const sy = px * sinY + py * cosY;
    const scale = (cam.unit * cam.dist) / (cam.dist - (sy * sinP + z * cosP));
    return [cam.cx + sx * scale, cam.cy + (sy * cosP - z * sinP) * scale];
  };
}

/** Part of the way (0..1) from one camera to another. */
export function mixCamera(a: Camera, b: Camera, t: number): Camera {
  const m = (from: number, to: number) => from + (to - from) * t;
  return {
    pitch: m(a.pitch, b.pitch),
    yaw: m(a.yaw, b.yaw),
    unit: m(a.unit, b.unit),
    cx: m(a.cx, b.cx),
    cy: m(a.cy, b.cy),
    dist: m(a.dist, b.dist),
  };
}

export type Size = { width: number; height: number };

const MENU_ANGLE = { pitch: 0.86, yaw: -0.5, dist: 46 };

/** From this angle the board reaches about this far left, in cells. */
const REACH = 14.2;

/**
 * Menu beside the board (wide windows): the board fills the right side, clear
 * of the menu, whose right edge is at `menuRight`.
 */
export const besideMenu = (
  { width, height }: Size,
  menuRight: number,
): Camera => {
  const unit = Math.min(width * 0.0222, height * 0.042);
  return {
    ...MENU_ANGLE,
    unit,
    cx: Math.max(width * 0.69, menuRight + REACH * unit),
    cy: height * 0.51,
  };
};

/** Menu above and below (phones): the board fills the gap between them. */
export const betweenMenu = (
  { width }: Size,
  gap: { y: number; height: number },
): Camera => ({
  ...MENU_ANGLE,
  unit: Math.min(width / 21, gap.height / 18.5),
  cx: width / 2,
  cy: gap.y + gap.height * 0.45,
});

/** Nearly overhead, as in the match: where the camera goes on Play. */
export const overBoard = ({ width, height }: Size): Camera => ({
  pitch: 0.12,
  yaw: 0,
  unit: Math.min(width / 21.5, height / 26),
  cx: width / 2,
  cy: height / 2,
  dist: 60,
});
