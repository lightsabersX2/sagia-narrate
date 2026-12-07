import React from "react";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  declare props: { children: React.ReactNode };
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : "An unexpected error occurred.",
    };
  }

  componentDidCatch(error: unknown) {
    console.error("Sagia Narrate error boundary caught:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-bg-beige text-text-burgundy p-6">
          <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-lg border border-text-burgundy/10 text-center flex flex-col gap-4">
            <h1 className="font-serif text-2xl font-semibold">Something went wrong</h1>
            <p className="text-sm opacity-75">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mx-auto px-5 py-2.5 rounded-full bg-accent-lime font-semibold text-sm hover:opacity-90 transition-opacity cursor-pointer"
            >
              Reload Sagia Narrate
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
