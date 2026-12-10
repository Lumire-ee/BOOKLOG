export const preloadHomePage = () => import("@/pages/HomePage");
export const preloadDiscoverPage = () => import("@/pages/DiscoverPage");
export const preloadSearchPage = () => import("@/pages/SearchPage");
export const preloadStatsPage = () => import("@/pages/StatsPage");

export function preloadTabRoute(to: string): void {
  if (to === "/home") void preloadHomePage();
  else if (to === "/discover") void preloadDiscoverPage();
  else if (to === "/stats") void preloadStatsPage();
  else if (to === "/search") void preloadSearchPage();
}
