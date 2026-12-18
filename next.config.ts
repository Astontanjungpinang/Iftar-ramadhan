import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  eslint: {
    // Mencegah build Vercel gagal karena peringatan lint ringan
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
