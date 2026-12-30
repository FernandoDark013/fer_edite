import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  error: Error | null;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error('Erro ao inicializar o editor:', error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#0B0D12] p-6 text-[#E6E9F0]">
          <div className="w-full max-w-md rounded-xl border border-[#2A3142] bg-[#12151D] p-6">
            <h1 className="text-lg font-semibold text-white">
              Não foi possível abrir o editor
            </h1>
            <p className="mt-2 text-sm text-[#9DA7B8]">
              Ocorreu um erro ao iniciar a aplicação no navegador.
            </p>
            <p className="mt-3 rounded-lg bg-[#0B0D12] p-3 font-mono text-xs text-rose-300 break-words">
              {this.state.error.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 w-full rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  rootEl.dataset.booted = 'true';
  createRoot(rootEl).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>
  );
}
