import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingIncludes: {
    '/api/iku': ['./src/data/iku-data.json', './src/data/iku-unit-summary.json', './src/data/iku-detail-meta.json'],
    '/api/iku/details': ['./src/data/iku-del-details.json.gz'],
  },
  webpack: (config) => {
    config.resolve.alias.canvas = false;
    return config;
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  experimental: {
    serverActions: {
      bodySizeLimit: '50mb',
    },
  },
  turbopack: {},
};

export default nextConfig;
