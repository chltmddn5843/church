import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare"

initOpenNextCloudflareForDev()

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
    // Each distinct width is a separate billable Cloudflare transformation (free plan: 5,000 unique/month).
    // Next's defaults offer 8 device widths up to 3840 for every photo; 4 buckets cover phone/tablet/desktop,
    // with 2560 only reached by full-bleed photos on retina screens. Bulletin pages pick their own wider widths in bulletin-viewer.tsx.
    deviceSizes: [640, 1080, 1920, 2560],
    imageSizes: [128, 256, 384],
    // 85 is for the large home-page photos (hero, 비전·사명, 교회학교, 예배안내); everything else stays at 75.
    qualities: [75, 85],
  },
  experimental: {
    serverActions: {
      // Post attachments allow multiple files up to 20MB each (see lib/uploads.ts);
      // Next's default 1MB Server Action body limit rejects those before that check runs.
      bodySizeLimit: "100mb",
    },
  },
  async headers() {
    // React's dev-mode debugging tools call eval(); only allow it outside production.
    const scriptSrc = process.env.NODE_ENV === "development"
      ? "'self' 'unsafe-inline' 'unsafe-eval' https://unpkg.com https://challenges.cloudflare.com"
      : "'self' 'unsafe-inline' https://unpkg.com https://challenges.cloudflare.com https://static.cloudflareinsights.com"
    return [{
      // /api/uploads sets its own CSP and frame headers (uploaded HTML 주보 must be framable and sandboxed).
      source: "/:path((?!api/uploads/).*)",
      headers: [
        { key: "Content-Security-Policy", value: `default-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; object-src 'none'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline' https://unpkg.com; img-src 'self' data: blob: https://img.youtube.com; font-src 'self' data:; frame-src 'self' https://www.youtube.com https://www.openstreetmap.org https://challenges.cloudflare.com; connect-src 'self' https://cloudflareinsights.com` },
        { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
    }]
  },
  async redirects() {
    return [
      ["/Board/Index/21", "/sermons?category=주일예배"],
      ["/Board/Index/22", "/sermons?category=금요예배"],
      ["/Board/Index/23", "/sermons?category=찬양대"],
      ["/Board/Index/59", "/community?category=공지사항"],
      ["/Page/Index/59", "/community?category=공지사항"],
      ["/Board/Index/60", "/community?category=교회소식"],
      ["/Board/Index/61", "/community?category=새가족소개"],
      ["/Board/Index/62", "/gallery"],
      ["/Board/Index/332", "/community?category=가정예배순서지"],
      ["/Board/Index/976", "/community?category=자료실"],
    ].map(([source, destination]) => ({ source, destination, permanent: true }))
  },
};

export default nextConfig;
