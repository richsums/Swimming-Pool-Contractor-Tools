/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  // Set BASE_PATH when deploying under a subpath (e.g. GitHub Pages).
  basePath: process.env.BASE_PATH || '',
  trailingSlash: true,
};

export default nextConfig;
