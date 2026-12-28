import { Inbox, AlertTriangle } from 'lucide-react';

export const EmptyState = ({ icon: Icon = Inbox, title, description, action }) => (
  <div className="empty-state">
    <div className="empty-icon" aria-hidden="true">
      <Icon size={22} />
    </div>
    <h3>{title}</h3>
    {description && <p>{description}</p>}
    {action && <div style={{ marginTop: '0.5rem' }}>{action}</div>}
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div className="card">
    <div className="empty-state">
      <div className="empty-icon" style={{ background: 'var(--danger-50)', color: 'var(--danger-600)' }}>
        <AlertTriangle size={22} />
      </div>
      <h3>Unable to load data</h3>
      <p>{message || 'An unexpected error occurred while reaching the server.'}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry} style={{ marginTop: '0.5rem' }}>
          Try again
        </button>
      )}
    </div>
  </div>
);
