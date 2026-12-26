/* eslint-disable @typescript-eslint/no-explicit-any -- route search, loader and params values are typed per page, as TanStack Router typed them for each route. */
/**
 * Small adapter so the pages moved in from the companion app (written for
 * TanStack Router) run on the main app's React Router without rewriting each
 * page. It covers only what those pages use: createFileRoute options (head,
 * validateSearch, beforeLoad, loader, component), Link with search/hash and
 * active styling, useNavigate, redirect, notFound, Outlet and useLocation.
 */
import {
  Component as ReactComponent,
  createContext,
  forwardRef,
  Suspense,
  useContext,
  useEffect,
  useState,
  type ComponentType,
  type ErrorInfo,
  type ReactNode,
} from "react";
import {
  Link as RRLink,
  NavLink as RRNavLink,
  Navigate,
  Outlet as RROutlet,
  useLocation as useRRLocation,
  useNavigate as useRRNavigate,
  useParams as useRRParams,
} from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import "./styles/companion.css";

type SearchValue = string | number | boolean | undefined | null;
type Search = Record<string, SearchValue>;

/** Where the companion's own sign-in pages now point in the main app. */
const SIGN_IN_PATHS: Record<string, string> = {
  "/auth": "/login",
  "/partnerships/auth": "/partnerships/join",
};

function mapPath(to: string) {
  return SIGN_IN_PATHS[to] ?? to;
}

export function buildHref(to: string, search?: Search, hash?: string) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    params.set(key, String(value));
  }
  const query = params.toString();
  return `${mapPath(to)}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`;
}

export type LinkProps = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  to: string;
  search?: Search;
  hash?: string;
  params?: Record<string, string>;
  replace?: boolean;
  preload?: unknown;
  activeOptions?: { exact?: boolean };
  activeProps?: { className?: string };
  children?: ReactNode;
};

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  { to, search, hash, params, replace, preload: _preload, activeOptions, activeProps, className, ...rest },
  ref,
) {
  let path = to;
  for (const [key, value] of Object.entries(params ?? {})) path = path.replace(`$${key}`, value);
  const href = buildHref(path, search, hash);
  // Signing in or registering brings the member back to the page they came from.
  const here = useRRLocation();
  const state = /^\/(login|register)/.test(href) ? { from: here.pathname + here.search } : undefined;
  if (activeProps) {
    return (
      <RRNavLink
        ref={ref}
        to={href}
        replace={replace}
        end={activeOptions?.exact ?? false}
        className={({ isActive }) =>
          [className, isActive ? activeProps.className : ""].filter(Boolean).join(" ")
        }
        {...rest}
      />
    );
  }
  return <RRLink ref={ref} to={href} replace={replace} state={state} className={className} {...rest} />;
});

export function useNavigate() {
  const navigate = useRRNavigate();
  return (options: { to: string; search?: Search; hash?: string; replace?: boolean }) => {
    const href = buildHref(options.to, options.search, options.hash);
    const from = window.location.pathname + window.location.search;
    navigate(href, {
      replace: options.replace,
      state: href.startsWith("/login") ? { from } : undefined,
    });
    return Promise.resolve();
  };
}

export const Outlet = RROutlet;

export function useLocation() {
  return useRRLocation();
}

class RedirectSignal {
  constructor(public to: string) {}
}
class NotFoundSignal {}

export function redirect(options: { to: string; search?: Search }) {
  return new RedirectSignal(buildHref(options.to, options.search));
}

export function notFound() {
  return new NotFoundSignal();
}

export type ErrorComponentProps = { error: Error; reset: () => void };

type RouteOptions = {
  ssr?: boolean;
  head?: (ctx: { loaderData?: any; params?: any }) => {
    meta?: Array<Record<string, string | undefined>>;
  };
  validateSearch?: (search: Record<string, unknown>) => any;
  beforeLoad?: (ctx: { location: { pathname: string } }) => unknown | Promise<unknown>;
  loader?: (ctx: { params: any; context: any }) => unknown | Promise<unknown>;
  component?: ComponentType;
  pendingComponent?: ComponentType;
  errorComponent?: ComponentType<ErrorComponentProps>;
  notFoundComponent?: ComponentType;
};

type RouteState = { loaderData: unknown; context: unknown };
const RouteStateContext = createContext<RouteState>({ loaderData: undefined, context: {} });

export type CompanionRoute = RouteOptions & {
  path: string;
  useSearch: () => any;
  useLoaderData: () => any;
  useRouteContext: () => any;
  useParams: () => any;
  Page: ComponentType;
};

function applyHead(head: RouteOptions["head"], loaderData: unknown, params: unknown) {
  if (!head) return;
  const meta = head({ loaderData, params }).meta ?? [];
  const title = meta.find((m) => m.title)?.title;
  if (title) document.title = title;
  const description = meta.find((m) => m.name === "description")?.content;
  if (description) {
    let tag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.name = "description";
      document.head.appendChild(tag);
    }
    tag.content = description;
  }
}

export function createFileRoute(path: string) {
  return (options: RouteOptions): CompanionRoute => {
    const route: CompanionRoute = {
      ...options,
      path,
      useSearch: () => {
        const { search } = useRRLocation();
        const raw = Object.fromEntries(new URLSearchParams(search));
        return options.validateSearch ? options.validateSearch(raw) : raw;
      },
      useLoaderData: () => useContext(RouteStateContext).loaderData,
      useRouteContext: () => useContext(RouteStateContext).context,
      useParams: () => useRRParams(),
      Page: () => <RoutePage route={route} />,
    };
    return route;
  };
}

function RoutePage({ route }: { route: CompanionRoute }) {
  const location = useRRLocation();
  const params = useRRParams();
  // TanStack Router gave every loader the app's query client through its context.
  const queryClient = useQueryClient();
  const [state, setState] = useState<
    | { status: "loading" }
    | { status: "ready"; value: RouteState }
    | { status: "redirect"; to: string }
    | { status: "notFound" }
    | { status: "error"; error: Error }
  >(() =>
    route.beforeLoad || route.loader
      ? { status: "loading" }
      : { status: "ready", value: { loaderData: undefined, context: { queryClient } } },
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    // Keep showing the page while checks re-run on a new address, so nested pages don't flash.
    setState((current) => (current.status === "ready" ? current : { status: "loading" }));
    (async () => {
      try {
        const extra = (await route.beforeLoad?.({ location })) ?? {};
        const context = { queryClient, ...(extra as Record<string, unknown>) };
        const loaderData = await route.loader?.({ params, context });
        if (!active) return;
        applyHead(route.head, loaderData, params);
        setState({ status: "ready", value: { loaderData, context } });
      } catch (cause) {
        if (!active) return;
        if (cause instanceof RedirectSignal) setState({ status: "redirect", to: cause.to });
        else if (cause instanceof NotFoundSignal) setState({ status: "notFound" });
        else setState({ status: "error", error: cause instanceof Error ? cause : new Error(String(cause)) });
      }
    })();
    return () => {
      active = false;
    };
    // Re-run when the page's address changes, as TanStack Router would.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, location.search, attempt]);

  if (state.status === "loading") {
    const Pending = route.pendingComponent;
    return Pending ? <Pending /> : <PageLoading />;
  }
  if (state.status === "redirect") {
    const from = location.pathname + location.search;
    return <Navigate to={state.to} replace state={state.to.startsWith("/login") ? { from } : undefined} />;
  }
  if (state.status === "notFound") {
    const NotFound = route.notFoundComponent;
    return NotFound ? <NotFound /> : <div className="p-10 text-center">Page not found</div>;
  }
  if (state.status === "error") {
    const ErrorView = route.errorComponent;
    return ErrorView ? (
      <ErrorView error={state.error} reset={() => setAttempt((n) => n + 1)} />
    ) : (
      <div className="p-10 text-center">Something went wrong: {state.error.message}</div>
    );
  }
  const Component = route.component ?? RROutlet;
  return (
    <RouteStateContext.Provider value={state.value}>
      <PageErrorBoundary resetKey={location.pathname} fallback={route.errorComponent}>
        <Suspense fallback={<PageLoading />}>
          <Component />
        </Suspense>
      </PageErrorBoundary>
    </RouteStateContext.Provider>
  );
}

function PageLoading() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
      Loading…
    </div>
  );
}

/** Keeps an error on one of these pages from blanking the whole site, as a route error would in TanStack Router. */
class PageErrorBoundary extends ReactComponent<
  { resetKey: string; fallback?: ComponentType<ErrorComponentProps>; children: ReactNode },
  { error: Error | null; key: string }
> {
  state = { error: null as Error | null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  static getDerivedStateFromProps(
    props: { resetKey: string },
    state: { error: Error | null; key: string },
  ) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[companion page]", error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const Fallback = this.props.fallback;
    const reset = () => this.setState({ error: null });
    return Fallback ? (
      <Fallback error={error} reset={reset} />
    ) : (
      <div className="mx-auto max-w-xl p-10 text-center">
        <p className="font-medium">This page could not load.</p>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <button type="button" className="mt-4 text-sm underline" onClick={reset}>
          Try again
        </button>
      </div>
    );
  }
}
