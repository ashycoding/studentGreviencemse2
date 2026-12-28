import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getHomeRouteForRole } from '../utils/constants';
import { extractApiError, extractFieldErrors } from '../utils/format';

const Register = () => {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', studentId: '', password: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    if (error) setError('');
  };

  const validate = () => {
    const errs = {};
    if (form.name.trim().length < 2) errs.name = 'Full name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = 'Enter a valid email address.';
    if (form.studentId.trim() && form.studentId.trim().length < 3) {
      errs.studentId = 'Student ID must be at least 3 characters.';
    }
    if (form.password.length < 8) {
      errs.password = 'Password must be at least 8 characters.';
    } else if (!/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      errs.password = 'Include at least one letter and one number.';
    }
    if (form.password !== form.confirmPassword) {
      errs.confirmPassword = 'Passwords do not match.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        ...(form.studentId.trim() ? { studentId: form.studentId.trim() } : {}),
      };
      const user = await register(payload);
      toast.success('Account created successfully.');
      navigate(getHomeRouteForRole(user.role), { replace: true });
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(extractApiError(err, 'Registration failed. Please check your details.'));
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
          <h2>Raise concerns directly with the right department.</h2>
          <p>
            Create your student account to submit grievances, receive tracking numbers, view officer updates, and
            reopen unresolved issues anytime.
          </p>
          <ul className="auth-highlights">
            <li><CheckCircle2 size={17} color="#34d399" /> Private dashboard — only you see your cases</li>
            <li><CheckCircle2 size={17} color="#34d399" /> Full status history from submission to resolution</li>
            <li><CheckCircle2 size={17} color="#34d399" /> Direct comment thread with assigned officers</li>
          </ul>
        </div>

        <p style={{ fontSize: '0.8125rem', color: '#64748b', marginTop: 0 }}>
          Officer and admin accounts are provisioned by your university administrator.
        </p>
      </div>

      <div className="auth-form-panel">
        <div className="auth-card">
          <h1>Create student account</h1>
          <p className="auth-sub">Register to submit and track university grievances.</p>

          {error && (
            <div className="alert alert-danger" role="alert" style={{ marginBottom: '1rem' }}>
              <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={onSubmit} className="stack-sm" noValidate>
            <div className="form-field">
              <label htmlFor="reg-name" className="form-label">
                Full name<span className="required">*</span>
              </label>
              <input
                id="reg-name"
                name="name"
                type="text"
                className={`input ${fieldErrors.name ? 'is-invalid' : ''}`}
                placeholder="e.g. Priya Sharma"
                autoComplete="name"
                value={form.name}
                onChange={onChange}
                required
              />
              {fieldErrors.name && <span className="form-error">{fieldErrors.name}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="reg-email" className="form-label">
                University email<span className="required">*</span>
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                className={`input ${fieldErrors.email ? 'is-invalid' : ''}`}
                placeholder="you@university.edu"
                autoComplete="email"
                value={form.email}
                onChange={onChange}
                required
              />
              {fieldErrors.email && <span className="form-error">{fieldErrors.email}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="reg-student-id" className="form-label">
                Student / Roll ID <span className="form-hint">(optional)</span>
              </label>
              <input
                id="reg-student-id"
                name="studentId"
                type="text"
                className={`input ${fieldErrors.studentId ? 'is-invalid' : ''}`}
                placeholder="e.g. CS2026-042"
                value={form.studentId}
                onChange={onChange}
              />
              {fieldErrors.studentId && <span className="form-error">{fieldErrors.studentId}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="reg-password" className="form-label">
                Password<span className="required">*</span>
              </label>
              <input
                id="reg-password"
                name="password"
                type="password"
                className={`input ${fieldErrors.password ? 'is-invalid' : ''}`}
                placeholder="Min 8 chars, letters & numbers"
                autoComplete="new-password"
                value={form.password}
                onChange={onChange}
                required
              />
              {fieldErrors.password && <span className="form-error">{fieldErrors.password}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="reg-confirm" className="form-label">
                Confirm password<span className="required">*</span>
              </label>
              <input
                id="reg-confirm"
                name="confirmPassword"
                type="password"
                className={`input ${fieldErrors.confirmPassword ? 'is-invalid' : ''}`}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                value={form.confirmPassword}
                onChange={onChange}
                required
              />
              {fieldErrors.confirmPassword && <span className="form-error">{fieldErrors.confirmPassword}</span>}
            </div>

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting} style={{ marginTop: '0.5rem' }}>
              {submitting ? (
                <>
                  <Loader2 size={16} className="spin" />
                  Creating account...
                </>
              ) : (
                'Create account'
              )}
            </button>
          </form>

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
