const allowedPath = /^\/archive(?:\/r\/[a-z0-9-]{1,48})?\/?$/;
function archiveReturnPath(value) {
  if (!value || value.length > 2048 || !value.startsWith("/archive")) return null;
  const url = new URL(value, "https://archive.invalid");
  if (url.origin !== "https://archive.invalid" || !allowedPath.test(url.pathname)) return null;
  const filters = new URLSearchParams();
  for (const key of ["rubric", "q", "year", "sort"]) {
    const value2 = url.searchParams.get(key);
    if (value2) filters.set(key, key === "q" ? value2.slice(0, 100) : value2);
  }
  return url.pathname.replace(/\/$/, "") + (filters.size ? "?" + filters.toString() : "") + "#archive-results";
}

export { archiveReturnPath as a };
