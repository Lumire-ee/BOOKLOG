const MAIN_NAV_ROUTES = new Set(["/home", "/discover", "/stats"]);

export function isMobileBottomNavRoute(pathname: string): boolean {
  return MAIN_NAV_ROUTES.has(pathname);
}
