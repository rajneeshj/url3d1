/** Static export: the generated site is plain files you can host anywhere (Vercel, Netlify, S3). */
const nextConfig = {
  output: 'export',
  images: { unoptimized: true },
  trailingSlash: true,
  reactStrictMode: true,
  turbopack: { root: import.meta.dirname },
};
export default nextConfig;
