/** Use the configured public site, but not the development placeholder from astro.config. */
export function publicSiteOrigin(request: Request, site?: URL): string {
  return site && site.hostname !== 'example.invalid' ? site.origin : new URL(request.url).origin;
}
