/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  transpilePackages: ['@masjidhub/config', '@masjidhub/types', '@masjidhub/utils'],
}

export default nextConfig
