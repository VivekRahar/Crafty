/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    unoptimized: true,
  },
  experimental: {
    serverComponentsExternalPackages: ['mongoose', 'sharp', '@google/genai', 'pg', 'node:sqlite'],
    outputFileTracingIncludes: {
      '/api/**/*': ['./src/data/crafts.json', './public/crafts/**/*'],
    },
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      config.externals = config.externals || [];
      config.externals.push('node:sqlite');
    }
    return config;
  },
};

export default nextConfig;
