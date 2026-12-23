import { createContext, useContext, useMemo, useSyncExternalStore } from "react";
import type { ComponentType, MouseEvent } from "react";
import type { LinkProps, RouterLocation } from "./ui/index.ts";

export type RouteParams = Readonly<Record<string, string>>;

export interface Route {
  /** Parts that start with ":" are parameters, as in "/look/:slug". */
  path: string;
  page: ComponentType;
}

export interface RouterProps {
  routes: Route[];
  notFound: ComponentType;
}

const RouteParamsContext = createContext<RouteParams>({});
const listeners = new Set<() => void>();

/** On /both our own pages show inside a frame, and the page around them has the header. */
export const isFramed = typeof window !== "undefined" && window.parent !== window;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  window.addEventListener("hashchange", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
    window.removeEventListener("hashchange", listener);
  };
}

function currentAddress(): string {
  const { pathname, search, hash } = window.location;
  return pathname + search + hash;
}

function pathParts(path: string): string[] {
  return path.split("/").filter((part) => part !== "");
}

/** The parameters when the pathname fits the pattern, otherwise null. */
export function matchPath(pattern: string, pathname: string): RouteParams | null {
  const patternParts = pathParts(pattern);
  const actualParts = pathParts(pathname);
  if (patternParts.length !== actualParts.length) return null;

  const params: Record<string, string> = {};
  for (const [index, patternPart] of patternParts.entries()) {
    const actualPart = actualParts[index];
    if (actualPart === undefined) return null;
    if (!patternPart.startsWith(":")) {
      if (patternPart !== actualPart) return null;
      continue;
    }
    try {
      params[patternPart.slice(1)] = decodeURIComponent(actualPart);
    } catch {
      return null;
    }
  }
  return params;
}

export function navigate(to: string, options: { replace?: boolean } = {}): void {
  if (options.replace === true) {
    window.history.replaceState(null, "", to);
  } else {
    window.history.pushState(null, "", to);
    window.scrollTo(0, 0);
  }
  for (const listener of listeners) listener();
}

export function useLocation(): RouterLocation {
  const address = useSyncExternalStore(subscribe, currentAddress);
  return useMemo(() => {
    const url = new URL(address, window.location.origin);
    return { pathname: url.pathname, search: url.search, hash: url.hash };
  }, [address]);
}

/** A parameter of the current route, or null when the route has no such part. */
export function useRouteParam(name: string): string | null {
  return useContext(RouteParamsContext)[name] ?? null;
}

export function Link({ to, className, children }: LinkProps) {
  const { pathname } = useLocation();
  const isCurrent = to === pathname;
  // A frame has no address bar, and the address of a results page must not be lost.

  const followInPage = (event: MouseEvent<HTMLAnchorElement>) => {
    const opensElsewhere =
      event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (event.defaultPrevented || opensElsewhere || isFramed) return;
    event.preventDefault();
    // Loading the current page afresh clears what it remembers, such as a finished demo look.
    if (isCurrent) window.location.assign(to);
    else navigate(to);
  };

  return (
    <a
      href={to}
      target={isFramed ? "_top" : undefined}
      className={className}
      aria-current={isCurrent ? "page" : undefined}
      onClick={followInPage}
    >
      {children}
    </a>
  );
}

export function Router({ routes, notFound: NotFound }: RouterProps) {
  const { pathname } = useLocation();

  for (const route of routes) {
    const params = matchPath(route.path, pathname);
    if (params === null) continue;
    const RoutePage = route.page;
    // The key gives each address a fresh page, so no state leaks between slugs.
    return (
      <RouteParamsContext.Provider value={params}>
        <RoutePage key={pathname} />
      </RouteParamsContext.Provider>
    );
  }
  return <NotFound />;
}
