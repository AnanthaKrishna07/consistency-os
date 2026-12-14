import withSerwistInit from "@serwist/next";
import type { NextConfig } from "next";

const withSerwist = withSerwistInit({
  // Path to your service worker source file
  swSrc: "app/sw.ts",
  // Output path in the public directory
  swDest: "public/sw.js",
  // Disable service worker in development to avoid stale cache issues
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  // Strict mode catches potential React issues early
  reactStrictMode: true,

  // Skip URL normalisation for proxy (Next.js 16 naming)
  skipProxyUrlNormalize: false,

  // Image optimisation configuration
  images: {
    formats: ["image/avif", "image/webp"],
  },

  // Optimise barrel imports for large icon, chart, and date libraries
  experimental: {
    optimizePackageImports: ["lucide-react", "recharts", "date-fns"],
  },

  // Suppress specific build warnings from known-good packages
  typescript: {
    ignoreBuildErrors: false,
  },
};

export default withSerwist(nextConfig);
