import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Error inesperado al cargar la aplicación.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('AgroTurno ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let readable = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed?.error) readable = parsed.error;
      } catch {
        // plain error message
      }

      return (
        <div className="min-h-screen bg-[#F7F8F6] text-[#17211B] flex items-center justify-center p-6">
          <div className="w-full max-w-md bg-white border border-[#DFE4DC] rounded-2xl p-6">
            <h1 className="font-display text-xl font-bold text-[#17211B]">
              Algo interrumpió la sesión
            </h1>
            <p className="mt-2 text-sm text-[#526157] leading-relaxed">
              No pudimos completar la operación solicitada. Revisa tu conexión o recarga la aplicación para continuar gestionando tu agenda.
            </p>
            <p className="mt-3 text-xs font-mono text-[#991B1B] bg-[#FEEEEE] rounded-lg p-3 break-words">
              {readable}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#1F5B3F] text-white text-sm font-medium hover:bg-[#174630] transition-colors cursor-pointer"
            >
              Recargar AgroTurno
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
