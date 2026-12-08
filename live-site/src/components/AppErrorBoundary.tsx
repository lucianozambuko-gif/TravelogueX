import React from "react";

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  latestConsoleError: string | null;
}

/**
 * Top-level error boundary that catches render/runtime errors anywhere in the
 * React tree and shows a friendly recovery panel. Also captures the latest
 * console / window error so the user can share it when reporting the issue.
 */
class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  private originalConsoleError: typeof console.error | null = null;
  private windowErrorHandler: ((event: ErrorEvent) => void) | null = null;
  private rejectionHandler:
    | ((event: PromiseRejectionEvent) => void)
    | null = null;

  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      latestConsoleError: null,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidMount() {
    // Capture latest console.error so we can display it in the recovery panel.
    this.originalConsoleError = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      try {
        const message = args
          .map((a) => {
            if (a instanceof Error) return `${a.name}: ${a.message}`;
            if (typeof a === "string") return a;
            try {
              return JSON.stringify(a);
            } catch {
              return String(a);
            }
          })
          .join(" ");
        this.setState({ latestConsoleError: message });
      } catch {
        // ignore
      }
      this.originalConsoleError?.(...args);
    };

    this.windowErrorHandler = (event: ErrorEvent) => {
      this.setState({
        latestConsoleError:
          event.error?.stack || event.message || "Unknown window error",
      });
    };
    this.rejectionHandler = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message =
        reason instanceof Error
          ? reason.stack || reason.message
          : typeof reason === "string"
            ? reason
            : (() => {
                try {
                  return JSON.stringify(reason);
                } catch {
                  return String(reason);
                }
              })();
      this.setState({ latestConsoleError: `Unhandled rejection: ${message}` });
    };

    window.addEventListener("error", this.windowErrorHandler);
    window.addEventListener("unhandledrejection", this.rejectionHandler);
  }

  componentWillUnmount() {
    if (this.originalConsoleError) {
      console.error = this.originalConsoleError;
    }
    if (this.windowErrorHandler) {
      window.removeEventListener("error", this.windowErrorHandler);
    }
    if (this.rejectionHandler) {
      window.removeEventListener("unhandledrejection", this.rejectionHandler);
    }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ errorInfo });
    // Surface to console for devtools / Lovable log capture.
    this.originalConsoleError?.("AppErrorBoundary caught:", error, errorInfo);
  }

  private handleReloadDependencies = () => {
    try {
      // Best-effort: clear any cached module state via Service Worker + storage.
      if ("caches" in window) {
        caches.keys().then((keys) => {
          keys.forEach((key) => caches.delete(key));
        });
      }
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => r.unregister());
        });
      }
    } catch {
      // ignore
    }
    // Force a cache-busting reload so Vite re-bundles dependencies.
    const url = new URL(window.location.href);
    url.searchParams.set("_reload", Date.now().toString());
    window.location.replace(url.toString());
  };

  private handleCopyDetails = async () => {
    const { error, errorInfo, latestConsoleError } = this.state;
    const report = [
      `Error: ${error?.name ?? "Unknown"}: ${error?.message ?? ""}`,
      "",
      "Stack:",
      error?.stack ?? "(no stack)",
      "",
      "Component stack:",
      errorInfo?.componentStack ?? "(no component stack)",
      "",
      "Latest console error:",
      latestConsoleError ?? "(none captured)",
      "",
      `URL: ${window.location.href}`,
      `User agent: ${navigator.userAgent}`,
      `Time: ${new Date().toISOString()}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(report);
    } catch {
      // Fallback: open a prompt so the user can copy manually.
      window.prompt("Copy error details:", report);
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { error, latestConsoleError } = this.state;

    return (
      <div
        role="alert"
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1.5rem",
          backgroundColor: "hsl(222 47% 6%)",
          color: "hsl(210 40% 96%)",
          fontFamily:
            "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        }}
      >
        <div
          style={{
            maxWidth: "640px",
            width: "100%",
            border: "1px solid hsl(217 33% 18%)",
            borderRadius: "12px",
            backgroundColor: "hsl(222 47% 9%)",
            padding: "1.75rem",
            boxShadow: "0 20px 60px -20px rgba(0,0,0,0.6)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.75rem",
              marginBottom: "0.5rem",
            }}
          >
            <span
              aria-hidden
              style={{
                display: "inline-flex",
                width: "36px",
                height: "36px",
                borderRadius: "999px",
                backgroundColor: "hsl(0 72% 50% / 0.15)",
                color: "hsl(0 84% 70%)",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "20px",
                fontWeight: 700,
              }}
            >
              !
            </span>
            <h1 style={{ fontSize: "1.25rem", fontWeight: 600, margin: 0 }}>
              App failed to load
            </h1>
          </div>

          <p
            style={{
              color: "hsl(215 20% 70%)",
              margin: "0 0 1.25rem 0",
              fontSize: "0.95rem",
              lineHeight: 1.5,
            }}
          >
            Something went wrong while starting the app. This is often caused by
            a stale dependency cache after a recent update. Reloading
            dependencies usually fixes it.
          </p>

          <div
            style={{
              display: "flex",
              gap: "0.5rem",
              flexWrap: "wrap",
              marginBottom: "1.25rem",
            }}
          >
            <button
              onClick={this.handleReloadDependencies}
              style={{
                backgroundColor: "hsl(210 100% 56%)",
                color: "hsl(0 0% 100%)",
                border: "none",
                borderRadius: "8px",
                padding: "0.6rem 1rem",
                fontWeight: 600,
                cursor: "pointer",
                fontSize: "0.9rem",
              }}
            >
              Reload dependencies
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{
                backgroundColor: "transparent",
                color: "hsl(210 40% 96%)",
                border: "1px solid hsl(217 33% 22%)",
                borderRadius: "8px",
                padding: "0.6rem 1rem",
                fontWeight: 500,
                cursor: "pointer",
                fontSize: "0.9rem",
              }}
            >
              Simple refresh
            </button>
            <button
              onClick={this.handleCopyDetails}
              style={{
                backgroundColor: "transparent",
                color: "hsl(210 40% 96%)",
                border: "1px solid hsl(217 33% 22%)",
                borderRadius: "8px",
                padding: "0.6rem 1rem",
                fontWeight: 500,
                cursor: "pointer",
                fontSize: "0.9rem",
              }}
            >
              Copy details
            </button>
          </div>

          <details
            style={{
              backgroundColor: "hsl(222 47% 7%)",
              border: "1px solid hsl(217 33% 16%)",
              borderRadius: "8px",
              padding: "0.75rem 1rem",
            }}
          >
            <summary
              style={{
                cursor: "pointer",
                color: "hsl(215 20% 75%)",
                fontSize: "0.85rem",
                fontWeight: 500,
              }}
            >
              Latest error details
            </summary>
            <div style={{ marginTop: "0.75rem" }}>
              <p
                style={{
                  margin: "0 0 0.25rem 0",
                  fontSize: "0.75rem",
                  color: "hsl(215 20% 60%)",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Runtime error
              </p>
              <pre
                style={{
                  margin: 0,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  fontSize: "0.8rem",
                  color: "hsl(0 84% 80%)",
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, Monaco, monospace",
                  maxHeight: "180px",
                  overflow: "auto",
                }}
              >
                {error?.stack || error?.message || "(no error captured)"}
              </pre>

              <p
                style={{
                  margin: "1rem 0 0.25rem 0",
                  fontSize: "0.75rem",
                  color: "hsl(215 20% 60%)",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Latest console output
              </p>
              <pre
                style={{
                  margin: 0,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-word",
                  fontSize: "0.8rem",
                  color: "hsl(45 90% 75%)",
                  fontFamily:
                    "ui-monospace, SFMono-Regular, Menlo, Monaco, monospace",
                  maxHeight: "120px",
                  overflow: "auto",
                }}
              >
                {latestConsoleError || "(none captured)"}
              </pre>
            </div>
          </details>
        </div>
      </div>
    );
  }
}

export default AppErrorBoundary;
