import { Component, type ErrorInfo, type ReactNode } from 'react';

interface SectionErrorBoundaryProps {
  sectionId: string;
  sectionLabel: string;
  children: ReactNode;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
}

export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  state: SectionErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SectionErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error is rendered gracefully inside this section fallback without crashing the whole page.
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <section
          id={this.props.sectionId}
          aria-live="polite"
          className="relative z-10 scroll-mt-16 border-t border-white/[0.08] bg-[#03060E]"
        >
          <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 lg:px-12">
            <div className="quorum-glass-panel rounded-xl p-8 sm:p-10">
              <p className="font-mono text-xs text-[#7BA9FF]">{this.props.sectionLabel}</p>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight text-[#F2F6FF]">
                This section needs a quick reload
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#A8BAD8]">
                A module could not be loaded (for example, after an app update or brief connection
                drop). Reload the page to fetch the latest version.
              </p>
              <button
                type="button"
                onClick={this.handleReload}
                className="quorum-cta mt-6 inline-flex min-h-[44px] cursor-pointer items-center rounded-md px-6 py-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4F8BFF]"
              >
                Reload Page
              </button>
            </div>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
