import { Component, ErrorInfo, ReactNode } from 'react';
import { Badge, Button, Card } from './ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Top-level React Error Boundary catching render and lazy chunk errors (500 recovery view).
 */
class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('Unhandled application error:', error, errorInfo);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen w-full flex-col items-center justify-center bg-[var(--surface-page)] px-6 text-center text-[var(--ink-primary)]"
        >
          <Card variant="elevated" padding="lg" className="max-w-md w-full">
            <Badge variant="error" size="md">
              500 Error &middot; Something went wrong
            </Badge>
            <h1 className="mt-4 text-2xl font-display font-bold mb-3 text-[var(--ink-primary)]">
              We hit an unexpected issue
            </h1>
            <p className="text-sm text-[var(--ink-secondary)] mb-6">{this.state.errorMessage}</p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button variant="primary" onClick={this.handleReset}>
                Try again
              </Button>
              <a
                href="/"
                className="rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-4 py-2 text-sm font-semibold text-[var(--ink-primary)] transition-opacity hover:opacity-90"
              >
                Go home
              </a>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
