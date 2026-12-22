import { Component } from 'react';
import logo from '../assets/itm-logo/itm-branding.png';

// Full-screen loader (first visit / session check)
export function LoadingScreen({ text = 'Loading ITM LMS 2.0…' }) {
  return (
    <div className="loading-screen" role="status" aria-live="polite">
      <img src={logo} alt="ITM Gwalior" /><i className="spinner" /><span>{text}</span>
    </div>
  );
}

// Shown while a page's code is being fetched. Appears only if loading takes a moment (no flash on fast loads).
export function PageLoader() {
  return <div className="page-loader" role="status" aria-live="polite"><i className="spinner" /><span>Loading…</span></div>;
}

// If a page fails to load (network problem, new deployment) show a clear message instead of a blank screen.
export class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page"><div className="alert alert--error">
        <strong>This page could not be loaded.</strong> Please check your connection and try again.
        <div className="btn-row" style={{ marginTop: 10 }}><button className="btn" onClick={() => window.location.reload()}>Reload</button></div>
      </div></div>
    );
  }
}
