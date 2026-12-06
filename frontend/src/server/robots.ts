/**
 * Só a produção convida buscadores. Homologação e local não se anunciam;
 * o local segue aberto para o Lighthouse e o CI validarem o SEO.
 */
export function buildRobotsTxt(appEnv: string, siteUrl: string): string {
  if (appEnv === "homolog") {
    return "User-agent: *\nDisallow: /\n";
  }
  const sitemap = `${siteUrl.replace(/\/$/, "")}/sitemap-index.xml`;
  return `User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`;
}
