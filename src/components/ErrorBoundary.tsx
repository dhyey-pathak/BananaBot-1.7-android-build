import React from "react";
import { BananaMark } from "./BananaArt";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || "Something went sideways." };
  }

  componentDidCatch(error: Error) {
    console.error("Bananabot UI error:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{ backgroundColor: "var(--bb-bg)", color: "var(--bb-ink)" }}
        >
          <div className="paper-sheet torn-card stamp-shadow-lg max-w-md w-full p-8 text-center">
            <BananaMark size={44} className="mx-auto mb-4" />
            <h1 className="font-display text-2xl font-bold mb-2">Well, we slipped.</h1>
            <p className="text-sm mb-6" style={{ color: "var(--bb-paper-muted)" }}>
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-bold rounded-md cursor-pointer transition-transform active:translate-y-0.5"
              style={{
                backgroundColor: "var(--bb-accent)",
                color: "var(--bb-accent-ink)",
                border: "2px solid #242321",
              }}
            >
              Reload Bananabot
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
