/** @type {import('next').NextConfig} */

const nextConfig = {
  poweredByHeader: false,
  // Crawlers that get <title>/<meta> inside <head> (blocking metadata) instead of streamed into <body>.
  // Keeps Next's Google/Bing/social defaults and adds our own SEO audit tool (scripts/seo-audit.ts).
  htmlLimitedBots: /Googlebot|Google-InspectionTool|Mediapartners-Google|AdsBot-Google|Google-PageRenderer|bingbot|Twitterbot|Slackbot|XoraSeoAudit/i,
  productionBrowserSourceMaps: false,
  staticPageGenerationTimeout: 120,
  experimental: {
    optimizePackageImports: ["framer-motion", "gsap", "lenis"],
  },
  async redirects() {
    return [
      {
        source: "/:locale/gifts",
        destination: "/:locale",
        permanent: false,
      },
      {
        source: "/:locale/account/gifts",
        destination: "/:locale/account",
        permanent: false,
      },
      {
        source: "/:locale/portfolio",
        destination: "/:locale/works",
        permanent: false,
      },
      {
        source: "/:locale/portfolio/:slug*",
        destination: "/:locale/works/:slug*",
        permanent: false,
      },
    ];
  },
  images: {
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 86400,
    qualities: [75, 95],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
        pathname: "/wikipedia/**",
      },
      { protocol: "https", hostname: "i.ytimg.com", pathname: "/vi/**" },
      { protocol: "http", hostname: "127.0.0.1", pathname: "/storage/**" },
      { protocol: "http", hostname: "localhost", pathname: "/storage/**" },
      { protocol: "https", hostname: "xoraplus.com", pathname: "/storage/**" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          {
            key: "Permissions-Policy",
            value:
              'compute-pressure=(self "https://www.youtube.com" "https://www.youtube-nocookie.com")',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
