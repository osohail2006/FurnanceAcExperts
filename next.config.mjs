const nextConfig = {
  experimental: {
    // Pages are dynamic (they read the session cookie). Keep visited pages in the browser
    // for a short time so going back to a tab is instant. Server actions clear this cache.
    staleTimes: { dynamic: 60 },
  },
};
export default nextConfig;
