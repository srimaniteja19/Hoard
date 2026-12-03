"use client";

import React, { Component, ReactNode } from "react";
import { ShieldAlert, RotateCcw } from "lucide-react";

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class LedgerErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("[LedgerErrorBoundary] Uncaught ledger component error:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="lg-error-boundary" role="alert">
          <div className="lg-error-boundary__icon">
            <ShieldAlert size={22} strokeWidth={2} aria-hidden="true" />
          </div>
          <h3 className="lg-error-boundary__title">
            {this.props.fallbackTitle || "Financial Module Unavailable"}
          </h3>
          <p className="lg-error-boundary__copy">
            {this.state.error?.message ||
              "An unexpected rendering issue occurred. Retry to recover without losing your ledger data."}
          </p>
          <button
            type="button"
            className="btn-ledger btn-ledger-primary"
            onClick={this.handleReset}
          >
            <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
            Retry Module
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
