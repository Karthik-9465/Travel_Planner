import React from "react";
import { Button } from "./Button";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-sand-50">
          <div className="card-surface max-w-md w-full p-8 text-center">
            <h2 className="text-lg font-semibold text-navy-900">Something went wrong</h2>
            <p className="text-sm text-slate-600 mt-2">{this.state.message || "Unexpected rendering error."}</p>
            <Button className="mt-5" onClick={() => window.location.reload()}>
              Reload Application
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
