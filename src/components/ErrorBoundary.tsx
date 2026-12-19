import { Component, type ReactNode } from 'react';

/** A calm page instead of a blank screen if something breaks. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="centre">
        <h1>Something went wrong on our side</h1>
        <p>It was not anything you did. If someone is asking you for money, do not send it yet.</p>
        <p>If you already sent money, call your bank now using the number on your card.</p>
        <p><a className="btn" href="/">Start again</a></p>
      </main>
    );
  }
}
