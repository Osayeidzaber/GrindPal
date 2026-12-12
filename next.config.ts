import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV !== "production";
// Local prod test over plain http: skip the https-only headers, or browsers
// upgrade localhost asset URLs to https and CSS/JS fail to load.
const forceHttps = !isDev && process.env.LOCAL_HTTP !== "1";

// The browser may only talk to our own origin, plus Google's sign-in button (GIS).
// No database or AI endpoints.
const GSI = "https://accounts.google.com/gsi/";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${GSI}client${isDev ? " 'unsafe-eval'" : ""}`,
  `style-src 'self' 'unsafe-inline' ${GSI}style`,
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${GSI}`,
  `frame-src ${GSI}`,
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(forceHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=()" },
  ...(forceHttps
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
  // Google sign-in opens a popup that must post the login back to this page: plain "same-origin" cuts that
  // link and leaves the popup stuck on accounts.google.com/gsi/transform.
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  // Phone testing over the local network (dev only): this Mac's LAN address.
  allowedDevOrigins: ["192.168.0.106"],
  poweredByHeader: false,
  // The dev badge sits on top of the phone tab bar.
  devIndicators: false,
  productionBrowserSourceMaps: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Request bodies: photos are up to 5 MB.
  experimental: { proxyClientMaxBodySize: "16mb" },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
