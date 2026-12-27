import { Component, type ReactNode } from 'react';

/** Shows a short message instead of a blank page if React fails to render. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <p style={{ padding: 24, textAlign: 'center' }}>Something went wrong. Please reload the page.</p>;
  }
}
