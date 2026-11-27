import type { ExpressionSpecification } from "mapbox-gl";

import type { FleetVehicleStatus } from "../model";
import { FLEET_STATUS_CONFIG } from "../model";

/*
 * The map pin (Figma 5184:88866): a 36px circle with a 2px white ring — blue
 * while the engine runs, grey when it is off — a 20px white glyph, and a 16px
 * status dot over its top-right edge. Every pin is drawn ONCE per look onto a
 * canvas and handed to Mapbox as an image, so the whole fleet is one symbol
 * layer on the GPU instead of a DOM node per unit.
 */

const PREFIX = "fleet-pin";

/** The image id a pin needs; the theme is part of it so a switch redraws every look. */
export const fleetPinImageId = (theme: string, engineOn: boolean, status: FleetVehicleStatus) =>
  `${PREFIX}:${theme}:${engineOn ? "on" : "off"}:${status}`;

/** The same id as a Mapbox expression over a feature's `engine` / `status`. */
export const fleetPinImageExpression = (theme: string): ExpressionSpecification => [
  "concat",
  `${PREFIX}:${theme}:`,
  ["get", "engine"],
  ":",
  ["get", "status"],
];

interface PinLook {
  engineOn: boolean;
  status: FleetVehicleStatus;
}

export const parseFleetPinImageId = (id: string): PinLook | null => {
  const [prefix, , engine, status] = id.split(":");
  if (prefix !== PREFIX || !status || !(status in FLEET_STATUS_CONFIG)) return null;
  if (engine !== "on" && engine !== "off") return null;
  return { engineOn: engine === "on", status: status as FleetVehicleStatus };
};

/** Untitled UI `truck-01` on its 20px grid, 1.5px stroke (Figma 5184:88864). */
const TRUCK_GLYPH =
  "M11.6667 5.83333H13.6144C13.8182 5.83333 13.9201 5.83333 14.016 5.85636C14.1011 5.87677 14.1823 5.91044 14.2569 5.95613C14.341 6.00767 14.4131 6.07973 14.5572 6.22386L17.9428 9.60948C18.0869 9.7536 18.159 9.82566 18.2105 9.90976C18.2562 9.98432 18.2899 10.0656 18.3103 10.1506C18.3333 10.2465 18.3333 10.3485 18.3333 10.5523V12.9167C18.3333 13.305 18.3333 13.4991 18.2699 13.6522C18.1853 13.8564 18.0231 14.0187 17.8189 14.1032C17.6658 14.1667 17.4716 14.1667 17.0833 14.1667M12.9167 14.1667H11.6667M11.6667 14.1667V6C11.6667 5.06658 11.6667 4.59987 11.485 4.24335C11.3252 3.92975 11.0703 3.67478 10.7567 3.51499C10.4001 3.33333 9.93342 3.33333 9 3.33333H4.33333C3.39991 3.33333 2.9332 3.33333 2.57668 3.51499C2.26308 3.67478 2.00811 3.92975 1.84832 4.24335C1.66667 4.59987 1.66667 5.06658 1.66667 6V12.5C1.66667 13.4205 2.41286 14.1667 3.33333 14.1667M11.6667 14.1667H8.33333M8.33333 14.1667C8.33333 15.5474 7.21404 16.6667 5.83333 16.6667C4.45262 16.6667 3.33333 15.5474 3.33333 14.1667M8.33333 14.1667C8.33333 12.786 7.21404 11.6667 5.83333 11.6667C4.45262 11.6667 3.33333 12.786 3.33333 14.1667M17.0833 14.5833C17.0833 15.7339 16.1506 16.6667 15 16.6667C13.8494 16.6667 12.9167 15.7339 12.9167 14.5833C12.9167 13.4327 13.8494 12.5 15 12.5C16.1506 12.5 17.0833 13.4327 17.0833 14.5833Z";

/*
 * Geometry in CSS pixels. The canvas is a 40px square: the pin sits 4px down
 * so the dot (left 23, top −4 in Figma) fits inside. Its centre is therefore
 * 2px left of and 2px below the image's — `FLEET_PIN_ICON_OFFSET` puts the
 * pin's centre, not the image's, on the coordinate.
 */
const CANVAS = 40;
const PIN = { cx: 18, cy: 22, r: 18, ring: 2 };
const GLYPH = { x: 8, y: 12 };
const DOT = { cx: 31, cy: 8, r: 8, ring: 2 };
const PIXEL_RATIO = 2;

export const FLEET_PIN_ICON_OFFSET: [number, number] = [2, -2];

/** Figma `staticwhite` — the ring and the glyph stay white in both themes. */
const white = "white";

const cssColor = (styles: CSSStyleDeclaration, variable: string) =>
  styles.getPropertyValue(variable).trim() || "currentColor";

const circle = (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, fill: string) => {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
};

/**
 * Draws one pin look with the CURRENT theme's tokens — read off the document,
 * so dark mode and any token change reach the map without a hex in code.
 */
export const drawFleetPin = ({ engineOn, status }: PinLook): ImageData | null => {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS * PIXEL_RATIO;
  canvas.height = CANVAS * PIXEL_RATIO;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);

  const styles = getComputedStyle(document.documentElement);

  circle(ctx, PIN.cx, PIN.cy, PIN.r, white);
  circle(
    ctx,
    PIN.cx,
    PIN.cy,
    PIN.r - PIN.ring,
    cssColor(styles, engineOn ? "--primary" : "--label-tertiary"),
  );

  ctx.save();
  ctx.translate(GLYPH.x, GLYPH.y);
  ctx.strokeStyle = white;
  ctx.lineWidth = 1.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke(new Path2D(TRUCK_GLYPH));
  ctx.restore();

  circle(ctx, DOT.cx, DOT.cy, DOT.r, cssColor(styles, "--line"));
  circle(
    ctx,
    DOT.cx,
    DOT.cy,
    DOT.r - DOT.ring,
    cssColor(styles, FLEET_STATUS_CONFIG[status].colorVar),
  );

  return ctx.getImageData(0, 0, canvas.width, canvas.height);
};

export const FLEET_PIN_PIXEL_RATIO = PIXEL_RATIO;
