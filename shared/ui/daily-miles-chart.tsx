"use client";

import { Area, CartesianGrid, ComposedChart, Line, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, type ChartConfig } from "./components/chart";

/** One plotted day. `events` pin ONE wrench marker; the tooltip lists all. */
export interface DailyMilesChartPoint {
  /** Day of month, "1".."31". */
  day: string;
  miles: number;
  /** `kind` colors the marker: work order = red, maintenance = orange. */
  events?: { kind: "workOrder" | "maintenance"; title: string; cost: number | null }[];
}

const chartConfig = {
  miles: { label: "Miles", color: "var(--chart-1)" },
} satisfies ChartConfig;

/** Untitled UI `tool-01` at the 20-grid — drawn inside the event markers. */
const TOOL_PATH =
  "M13.0252 6.3588C12.6952 6.0288 12.5302 5.8638 12.4684 5.6735C12.414 5.5062 12.414 5.3259 12.4684 5.1585C12.5302 4.9682 12.6952 4.8032 13.0253 4.4732L15.3905 2.1079C14.7629 1.824 14.0661 1.666 13.3324 1.666C10.571 1.666 8.3324 3.9046 8.3324 6.666C8.3324 7.0752 8.3816 7.4729 8.4743 7.8536C8.5736 8.2612 8.6233 8.465 8.6145 8.5938C8.6052 8.7286 8.5851 8.8003 8.523 8.9203C8.4636 9.0349 8.3498 9.1486 8.1223 9.3761L2.9158 14.5826C2.2254 15.273 2.2254 16.3923 2.9158 17.0826C3.6061 17.773 4.7254 17.773 5.4158 17.0826L10.6223 11.8762C10.8498 11.6486 10.9636 11.5349 11.0782 11.4755C11.1981 11.4133 11.2699 11.3932 11.4047 11.384C11.5334 11.3752 11.7372 11.4248 12.1449 11.5241C12.5255 11.6169 12.9232 11.666 13.3324 11.666C16.0939 11.666 18.3324 9.4274 18.3324 6.666C18.3324 5.9323 18.1744 5.2356 17.8905 4.6079L15.5253 6.9732C15.1953 7.3032 15.0303 7.4682 14.84 7.53C14.6726 7.5844 14.4923 7.5844 14.3249 7.53C14.1347 7.4682 13.9696 7.3032 13.6396 6.9732L13.0252 6.3588Z";

const Wrench = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x}, ${y}) scale(0.5)`}>
    <path
      d={TOOL_PATH}
      fill="none"
      stroke="white"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </g>
);

/**
 * Service markers. COLOR is the event type — work order = red, maintenance =
 * orange (a mixed day wears red: the repair outranks the routine; the tooltip
 * still lists every event). SHAPE is the day's mileage: a 16px pin sits on
 * the line when the truck ran, a dome rests on the baseline when it didn't
 * (nothing on the curve to pin to). The design's two states (Figma
 * 1884:149990 / 1884:150016) are two samples of that matrix.
 */
function EventDot({
  cx,
  cy,
  payload,
}: {
  cx?: number;
  cy?: number;
  payload?: DailyMilesChartPoint;
}) {
  if (cx == null || cy == null || !payload?.events?.length) return <g />;

  const color = payload.events.some((event) => event.kind === "workOrder")
    ? "var(--accent-red)"
    : "var(--accent-orange)";

  if (payload.miles > 0) {
    return (
      <g>
        <circle cx={cx} cy={cy} r={8} fill={color} />
        <Wrench x={cx - 5} y={cy - 5} />
      </g>
    );
  }
  // `cy` of a zero-mile point is the baseline — the dome grows up from it.
  return (
    <g>
      <path
        d={`M ${cx - 8} ${cy} L ${cx - 8} ${cy - 8} A 8 8 0 0 1 ${cx + 8} ${cy - 8} L ${cx + 8} ${cy} Z`}
        fill={color}
      />
      <Wrench x={cx - 5} y={cy - 13} />
    </g>
  );
}

/**
 * Hover card per the design's two states: the miles pill wears the primary
 * border (Figma 1859:149393); the event card is the borderless shadow pill
 * with the semibold cost (1884:150006). A day with several events stacks a
 * title+cost row per event, hairline-separated — none is dropped.
 */
function DailyMilesTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload?: DailyMilesChartPoint }[];
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;

  if (point.events?.length) {
    return (
      <div className="flex flex-col divide-y divide-line rounded-lg bg-surface-secondary text-xs/4 text-label shadow-[0_2px_12px_0_rgba(0,0,0,0.15)]">
        {/* The day's mileage stays visible on service days too. */}
        <span className="px-2 py-1 font-medium">{point.miles.toLocaleString("en-US")} mile</span>
        {point.events.map((event, index) => (
          <div key={index} className="flex flex-col px-2 py-1">
            <span className="font-medium">{event.title}</span>
            {event.cost != null ? (
              <span className="font-semibold">${event.cost.toLocaleString("en-US")}</span>
            ) : null}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="rounded-lg border border-primary bg-surface-secondary px-2 py-1 text-xs/4 font-medium text-label shadow-[0_2px_12px_0_rgba(0,0,0,0.15)]">
      {point.miles.toLocaleString("en-US")} mile
    </div>
  );
}

const axisYTick = { fontSize: 12, fill: "var(--label-secondary)" } as const;
const axisXTick = { fontSize: 14, fill: "var(--label)" } as const;

/**
 * Daily miles area chart with wrench service markers (Figma 1859:149300):
 * red = work order, orange = maintenance; pinned on the line when the day has
 * mileage, domed on the baseline when it doesn't. Purely presentational —
 * callers fetch the series and pin their events (truck & trailer maintenance
 * tabs).
 */
export function DailyMilesChart({ points }: { points: DailyMilesChartPoint[] }) {
  return (
    <ChartContainer config={chartConfig} className="aspect-auto h-[217px] w-full">
      {/* ComposedChart, not AreaChart: a chart container only renders its own
          graphical children (AreaChart → Area), so the marker <Line> below
          would silently never draw inside one. */}
      {/* `top` headroom keeps the topmost Y tick label ("800 mil") from
          clipping — the domain is dynamic, so the top tick sits at the plot
          edge and its 12px label needs room above it. */}
      <ComposedChart data={points} margin={{ left: 4, right: 12, top: 16 }}>
        {/* Dashed hairlines in bg/tertiarySystemBackground per the design. */}
        <CartesianGrid vertical={false} stroke="var(--surface-tertiary)" strokeDasharray="4 4" />
        <XAxis
          dataKey="day"
          tickLine={false}
          axisLine={false}
          tickMargin={6}
          interval={0}
          tick={axisXTick}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          width={54}
          tick={axisYTick}
          tickFormatter={(value: number) => `${value} mil`}
        />
        <ChartTooltip
          cursor={{ stroke: "var(--color-miles)", strokeDasharray: "4 4" }}
          content={<DailyMilesTooltip />}
        />
        <defs>
          {/* Same ramp as the analytics revenue trend (5%→95%, 0.8→0.1). */}
          <linearGradient id="fillDailyMiles" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-miles)" stopOpacity={0.8} />
            <stop offset="95%" stopColor="var(--color-miles)" stopOpacity={0.1} />
          </linearGradient>
        </defs>
        <Area
          dataKey="miles"
          // Not "natural": that spline overshoots below zero between a peak
          // and a zero-mile day (same fix as the revenue trend chart).
          type="monotone"
          fill="url(#fillDailyMiles)"
          fillOpacity={0.4}
          stroke="var(--color-miles)"
          strokeWidth={2}
          activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-surface)" }}
        />
        {/* Invisible line whose only job is drawing the service markers. */}
        <Line
          dataKey={(point: DailyMilesChartPoint) => (point.events?.length ? point.miles : null)}
          stroke="none"
          isAnimationActive={false}
          dot={<EventDot />}
          activeDot={false}
          legendType="none"
        />
      </ComposedChart>
    </ChartContainer>
  );
}
