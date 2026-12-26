/**
 * Resolves a static asset path in `public/` against Vite's configured `BASE_URL`.
 * Works identically on root deployments (`/` on Vercel / custom domains) and
 * subpath deployments (`/little-star-play/` on GitHub Pages).
 */
export function assetUrl(relativePath: string): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '/');
  const clean = relativePath.replace(/^\/+/, '');
  return `${base}${clean}`;
}
