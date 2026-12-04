/** Only visitor-independent editorial HTML is eligible for navigation caching. */
export function isCacheablePublicNavigation(url: URL): boolean {
  return !url.search && (url.pathname === "/" || url.pathname === "/about");
}

export function shouldDisableAppWorker({ production, hostname, framed, search }: {
  production: boolean; hostname: string; framed: boolean; search: string;
}): boolean {
  const host = hostname.toLowerCase();
  const lovableDomain = /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host);
  const label = host.split(".")[0] ?? "";
  return !production || framed || new URLSearchParams(search).get("sw") === "off"
    || (lovableDomain && /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label))
    || (lovableDomain && /^project--.+-dev$/.test(label))
    || /(^|\.)(lovableproject\.com|lovableproject-dev\.com|beta\.lovable\.dev)$/.test(host);
}