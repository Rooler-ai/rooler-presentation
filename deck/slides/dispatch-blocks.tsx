"use client";
/**
 * Every day starts with a load — and any rule about the driver can stop it.
 * One scene: the load being created, then three attempts stacked one after
 * another, each zooming in on its error. HR and Safety are real 409s recorded
 * from the dev API (masked); the Fleet / no-PTI one is mocked in the app's
 * toast style (no such backend rule yet). Then routing → Save → back on the load
 * page (load 8812, recorded and filled in by scripts/fixups.mjs "The load, live"),
 * the trip sent from that page's own "Send to driver" dialog, and the driver's
 * navigator warning about the road.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { Fuel, Mail, MessageSquareText } from "lucide-react";
import { TgChat } from "@/deck/ui/tg-chat";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { FigmaPhone } from "@/deck/ui/figma-phone";
import { Scribble } from "@/deck/ui/scribble";
import { RiTelegramFill } from "@remixicon/react";
import { RileyBadge } from "@/shared/ui/icons/riley-logo";
import { MapVehicleMarker } from "@/shared/ui/vehicle-map-surface/map-vehicle-marker";
import { ClaudeLogo, GeminiLogo, OpenAILogo } from "./ai-logos";
import { Browser, img, Marks, P, S } from "./kit";

// beat 0: where a load can be created from, floating around the window
const ANYWHERE = [
  { key: "tg", x: -86, y: 150, logo: <RiTelegramFill className="bk-tg" />, riley: true, label: "Riley in Telegram" },
  { key: "gpt", x: 1010, y: 18, logo: <OpenAILogo />, label: "ChatGPT" },
  { key: "claude", x: 1010, y: 720, logo: <ClaudeLogo />, label: "Claude" },
  { key: "gemini", x: -70, y: 610, logo: <GeminiLogo />, label: "Gemini" },
];

const TRIP = img("/figma/screen-driver-trip.png"); // Figma Rooler-AI 7767:1792 — the trip in the driver app (screen only; the deck's phone frame goes around it)
const ROUTING = img("/figma/fuel-routing.png"); // two routing screens, 4096×1180; the left one at x=129, y=129, 1872 wide
const NAV = img("/figma/screen-driver-navigation.png"); // Figma — the driver app's navigator: low clearance ahead
/* Load 8812 on the load page — 1600×1000 page px at 2× (scripts/capture-pages.mjs, data from
   scripts/fixups.mjs "The load, live"). Page-px numbers below come from .recorder/boxes-load-*.json. */
const LIVE = P("load-live"); // the whole route (its low-clearance pin left out)
const LIVE_ALERT = P("load-live-alert"); // the whole route with the low clearance on it
const LIVE_ZOOM = P("load-live-zoom"); // the map wheeled in over Dallas
const LIVE_ZOOM_EMPTY = P("load-live-zoom-empty"); // …the same, without the truck (the slide drives it)
const ALERT_MAP = P("load-alert"); // wheeled in over Bloomington, the low clearance's card open
const ALERTS_TAB = P("load-alerts-tab"); // the Road alerts tab
const SEND = P("load-send"); // Send trip to driver — Mobile push
const SEND_TG_OFF = P("load-send-tg-off"); // …Telegram, the template's message, fuel stops off
const SEND_TG = P("load-send-tg"); // …Telegram, fuel stops on
// the map card on the load page — the camera eases onto it
const MAP = { x: 43, y: 205, z: 1.4545 };
// the Road alerts list, a light zoom
const TAB_CAM = { x: 38, y: 140, z: 1.44 }; // the list only: the info column on the right stays out of frame
const LIVE_H = Math.round(1000 * (1164 / 1600));
// targets (centres, page px)
const SEND_BTN = { x: 1064, y: 261, w: 146, h: 36 }; // Trip Details → Send to driver
const TG_TAB_PUSH = { x: 655, y: 327, w: 89, h: 28 }; // the dialog's Telegram tab (dialog on Mobile push)
const FUEL_SWITCH = { x: 1076, y: 546, w: 44, h: 24 }; // Send the fuel stops (dialog on Telegram)
const SEND_OK = { x: 1066, y: 887, w: 89, h: 36 }; // the dialog's Send (on Telegram)
const ALERTS_BTN = { x: 498, y: 197, w: 159, h: 36 }; // the Road alerts tab
const ALERT_PIN = { x: 611, y: 611 }; // the low-clearance pin on ALERT_MAP
const DROP_WIDE = { x: 671, y: 472 }; // the dropoff pin on the whole-route map (the low clearance sits under it)
const DROP_CAM = { x: DROP_WIDE.x - 300, y: DROP_WIDE.y - 210, z: 1.6 }; // the camera easing toward it
// the preview's text box on the Telegram dialog: first line at y 263, 20 px a line
const PREVIEW = { x: 490, y: 252, w: 620, h: 196, top: 263, line: 20, lines: 10 };
/* The truck's drive on LIVE_ZOOM_EMPTY: the saved route itself — the fixture's line runs through
   QuikTrip #1935 and back onto I-635 (scripts/fixups.mjs, scripts/data/load8812-fuel-detour.json),
   so the app draws it in its own blue — from the truck to a little past where it rejoins. Projected
   with the map's Web Mercator scale from the truck box in .recorder/boxes-load-live-zoom-empty.json
   (the fuel and pickup pins land within 0.7 px). Page px; point AT_PUMP is the station. */
const DRIVE: [number, number][] = [[572,484],[572.8,488.8],[573.8,493.3],[575,497.4],[575.8,502.3],[575.8,506.9],[575.9,511.2],[575.9,518.5],[576.4,522.5],[579.6,525.4],[578.9,529.9],[578.4,534.1],[577.8,538.6],[577.7,544.2],[577.6,549.7],[577.5,555.2],[577.6,560.9],[577.6,566.5],[577.4,571.4],[577.5,575.8],[577.6,580.8],[577.6,585.1],[577.4,590.5],[577,596],[576.9,600.4],[578,604.9],[581.1,609.9],[583,613.8],[585.2,618.3],[587.8,622],[592,626.6],[595.3,630.2],[599.4,634.7],[607.3,643.6],[610.1,647.3],[612.5,653.1],[614.1,657.4],[616.1,663.3],[617,668.2],[617.1,672.9],[613.3,674.9],[609.8,678.3],[606.2,681.9],[602.4,685.5],[599.6,689],[598.3,692],[595.5,685.4],[588.5,680.4],[585,677.9],[580.6,675.7],[576.3,673.4],[572.7,671.4],[569.1,669.3],[565.7,664.9],[562.9,661.2],[559.6,656.7],[557.3,653.3],[558.1,648.9],[559.8,644.3],[565.1,634.6],[567.5,630.2],[569.8,626.1],[571.7,621.7],[574.5,614.2],[576.2,610],[577.6,605.7],[578.3,601.2],[578.5,597.2],[578.5,592],[578.4,584.5],[578.4,580.1],[578.4,574],[578.3,566.1],[578.4,558.7],[578.4,554.6],[578.4,549.7],[578.4,542.7],[578.5,538.5],[579,534.2],[580.3,529.8],[582.6,526.4],[587,523.8],[591.7,522.9],[596.4,521.7],[601.9,520.3],[606.5,518.9],[610.8,517.6],[614.7,516.5],[624.5,513.8],[628.4,512.6],[635.2,510.4]];
const AT_PUMP = 45;
const pathLen = (pts: [number, number][]) => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0), 0);
const DRIVE_LEN = pathLen(DRIVE);
const AT_FUEL = pathLen(DRIVE.slice(0, AT_PUMP + 1)) / DRIVE_LEN; // the share of the drive that ends at the pump
/** Drive time → share of the path: ease to the station, a stop at the pump, ease back onto the route. */
const driveAt = (t: number) => {
  const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
  if (t < 0.5) return ease(t / 0.5) * AT_FUEL;
  if (t < 0.6) return AT_FUEL;
  return AT_FUEL + ease((t - 0.6) / 0.4) * (1 - AT_FUEL);
};
/** The part of the drive already behind the truck at fraction t (for the app's light-blue "driven" trail). */
// from the pickup pin down to where the drive starts — already behind the truck (traced off the capture)
const DRIVEN_BEFORE: [number, number][] = [[561, 440], [564.5, 444], [566, 448], [567.3, 454], [568.5, 458], [569.5, 464], [570.3, 470], [571, 476], [572, 484]];
function driven(t: number): [number, number][] {
  let left = Math.max(0, Math.min(1, t)) * DRIVE_LEN;
  const out: [number, number][] = [...DRIVEN_BEFORE];
  for (let i = 1; i < DRIVE.length; i++) {
    const [ax, ay] = DRIVE[i - 1]!;
    const [bx, by] = DRIVE[i]!;
    const seg = Math.hypot(bx - ax, by - ay);
    if (left <= seg) { const f = seg ? left / seg : 0; out.push([ax + (bx - ax) * f, ay + (by - ay) * f]); return out; }
    out.push([bx, by]);
    left -= seg;
  }
  return out;
}
/** Where the truck is at fraction t of the drive, and which way it points (degrees from north, screen space). */
function along(t: number): { x: number; y: number; heading: number } {
  let left = Math.max(0, Math.min(1, t)) * DRIVE_LEN;
  for (let i = 1; i < DRIVE.length; i++) {
    const [ax, ay] = DRIVE[i - 1]!;
    const [bx, by] = DRIVE[i]!;
    const seg = Math.hypot(bx - ax, by - ay);
    const heading = (Math.atan2(bx - ax, -(by - ay)) * 180) / Math.PI;
    if (left <= seg || i === DRIVE.length - 1) {
      const f = seg ? Math.min(1, left / seg) : 0;
      return { x: ax + (bx - ax) * f, y: ay + (by - ay) * f, heading };
    }
    left -= seg;
  }
  return { x: DRIVE[0]![0], y: DRIVE[0]![1], heading: 170 };
}

const W = 1164;
const H = 790;
const K = W / 1600; // page px → window px
const CREATE = { x: 1215, y: 574 }; // the Create load button's lower-right part, so its label shows
const ZOOM = { x: 440, y: 200, w: 1150 }; // the toast, with the Driver field and Create load still in view

type Shot = { img: string; step: string; toast?: string };
const SHOTS: Shot[] = [
  { img: S("create-form"), step: "Every day starts with a load" },
  { img: S("create-hr"), step: "HR — still on leave: blocked" },
  { img: S("create-safety"), step: "Safety — no road test: blocked" },
  { img: S("create-safety"), step: "Fleet — no pre-trip yet: blocked", toast: "Ivan Powell hasn't sent today's pre-trip inspection. Ask the driver to send the PTI from the app before assigning loads." },
];

// the Create load button on the capture (page px)
const BTN = { x: 1104, y: 542, w: 120, h: 36 };


/** The load page in the window: captures stacked and cross-faded, a camera, a press mark, and overlays in page px. */
type Live = { layers: { src: string; on: boolean }[]; cam?: typeof MAP | null; press?: { x: number; y: number; w: number; h: number } | null; slowCam?: boolean; children?: ReactNode };

function Window({ shot, zoomed, depth, pressed, routing, route = 0, live, away }: { shot: Shot; zoomed: boolean; depth: number; pressed?: boolean; routing?: boolean; route?: number; live?: Live; away?: boolean }) {
  const z = 1600 / ZOOM.w;
  const cam = zoomed ? `translate(${-ZOOM.x * K * z}px, ${-ZOOM.y * K * z}px) scale(${z})` : "none";
  const liveCam = live?.cam ? `translate(${-live.cam.x * K * live.cam.z}px, ${-live.cam.y * K * live.cam.z}px) scale(${live.cam.z})` : "none";
  return (
    <div className="bk-win" style={{ transform: away ? "translateY(24px) scale(.96)" : `translate(${-depth * 46}px, ${-depth * 40}px) scale(${1 - depth * 0.05})`, zIndex: 10 - depth, opacity: away || depth > 2 ? 0 : 1, filter: away ? "blur(8px)" : "none", transition: "opacity 1.3s ease .35s, transform 1.6s cubic-bezier(.22,1,.36,1) .35s, filter 1.3s ease .35s" }}>
      {/* the window is as tall as the screen it shows: the routing screen, the load page (1000 page px), the create form */}
      <Browser width={W} height={routing ? Math.round(920 * RZ) : live ? LIVE_H : H}>
        <div className="bk-view" style={routing ? { height: Math.round(920 * RZ) } : live ? { height: LIVE_H } : undefined}>
          {routing ? (
            <div key="routing" style={{ position: "absolute", left: 0, top: 0, width: W, height: 920 * RZ, overflow: "hidden" }}>
              {/* the whole screen, fit by width; route 0 = Route 1 tab (x 129), 1 = Route 2 tab (x 2093) */}
              <img src={ROUTING} alt="" style={{ position: "absolute", maxWidth: "none", width: 4096 * RZ, left: -(route ? 2093 : 129) * RZ, top: -129 * RZ }} />
              {/* hide the Figma's "Example plan" chip next to Fuel plan */}
              <span style={{ position: "absolute", left: 162 * RZ, top: 534 * RZ, width: 96 * RZ, height: 28 * RZ, background: "#F8F8F8" }} />
            </div>
          ) : live ? (
            <div key="live" className="bk-cam" style={{ transform: liveCam, transitionDuration: live.slowCam ? "1.1s" : undefined }}>
              {live.layers.map((l, i) => (
                <img key={l.src} src={l.src} alt="" style={i ? { position: "absolute", left: 0, top: 0, opacity: l.on ? 1 : 0, transition: `opacity ${live.slowCam ? ".9s" : ".5s"}` } : undefined} />
              ))}
              {live.children}
              {live.press && <span className={`bk-press${pressed ? " on" : ""}`} style={{ left: (live.press.x - live.press.w / 2) * K, top: (live.press.y - live.press.h / 2) * K, width: live.press.w * K, height: live.press.h * K }} />}
            </div>
          ) : (
          <div key="cam" className="bk-cam" style={{ transform: cam }}>
            <img src={shot.img} alt="" />
            <span className={`bk-press${pressed ? " on" : ""}`} style={{ left: BTN.x * K, top: BTN.y * K, width: BTN.w * K, height: BTN.h * K }} />
            {shot.toast && (
              <div className="bk-toast">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 8v4M12 16h.01" /></svg>
                {shot.toast}
              </div>
            )}
          </div>
          )}
        </div>
      </Browser>
    </div>
  );
}

const TRAVEL = 650;
const RZ = W / 1872; // routing screen → window
const SAVE = { x: 1127 / K, y: 52 / K }; // the routing screen's Save button (page px)
// Route 1 / Route 2 tabs on the routing screen, in page px (window px / K)
const TAB = [{ x: 150 * RZ / K, y: 145 * RZ / K }, { x: 237 * RZ / K, y: 145 * RZ / K }]; // each tab's lower-right part (Route 1 spans x 76–161, Route 2 x 177–247, y 123–151)

const STEP_MS = 3600;
const DRIVE_MS = 9500;

type Timers = ReturnType<typeof setTimeout>[];
type Pt = { x: number; y: number };
/** A page-px point as the cursor sees it while the camera is on `cam` (the cursor lives outside the camera). */
const viaCam = (p: Pt, cam: typeof MAP): Pt => ({ x: (p.x - cam.x) * cam.z, y: (p.y - cam.y) * cam.z });

/** A cursor walk: move to a point, hover, press, release — `done` on release. */
function press(timers: Timers, at0: number, to: Pt, set: { at: (p: Pt) => void; cursor: (c: CursorState) => void; pressed?: (b: boolean) => void }, done: () => void) {
  timers.push(
    setTimeout(() => { set.cursor("move"); set.at(to); }, at0),
    setTimeout(() => set.cursor("hover"), at0 + TRAVEL),
    setTimeout(() => { set.cursor("press"); set.pressed?.(true); }, at0 + TRAVEL + 180),
    setTimeout(() => { set.cursor("hover"); set.pressed?.(false); done(); }, at0 + TRAVEL + 380),
  );
}

/**
 * beat 0: the load-creation screen · 1: the blocks, looping · 2: fuel routing (Route 1 / Route 2) ·
 * 3: Save → back on the load page, live (the whole route, then the map over Dallas) ·
 * 4: Send to driver → Telegram → the message, line by line → fuel stops on → Send → the phone ·
 * 5: the truck drives to the first fuel stop, the map pulls out to the low clearance ahead, the
 *    driver's navigator warns · 6: the Road alerts tab.
 */
function Scene({ beat }: { beat: number }) {
  const [err, setErr] = useState(1); // 1 HR · 2 Safety · 3 Fleet
  const [shot, setShot] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [cursor, setCursor] = useState<CursorState>("move");
  const [at, setAt] = useState({ x: 1300, y: 760 });
  const [cursorOn, setCursorOn] = useState(true);
  const [route, setRoute] = useState(0);
  const set = { at: setAt, cursor: setCursor, pressed: setPressed };

  // beat 2: the cursor flips between the Route 1 and Route 2 tabs, on its own
  useEffect(() => {
    setRoute(0);
    if (beat !== 2) return;
    let r = 0;
    const timers: Timers = [];
    const run = () => {
      const next = r ? 0 : 1;
      setCursor("move"); setAt(TAB[next]!);
      timers.push(
        setTimeout(() => setCursor("hover"), TRAVEL),
        setTimeout(() => setCursor("press"), TRAVEL + 180),
        setTimeout(() => { setCursor("hover"); setRoute(next); r = next; }, TRAVEL + 380),
      );
    };
    const first = setTimeout(run, 900);
    const id = setInterval(run, 3200);
    return () => { clearTimeout(first); clearInterval(id); timers.forEach(clearTimeout); };
  }, [beat]);

  // the loop: travel → press → error → zoom in → (next) zoom out, repeat
  useEffect(() => {
    setZoomed(false); setPressed(false); setShot(0); setCursor("move"); setAt({ x: 1300, y: 760 }); setCursorOn(true);
    if (beat !== 1) return;
    let i = 1;
    const timers: Timers = [];
    const run = () => {
      setErr(i); setZoomed(false); setShot(0); setCursor("move"); setAt(CREATE);
      timers.push(
        setTimeout(() => setCursor("hover"), TRAVEL),
        setTimeout(() => { setCursor("press"); setPressed(true); }, TRAVEL + 180),
        setTimeout(() => { setCursor("hover"); setPressed(false); setShot(i); }, TRAVEL + 380),
        setTimeout(() => setZoomed(true), TRAVEL + 900),
      );
    };
    run();
    const id = setInterval(() => { i = (i % 3) + 1; run(); }, STEP_MS);
    return () => { clearInterval(id); timers.forEach(clearTimeout); };
  }, [beat]);

  // beat 3: Save on the route → back on the load page; then the whole route ↔ the map over Dallas
  const [savedOn, setSavedOn] = useState(-1); // the beat that pressed Save (reset on leaving, so a return starts on the route)
  const saved = beat !== 3 || savedOn === 3;
  const [mapIn, setMapIn] = useState(false);
  useEffect(() => {
    setSavedOn(-1); setMapIn(false);
    if (beat !== 3) return;
    const timers: Timers = [];
    let id: ReturnType<typeof setInterval> | undefined;
    press(timers, 150, SAVE, set, () => {
      setSavedOn(3); setCursorOn(false);
      const loop = () => {
        timers.push(setTimeout(() => setMapIn(true), 2600), setTimeout(() => setMapIn(false), 7600));
      };
      loop();
      id = setInterval(loop, 9000);
    });
    return () => { clearInterval(id); timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat]);

  // beat 4: Send to driver → the dialog → Telegram → the message types in → fuel stops on → Send → the phone; loops
  const [send, setSend] = useState(0); // 0 page · 1 dialog (push) · 2 Telegram, fuel off · 3 fuel on · 4 sent
  const [lines, setLines] = useState(0); // the preview's lines revealed so far
  useEffect(() => {
    setSend(0); setLines(0); setPressed(false);
    if (beat !== 4) return;
    const timers: Timers = [];
    const run = () => {
      setSend(0); setLines(0); setCursorOn(true);
      press(timers, 300, SEND_BTN, set, () => {
        setSend(1);
        press(timers, 500, TG_TAB_PUSH, set, () => {
          setSend(2);
          for (let n = 1; n <= PREVIEW.lines; n++) timers.push(setTimeout(() => setLines(n), 250 + n * 230));
          const typed = 250 + PREVIEW.lines * 230 + 500;
          press(timers, typed, FUEL_SWITCH, set, () => {
            setSend(3);
            press(timers, 1300, SEND_OK, set, () => { setSend(4); setCursorOn(false); });
          });
        });
      });
    };
    run();
    const id = setInterval(run, 15000);
    return () => { clearInterval(id); timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat]);

  // beat 5: the truck drives the fuel detour — on to QuikTrip, a stop at the pump, back onto the route —
  // while Riley follows up with the driver in Telegram; loops
  const [drive, setDrive] = useState(0); // 0…1 along DRIVE
  const [tg, setTg] = useState(0); // Riley's messages shown
  const raf = useRef(0);
  useEffect(() => {
    setDrive(0); setTg(0);
    if (beat !== 5) return;
    const timers: Timers = [];
    setCursorOn(false);
    const run = () => {
      setDrive(0); setTg(0); cancelAnimationFrame(raf.current);
      let t0 = 0;
      const tick = (now: number) => {
        if (!t0) t0 = now;
        const t = Math.min(1, (now - t0) / DRIVE_MS);
        setDrive(driveAt(t));
        if (t < 1) raf.current = requestAnimationFrame(tick);
      };
      timers.push(setTimeout(() => { raf.current = requestAnimationFrame(tick); }, 700));
      [900, 2600, 2900, 5600, 6000].forEach((ms, i) => timers.push(setTimeout(() => setTg(i + 1), ms)));
    };
    run();
    const id = setInterval(run, 700 + DRIVE_MS + 3500);
    return () => { clearInterval(id); cancelAnimationFrame(raf.current); timers.forEach(clearTimeout); };
  }, [beat]);
  const truck = along(drive);

  // beat 6: the driver's navigator, centre stage → it pulls right as the alert goes out to the driver and the team →
  // the web app comes in: the alert on the route → over Bloomington → back out → the Road alerts tab
  const [road, setRoad] = useState(0); // 0 phone centre · 1 phone right + the alert card · 2 the web app, whole route · 3 toward the dropoff · 4 over Bloomington · 5 back out · 6 the tab · 7 zoomed
  useEffect(() => {
    setRoad(0);
    if (beat !== 6) return;
    const timers: Timers = [];
    const run = () => {
      setRoad(0); setCursorOn(false); setCursor("move"); setAt({ x: 1300, y: 700 });
      timers.push(
        setTimeout(() => setRoad(1), 2600),
        setTimeout(() => setRoad(2), 9000),
        setTimeout(() => { setRoad(3); setAt(viaCam({ x: DROP_WIDE.x + 10, y: DROP_WIDE.y + 12 }, DROP_CAM)); setCursorOn(true); }, 10600),
        setTimeout(() => setCursor("hover"), 10600 + TRAVEL),
        setTimeout(() => { setRoad(4); setCursor("move"); setAt(viaCam({ x: ALERT_PIN.x - 4, y: ALERT_PIN.y + 6 }, MAP)); }, 12400),
        setTimeout(() => setCursor("hover"), 12400 + TRAVEL),
        setTimeout(() => { setRoad(5); setCursor("move"); setAt({ x: ALERT_PIN.x + 40, y: ALERT_PIN.y + 30 }); }, 15000),
      );
      press(timers, 16600, ALERTS_BTN, set, () => {
        setRoad(6);
        timers.push(setTimeout(() => { setCursorOn(false); setRoad(7); }, 1300));
      });
    };
    run();
    const id = setInterval(run, 23000);
    return () => { clearInterval(id); timers.forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat]);

  const routing = beat === 2 || (beat === 3 && !saved);
  const live: Live | undefined =
    beat === 3 && saved ? { layers: [{ src: LIVE, on: true }, { src: LIVE_ZOOM, on: mapIn }], cam: mapIn ? MAP : null }
    : beat === 4 ? {
      layers: [{ src: LIVE, on: true }, { src: SEND, on: send === 1 }, { src: SEND_TG_OFF, on: send === 2 }, { src: SEND_TG, on: send === 3 }],
      press: send === 0 ? SEND_BTN : send === 1 ? TG_TAB_PUSH : send === 2 ? FUEL_SWITCH : send === 3 ? SEND_OK : null,
      // the message comes in line by line: the rest of the preview box is held blank (its own #F9F9F9)
      children: send === 2 && lines < PREVIEW.lines ? (
        <span style={{ position: "absolute", left: PREVIEW.x * K, width: PREVIEW.w * K, top: (PREVIEW.top + lines * PREVIEW.line) * K, height: Math.max(0, PREVIEW.y + PREVIEW.h - PREVIEW.top - lines * PREVIEW.line - 2) * K, background: "#F9F9F9" }} />
      ) : null,
    }
    : beat === 5 ? {
      layers: [{ src: LIVE_ZOOM_EMPTY, on: true }],
      cam: MAP,
      // the app's own truck marker riding the blue line
      children: (
        <>
        {/* behind the truck the route turns light blue, as the app draws a driven stretch */}
        <svg width={1600 * K} height={1000 * K} viewBox="0 0 1600 1000" style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
          <polyline points={driven(drive).map((p) => p.join(",")).join(" ")} fill="none" stroke="#A8C8EE" strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div style={{ position: "absolute", left: truck.x * K, top: truck.y * K, transform: `translate(-50%, -50%) scale(${K})` }}>
          <MapVehicleMarker heading={truck.heading} />
        </div>
        </>
      ),
    }
    : beat === 6 ? {
      layers: [{ src: LIVE_ALERT, on: true }, { src: ALERT_MAP, on: road >= 4 }, { src: ALERTS_TAB, on: road >= 6 }],
      cam: road === 3 ? DROP_CAM : road === 4 ? MAP : road === 7 ? TAB_CAM : null,
      slowCam: true,
      press: road === 5 ? ALERTS_BTN : null,
    }
    : undefined;
  const showCursor = cursorOn && beat !== 0 && !(beat === 3 && saved);
  // beat 1: under the zoom the cursor stays on Create load, through the camera
  const zk = 1600 / ZOOM.w;
  const cur = zoomed ? { x: (at.x - ZOOM.x) * zk, y: (at.y - ZOOM.y) * zk } : at;

  return (
    <section className="slide on">
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: "var(--blue)" }} />Dispatch</div>
        <h2 className="display">Everything starts with the load</h2>
        <div className="steps">
          <div className={beat === 0 ? "on" : ""}>Create a load anywhere</div>
          <div className={beat === 1 ? "on" : ""}>Based on rules, dispatch gets blocked</div>
          {beat === 1 && (
            <div className="bk-rules">
              {["HR — still on leave", "Safety — no road test", "Fleet — no pre-trip yet"].map((r, k) => (
                <span key={r} className={err === k + 1 && shot ? "on" : ""}>{r}</span>
              ))}
            </div>
          )}
          <div className={beat === 2 ? "on" : ""}>Route and fuel plan, built the moment the load is entered</div>
          <div className={beat === 3 ? "on" : ""}>The load, live</div>
          <div className={beat === 4 ? "on" : ""}>Send the trip — with instructions</div>
          <div className={beat === 5 ? "on" : ""}>Track every mile, on route and off — fuel stops included</div>
          <div className={beat === 6 ? "on" : ""}>Every alert, on the load</div>
        </div>
      </div>
      <div className="bk-stack">
        {beat === 0 && ANYWHERE.map((a, i) => (
          <div key={a.key} className="bk-any" style={{ left: a.x, top: a.y, animationDelay: `${-i * 1.3}s` }}>
            <span className="bk-any-logo">{a.logo}</span>{"riley" in a && <span className="bk-any-logo"><RileyBadge className="bk-riley" /></span>}{a.label}
          </div>
        ))}
        {/* a hint for the room: what the fuel plan is worth */}
        {beat === 2 && <Scribble x={120} y={660} size={42} text="Save 3–5% on fuel when the plan is followed" arrow="curl" rotate={-100} arrowAt={{ dx: 210, dy: -175 }} delay={1200} />}
        {beat === 2 && <Scribble x={150} y={722} size={32} color="#4B5563" text="Riley, on duty 24/7, keeps the driver on the plan" arrow="nudge" arrowAt={{ dx: -2000, dy: 0 }} delay={2200} />}
        <Window shot={SHOTS[shot ? err : 0]!} depth={0} zoomed={zoomed} pressed={pressed} routing={routing} route={beat === 2 ? route : 0} live={live} away={beat === 6 && road < 2} />
        {beat === 4 && (
          <>
            {/* the app's own toast on a Telegram dispatch */}
            <div className={`bk-sent${send === 4 ? " on" : ""}`}>Trip sent to the driver via Telegram.</div>
            <div className={`bk-phone${send === 4 ? " on" : ""}`}><FigmaPhone screen={TRIP} width={330} alt="Driver app — the trip" />
              <div className="bk-pill"><span><Fuel /></span>2 fuel stops • 150 gal • $801.35</div>
              {/* the same trip goes to the app, by Telegram, by email */}
              <div className="bk-any bk-via" style={{ left: -230, top: 120 }}><span className="bk-any-logo"><RiTelegramFill className="bk-tg" /></span>Telegram</div>
              <div className="bk-any bk-via" style={{ left: -200, top: 240, animationDelay: "-2.2s" }}><span className="bk-any-logo"><Mail className="bk-mail" /></span>Email</div>
              <div className="bk-any bk-via" style={{ left: -215, top: 360, animationDelay: "-3.6s" }}><span className="bk-any-logo"><MessageSquareText className="bk-sms" /></span>SMS</div></div>
          </>
        )}
        {beat === 5 && (
          <div className="bk-phone on bk-tg">
            <TgChat title="Truck 214 · Liam Morales" members="4 members, 3 online" height={720} large>
              {tg >= 1 && (
                <div className="tg-row tg-in">
                  <span className="tg-av riley"><RileyBadge className="rl-badge" /></span>
                  <div className="rl-m in tail riley-msg"><em>Riley</em>
                    <p><span className="tg-at">@Liam</span> QuikTrip #1935 is 3 mi ahead — fill 50 gal there, it&apos;s the cheapest on your route<time>09:12</time></p></div>
                </div>
              )}
              {tg >= 3 && (
                <div className="tg-row tg-in">
                  <span className="tg-av" style={{ background: "linear-gradient(#FF885E,#FF516A)" }}>LM</span>
                  <div className="rl-m in tail"><em>Liam Morales</em><p>👍 pulling in<time>09:13</time></p></div>
                </div>
              )}
              {tg >= 4 && (
                <div className="tg-row tg-in">
                  <span className="tg-av riley"><RileyBadge className="rl-badge" /></span>
                  <div className="rl-m in tail riley-msg"><em>Riley</em>
                    {tg >= 5 ? <p>Fueled 50 gal at $5.63 — right on plan ✅ Next: Flying J, Sikeston MO<time>09:31</time></p> : <p className="rl-typing">Checking the fuel card…</p>}</div>
                </div>
              )}
            </TgChat>
          </div>
        )}
        {beat === 6 && (
          <>
            <div className={`ea-phone${road >= 1 ? " right" : ""}${road >= 2 ? " gone" : ""}`}><FigmaPhone screen={NAV} width={330} alt="Driver app — low clearance ahead" /></div>
            {/* the app's own feature card (Figma 8164:107463): the alert goes out to the driver and the team */}
            <div className={`ea-card${road === 1 ? " on" : ""}`}>
              <div className="ea-bg" />
              <div className="ea-ill">
                <img className="ea-glow" src="/figma/ea/glow.svg" alt="" />
                <img className="ea-lines" src="/figma/ea/connectors.svg" alt="" width={512} height={370} />
                <span className="ea-hub"><i className="ea-halo" /><i className="ea-halo b" /><img src="/figma/ea/siren.svg" alt="" width={44} height={44} /></span>
                <span className="ea-sat" style={{ left: 96, top: 94 }}><img src="/figma/ea/truck.svg" alt="" width={24} height={24} /></span>
                <span className="ea-sat" style={{ left: 356, top: 94 }}><img src="/figma/ea/pin.svg" alt="" width={24} height={24} /></span>
                <span className="ea-sat ping" style={{ left: 96, top: 238 }}><img src="/figma/ea/user.svg" alt="" width={24} height={24} /><em>Driver</em></span>
                <span className="ea-sat ping b" style={{ left: 356, top: 238 }}><img src="/figma/ea/phone.svg" alt="" width={24} height={24} /><em>Team</em></span>
              </div>
              <div className="ea-text">
                <b>Bridge strikes, stopped before they happen</b>
                <p>Low clearances, weight limits and closures on the route reach the driver and your team the moment they&apos;re ahead, so they can reroute in time.</p>
              </div>
            </div>
          </>
        )}
        {showCursor && (
          <div className="bk-cursor">
            <DeckCursor x={cur.x * K} y={cur.y * K} state={cursor} moveMs={TRAVEL} />
          </div>
        )}
      </div>
    </section>
  );
}

export const DISPATCH_BLOCKS: SlideDef = {
  id: "s04b-blocks", section: "dispatch", title: "Everything starts with the load", beats: 7,
  notes: [
    "Everything starts with the load — and you can create it anywhere.",
    "Every day starts with a load — and dispatch is connected to the whole company. Driver still on leave in HR: blocked. No road test in Safety: blocked. No pre-trip from the driver app: blocked. Any rule, anything going on with the driver — Rooler blocks the dispatch or warns you. (Loops on its own. The PTI message is a mock; HR and Safety are the system's own.)",
    "And the moment it's created, the route and the fuel plan are built automatically from the truck's route — which stations, how many gallons, at what price.",
    "Save the route and you're back on the load — live: where the truck is, its speed, miles left and ETA, and both fuel stops on the map, the first one just ahead.",
    "Send to driver — by the app, Telegram or email — and the message carries the instructions: pickup and delivery, check-in, appointment, the fuel stops, the route link.",
    "On the road we track every mile, on route and off. The truck takes its planned fuel detour — and Riley follows up with the driver in Telegram: which stop, how many gallons, then confirms the fill against the fuel card.",
    "And the alerts. The driver's navigator warns about the low clearance ahead. Bridge strikes and other critical alerts — low clearances, weight limits, closures — reach the driver and the team before the truck gets there, and every alert lands on the load: on the map and in the Road alerts tab.",
  ],
  render: ({ beat }) => <Scene beat={beat} />,
};
