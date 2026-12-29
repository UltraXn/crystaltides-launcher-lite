import { Component, ErrorInfo, ReactNode } from 'react';
import { logFrontend } from '../../services/logger';
import { uiText } from '../../i18n/uiText';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  copied: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    copied: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    const message = error?.message ?? 'Unknown error';
    const stack = error?.stack ?? 'N/A';
    const componentStack = errorInfo?.componentStack ?? 'N/A';
    logFrontend(
      'ERROR',
      `[ErrorBoundary] Uncaught application crash: ${message}\nStack: ${stack}\nComponent: ${componentStack}`,
    );
  }

  private readonly handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  private readonly handleCopy = async () => {
    const text = [
      `Error: ${this.state.error?.message ?? 'Unknown error'}`,
      `Stack:\n${this.state.error?.stack ?? 'N/A'}`,
      `Component Stack:\n${this.state.errorInfo?.componentStack ?? 'N/A'}`,
    ].join('\n\n');

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        this.setState({ copied: true });
        setTimeout(() => this.setState({ copied: false }), 2000);
      }
    } catch {
      // Ignorar fallo de portapapeles
    }
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div role="alert" className="papyrus-modal-overlay ui-crashed">
          <div className="ui-dialog ui-report">
            <div>
              <h1>{uiText().somethingWrong}</h1>
              <p>{uiText().unexpectedUiError}</p>
            </div>

            {this.state.error?.message && (
              <div className="ui-report-log">
                <pre>{this.state.error.message}</pre>
              </div>
            )}

            <div className="ui-report-actions">
              <button type="button" className="ui-btn quiet" onClick={this.handleCopy}>
                {this.state.copied ? uiText().copied : uiText().copyDetails}
              </button>
              <button type="button" className="ui-btn primary" onClick={this.handleReload}>
                {uiText().retry}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
