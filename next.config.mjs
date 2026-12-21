const onCloudflare = process.env.DEPLOY_TARGET === "cloudflare";
const output = onCloudflare ? "export" : undefined;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // The app's code is copied in by `pnpm sync`; it is type-checked in its own
  // repo. `pnpm typecheck` still checks this project, but a type drift in the
  // copy must not stop the deck from building.
  typescript: { ignoreBuildErrors: true },
  turbopack: {
    resolveAlias: {
      "@workos-inc/authkit-nextjs/components": "./shims/workos-authkit-components.tsx",
      "@workos-inc/authkit-nextjs": "./shims/workos-authkit.ts",
    },
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react", "@remixicon/react", "react-icons", "radix-ui",
      "@radix-ui/react-alert-dialog", "@radix-ui/react-avatar", "@radix-ui/react-checkbox",
      "@radix-ui/react-collapsible", "@radix-ui/react-context-menu", "@radix-ui/react-dialog",
      "@radix-ui/react-dropdown-menu", "@radix-ui/react-popover", "@radix-ui/react-radio-group",
      "@radix-ui/react-select", "@radix-ui/react-separator", "@radix-ui/react-slot",
      "@radix-ui/react-switch", "@radix-ui/react-tooltip", "@tanstack/react-query",
      "@tanstack/react-table", "@novu/react", "@dnd-kit/core", "@dnd-kit/sortable", "date-fns", "motion",
    ],
  },
  // `pnpm build:cloudflare` writes the deck as plain files; the usual build keeps its server.
  // A variable on purpose: Railway looks for the literal setting in this file and, when it
  // finds one, expects the out/ folder in every build.
  output,
  images: {
    unoptimized: onCloudflare,
    remotePatterns: [
      { protocol: "https", hostname: "raw.githubusercontent.com" },
      { protocol: "https", hostname: "rooler-assets.s3.us-east-1.amazonaws.com" },
      { protocol: "https", hostname: "rooler-os-assets.s3.eu-north-1.amazonaws.com" },
    ],
  },
};

export default nextConfig;
