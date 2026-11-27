"use client";
/**
 * The load: a bento of the load page (real captures, critical alerts only),
 * the routing screen (Figma Rooler-AI 7763:90296), and the driver app warning
 * the driver of a low clearance (Figma 7751:97291 in the Figma iPhone frame).
 */
import type { SlideDef } from "@/deck/engine/types";
import { FigmaPhone } from "@/deck/ui/figma-phone";
import { Browser, Head, img, Marks } from "./kit";

const ROUTING = img("/figma/fuel-routing.png");
/** One of the two routing screens in the Figma frame (4096×1180; each screen 1872 wide). */
const FigmaCut = ({ x }: { x: number }) => {
  const z = 1290 / 1872;
  return (
    <div style={{ position: "relative", width: 1290, height: 634, overflow: "hidden" }}>
      <img src={ROUTING} alt="" style={{ position: "absolute", maxWidth: "none", width: 4096 * z, left: -x * z, top: -129 * z }} />
    </div>
  );
};
const NAV = img("/figma/screen-driver-navigation.png");

export const LOAD_SLIDES: SlideDef[] = [
  {
    id: "s11-fuel-routing", section: "dispatch", title: "Fuel routing", beats: 2,
    notes: [
      "Before the truck rolls: a truck-legal route with the fuel plan — which stations, how many gallons, what it saves — and what the load earns after fuel and driver pay.",
      "Compare routes in a click. And on the road, the driver is warned about the low clearance before he gets there.",
    ],
    render: ({ beat }) => (
      <section className="slide on">
        <Marks />
        <Head sec="dispatch" title="Routed, fueled, warned" />
        <div className="k-area fr">
          <Browser width={1290} height={634}>
            <FigmaCut x={beat ? 2093 : 129} />
          </Browser>
          <div className="fr-phone"><FigmaPhone screen={NAV} width={330} alt="Driver app — low clearance alert" /></div>
        </div>
      </section>
    ),
  },
];
