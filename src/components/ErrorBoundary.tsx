import React from 'react';
import { Heart, RotateCcw } from 'lucide-react';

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
    let message = 'Something went wrong while connecting to the wedding guestbook.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        message = parsed.error.includes('Quota exceeded')
          ? 'Our guestbook has reached today’s free read quota and will reset tomorrow.'
          : parsed.error;
      }
    } catch {
      if (error.message) message = error.message;
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen w-full items-center justify-center bg-[#FAF0E6] px-4 text-center">
          <div className="max-w-md rounded-3xl border border-[#D8B48A]/60 bg-[#FFFDF9] p-8 shadow-xl">
            <Heart className="mx-auto h-8 w-8 fill-[#A6264B] text-[#A6264B]" />
            <h1 className="mt-3 font-serif text-2xl font-semibold text-[#7A1C38]">
              Rafid &amp; Dilruba
            </h1>
            <p className="mt-2 font-sans text-sm text-[#4E3439]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#8B1E3F] px-5 py-2.5 text-sm font-medium text-white shadow-xs transition-transform hover:scale-[1.02] active:scale-95"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reload Invitation</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
