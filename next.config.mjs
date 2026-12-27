/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // Basic protection headers on every page: no framing by other sites (clickjacking), no MIME guessing,
  // no full URLs leaked to other sites, no camera/mic/location, and HTTPS only once served from a domain.
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ],
    }];
  },
  experimental: {
    // Pages are dynamic (they read the session cookie). Keep visited pages in the browser
    // for a short time so going back to a tab is instant. Server actions clear this cache.
    staleTimes: { dynamic: 60 },
    // Room for CSV imports (the import itself allows 4 MB).
    serverActions: { bodySizeLimit: "5mb" },
  },
};
export default nextConfig;
