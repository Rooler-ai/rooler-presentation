/**
 * Whitelist for `JSXPreview` (`shared/ui/components/ai-elements/jsx-preview.tsx`)
 * — the components a live-renderable artifact (`source_tool` is `"shadcn"`
 * or `"render_ui"`, see `artifact-card.tsx`) is allowed to render, mirroring
 * the mechanism (not the exact list) of the Laravel reference's
 * `ui-preview.tsx`. This is the security boundary: `JSXPreview` can only
 * instantiate what's listed here, nothing else in the app is reachable from
 * agent-generated JSX.
 *
 * Lives in `widgets/`, not next to the installed primitive in `shared/` —
 * `shared/` cannot import `features/`/`entities/` (ESLint `boundaries`), and
 * a useful whitelist needs Rooler's own domain components.
 *
 * Starter set — recharts primitives (self-contained, no data-fetching, no
 * side effects), the shadcn `Table` primitives, `PlacesMap` (for
 * `render_ui`'s place-search results), plus a few flat-prop Rooler display
 * components. Expand as real deep-agent artifacts are observed; an LLM can
 * only target props it's been told about, so this list should grow
 * deliberately, not speculatively.
 *
 * 2026-09-29: the agent's vocabulary also names `Stat`, `Progress`, `Alert` (+ Title /
 * Description) and `Separator` — unlisted, they rendered as unknown HTML tags
 * (`<stat>`, a bare `<progress>`) with their content as plain text. `Stat` and
 * `Progress` are adapters (`agent-view-primitives.tsx`); the rest are the app's own.
 */
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Alert, AlertDescription, AlertTitle } from "@/shared/ui/components/alert";
import { Badge } from "@/shared/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui/components/card";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { Separator } from "@/shared/ui/components/separator";
import { StatTrendCard } from "@/shared/ui/stat-trend-card";
import { Progress, Stat } from "./agent-view-primitives";
import { PlacesMap } from "./places-map";

export const artifactPreviewComponents = {
  Alert,
  AlertDescription,
  AlertTitle,
  Area,
  AreaChart,
  Badge,
  Bar,
  BarChart,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  PlacesMap,
  Pie,
  PieChart,
  Progress,
  ResponsiveContainer,
  Separator,
  Stat,
  StatTrendCard,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  XAxis,
  YAxis,
};
