function publicSiteOrigin(request, site) {
  return site && site.hostname !== "example.invalid" ? site.origin : new URL(request.url).origin;
}

export { publicSiteOrigin as p };
