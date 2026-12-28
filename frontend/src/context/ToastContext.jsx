import { createContext, useState, useCallback, useContext } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback((type, message, duration = 4200) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    if (duration > 0) {
      setTimeout(() => dismiss(id), duration);
    }
  }, [dismiss]);

  const toast = {
    success: (msg) => push('success', msg),
    error: (msg) => push('error', msg, 5500),
    info: (msg) => push('info', msg),
  };

  const renderIcon = (type) => {
    if (type === 'success') return <CheckCircle2 size={18} color="#059669" style={{ flexShrink: 0, marginTop: 1 }} />;
    if (type === 'error') return <AlertCircle size={18} color="#e11d48" style={{ flexShrink: 0, marginTop: 1 }} />;
    return <Info size={18} color="#1d4ed8" style={{ flexShrink: 0, marginTop: 1 }} />;
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toast-container" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`} role={t.type === 'error' ? 'alert' : 'status'}>
            {renderIcon(t.type)}
            <div className="toast-msg">{t.message}</div>
            <button type="button" className="toast-close" onClick={() => dismiss(t.id)} aria-label="Dismiss notification">
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
};
