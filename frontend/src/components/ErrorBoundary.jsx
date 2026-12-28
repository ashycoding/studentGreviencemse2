import React from 'react';
import { AlertTriangle } from 'lucide-react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    // Error boundary prevents blank white screen on unexpected render failures
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="page-loader" style={{ minHeight: '100vh', padding: '2rem' }}>
          <div className="card" style={{ maxWidth: 440, width: '100%' }}>
            <div className="empty-state">
              <div className="empty-icon" style={{ background: 'var(--danger-50)', color: 'var(--danger-600)' }}>
                <AlertTriangle size={22} />
              </div>
              <h3>Something went wrong</h3>
              <p>An unexpected error interrupted this page. Please reload to continue.</p>
              <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
                Reload application
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
