import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/** Captura falhas de renderização e oferece recarregar, sem expor o stack trace. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ParadoxMujun] Erro inesperado de renderização', {
      message: error.message,
      componentStack: info.componentStack,
    });
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="screen" role="alert">
        <div className="screen-card">
          <h1>Algo deu errado</h1>
          <p>O aplicativo encontrou um erro inesperado.</p>
          <div>
            <button type="button" className="btn btn-primary" onClick={this.handleReload}>
              Recarregar aplicativo
            </button>
          </div>
        </div>
      </main>
    );
  }
}
