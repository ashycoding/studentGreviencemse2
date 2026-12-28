import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getHomeRouteForRole } from '../utils/constants';
import { extractApiError } from '../utils/format';

const Login = () => {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (error) setError('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const user = await login(form.email.trim(), form.password);
      toast.success(`Welcome back, ${user.name}`);
      const target = location.state?.from || getHomeRouteForRole(user.role);
      navigate(target, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-side">
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', color: '#fff' }}>
          <div className="brand-mark">
            <ShieldCheck size={19} />
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem' }}>
            CampusResolve
          </span>
        </Link>

        <div>
          <h2>University grievance resolution, streamlined.</h2>
          <p>
            Access your role-based workspace to submit concerns, track status timelines, collaborate with departments,
            and monitor campus-wide resolution metrics.
          </p>
          <ul className="auth-highlights">
            <li><CheckCircle2 size={17} color="#34d399" /> Instant tracking IDs &amp; activity audit trails</li>
            <li><CheckCircle2 size={17} color="#34d399" /> Dedicated student, officer &amp; admin workspaces</li>
            <li><CheckCircle2 size={17} color="#34d399" /> Role-protected communication &amp; internal notes</li>
          </ul>
        </div>

        <p style={{ fontSize: '0.8125rem', color: '#64748b', marginTop: 0 }}>
          Protected by role-based JWT authentication.
        </p>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card">
          <h1>Sign in</h1>
          <p className="auth-sub">Enter your university account credentials to continue.</p>

          {error && (
            <div className="alert alert-danger" role="alert" style={{ marginBottom: '1rem' }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={onSubmit} className="stack-sm" noValidate>
            <div className="form-field">
              <label htmlFor="login-email" className="form-label">
                Email address<span className="required">*</span>
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                className="input"
                placeholder="you@university.edu"
                autoComplete="email"
                value={form.email}
                onChange={onChange}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="login-password" className="form-label">
                Password<span className="required">*</span>
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                className="input"
                placeholder="Enter your password"
                autoComplete="current-password"
                value={form.password}
                onChange={onChange}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting} style={{ marginTop: '0.5rem' }}>
              {submitting ? (
                <>
                  <Loader2 size={16} className="spin" />
                  Signing in...
                </>
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          <p className="auth-switch">
            New student? <Link to="/register">Create an account</Link>
          </p>
          <p className="auth-switch" style={{ marginTop: '0.5rem' }}>
            <Link to="/" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>← Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Login;
