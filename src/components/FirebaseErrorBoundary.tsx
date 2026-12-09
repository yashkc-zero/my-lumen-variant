import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let friendly = 'Something unexpected interrupted cloud sync.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('quota')) {
          friendly =
            'Daily free-tier Firestore quota reached. Your local data is safe and quota resets at midnight Pacific.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          friendly = 'Cloud sync permission check failed. Please sign in again to refresh your session.';
        } else {
          friendly = parsed.error;
        }
      }
    } catch {
      if (error.message) friendly = error.message;
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: Error): void {
    console.error('Lumen ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen lumen-canvas flex items-center justify-center p-6 text-[#18181A] dark:text-[#FAF7F0]">
          <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-6 max-w-md w-full space-y-4">
            <p className="text-xs font-mono tracking-[0.14em] font-bold text-[#C81E4B] dark:text-[#FF94C2]">
              SYNC NOTICE
            </p>
            <h1 className="text-2xl font-display font-extrabold">Lumen paused to protect your data</h1>
            <p className="text-sm opacity-80">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-4 py-2.5 text-xs font-display font-extrabold"
            >
              Reload Lumen
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
