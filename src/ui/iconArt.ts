/**
 * The game's icon as shapes, shared by the loading bar (SVG) and the screen
 * wipe (canvas). Coordinates are those of docs/icon.svg: a 512 box, head
 * centred on ICON_CENTRE. Change the drawing there and here together.
 */
export const ICON_CENTRE = { x: 256, y: 244 };
/** Head width in icon units, sticker edge included. */
export const ICON_WIDTH = 420;
export const ICON_TILT = -6;

export const HEAD = "M92 74 H188 V126 H324 V74 H420 V182 H436 V400 H76 V182 H92 Z";
export const INK = "#1d1530";
export const FUR = "#ffb52e";
export const RAY_DARK = "#62e2f5";
export const RAY_LIGHT = "#8becfa";

/** Flat shapes on top of the head, back to front. */
export const FACE: readonly (readonly [d: string, fill: string])[] = [
  ["M86 340H426V390H86Z", "#e8871a"],
  ["M102 84H178V132H102ZM334 84H410V132H334Z", "#ffd23f"],
  ["M120 104H164V160H120ZM348 104H392V160H348Z", "#ff9db5"],
  ["M232 136H280V196H232ZM180 136H208V172H180ZM304 136H332V172H304Z", "#e8871a"],
  ["M180 292H332V390H180Z", "#fff8ea"],
  ["M232 292H280V320H232Z", "#d92a6b"],
  ["M206 342H290V326H308V358H206Z", INK],
];
export const EYE_WHITES = "M112 218H216V292H112ZM296 218H400V292H296Z";
/** Pupils looking right, as in the icon; shift them left by up to PUPIL_TRAVEL to look the other way. */
export const PUPILS = "M160 218H216V292H160ZM344 218H400V292H344Z";
export const GLINTS = "M192 238H208V254H192ZM376 238H392V254H376Z";
export const PUPIL_TRAVEL = 48;
/** Closed eyes: fur over the whites, with a slit at the bottom. */
export const LIDS = "M110 216H218V294H110ZM294 216H402V294H294Z";
export const LID_LINES = "M112 262H216V278H112ZM296 262H400V278H296Z";
export const BROWS = "M104 200H224V226H104ZM288 200H408V226H288Z";

/** Sun rays: RAYS light and RAYS dark wedges, turning slowly. Everything that shows rays uses the same angle. */
export const RAYS = 12;
export const RAY_STEP = 360 / RAYS;
export const RAY_PERIOD_MS = 5000;
/** Current rotation in degrees. The pattern repeats every RAY_STEP. */
export const rayAngle = (now: number) => ((now % RAY_PERIOD_MS) / RAY_PERIOD_MS) * RAY_STEP;
