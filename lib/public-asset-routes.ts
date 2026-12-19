const PUBLIC_ASSET_VIEW_PATTERNS = [
  /^\/assets\/(?!categories$|unidentified$)[^/]+$/,
  /^\/asset\/[^/]+$/,
  /^\/fixedasset\/[^/]+$/,
  /^\/fixedasset\/(?:software-assets|transport-assets|facility-assets|portable-assets)\/[^/]+$/,
  /^\/tools\/[^/]+$/,
];

export function isPublicAssetViewPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (pathname.endsWith('/edit') || pathname.includes('/custody/')) return false;
  return PUBLIC_ASSET_VIEW_PATTERNS.some((pattern) => pattern.test(pathname));
}
