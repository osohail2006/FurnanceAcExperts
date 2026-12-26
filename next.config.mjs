/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  experimental: {
    // Pages are dynamic (they read the session cookie). Keep visited pages in the browser
    // for a short time so going back to a tab is instant. Server actions clear this cache.
    staleTimes: { dynamic: 60 },
    // Room for CSV imports (the import itself allows 4 MB).
    serverActions: { bodySizeLimit: "5mb" },
  },
};
export default nextConfig;
