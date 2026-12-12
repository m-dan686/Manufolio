import React from "react";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[ERROR BOUNDARY] Uncaught UI error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{ backgroundColor: "var(--bg-primary)", color: "var(--text-primary)" }}
        >
          <div
            className="max-w-lg w-full p-8 rounded-3xl border-2 text-center space-y-4 shadow-2xl"
            style={{ backgroundColor: "var(--card-bg)", borderColor: "var(--orange)" }}
          >
            <div className="text-xs font-mono font-bold uppercase tracking-widest text-[var(--orange)]">
              Application Recovery
            </div>
            <h1 className="text-2xl font-extrabold">Something went wrong</h1>
            <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
              {this.state.error?.message || "An unexpected rendering error occurred."}
            </p>
            <div className="flex justify-center gap-3 pt-2">
              <button
                onClick={() => this.setState({ hasError: false, error: null })}
                className="px-5 py-2.5 rounded-xl text-xs font-mono font-bold text-white bg-[var(--green)] border-none cursor-pointer"
              >
                Try Again
              </button>
              <button
                onClick={() => window.location.assign("/")}
                className="px-5 py-2.5 rounded-xl text-xs font-mono font-bold border border-[var(--border-neutral)] bg-transparent text-[var(--text-primary)] cursor-pointer"
              >
                Return Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
