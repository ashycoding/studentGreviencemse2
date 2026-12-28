import { useState } from 'react';
import { Save, Lock, Loader2, AlertCircle } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authApi } from '../api/services';
import { ROLE_LABELS, ROLES } from '../utils/constants';
import { extractApiError, formatDate, getInitials } from '../utils/format';

const Profile = () => {
  const { user, updateUser } = useAuth();
  const toast = useToast();

  const [profileForm, setProfileForm] = useState({ name: user?.name || '', studentId: user?.studentId || '' });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState('');

  const handleProfileSave = async (e) => {
    e.preventDefault();
    if (profileForm.name.trim().length < 2) {
      setProfileError('Name must be at least 2 characters.');
      return;
    }
    setProfileSaving(true);
    setProfileError('');
    try {
      const payload = {
        name: profileForm.name.trim(),
        ...(user?.role === ROLES.STUDENT ? { studentId: profileForm.studentId.trim() || null } : {}),
      };
      const res = await authApi.updateMe(payload);
      updateUser(res.data);
      toast.success('Profile updated.');
    } catch (err) {
      setProfileError(extractApiError(err, 'Failed to update profile.'));
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (!pwdForm.currentPassword) {
      setPwdError('Enter your current password.');
      return;
    }
    if (pwdForm.newPassword.length < 8 || !/[A-Za-z]/.test(pwdForm.newPassword) || !/[0-9]/.test(pwdForm.newPassword)) {
      setPwdError('New password must be at least 8 characters and include letters and numbers.');
      return;
    }
    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdError('New passwords do not match.');
      return;
    }

    setPwdSaving(true);
    setPwdError('');
    try {
      const res = await authApi.changePassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      updateUser(res.data.user, res.data.token);
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed. Previous sessions have been revoked.');
    } catch (err) {
      setPwdError(extractApiError(err, 'Failed to change password.'));
    } finally {
      setPwdSaving(false);
    }
  };

  return (
    <AppLayout title="Profile & Security">
      <div className="page-header">
        <div>
          <h1>Profile &amp; Security</h1>
          <p>Manage your account details and keep your credentials secure.</p>
        </div>
      </div>

      <div className="detail-layout">
        <div className="stack">
          <div className="card">
            <div className="card-header">
              <h2>Account Details</h2>
            </div>
            <form onSubmit={handleProfileSave}>
              <div className="card-body stack-sm">
                {profileError && (
                  <div className="alert alert-danger" role="alert">
                    <AlertCircle size={16} />
                    <span>{profileError}</span>
                  </div>
                )}

                <div className="form-grid">
                  <div className="form-field">
                    <label htmlFor="prof-name" className="form-label">Full name</label>
                    <input
                      id="prof-name"
                      type="text"
                      className="input"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="prof-email" className="form-label">Email address</label>
                    <input id="prof-email" type="email" className="input" value={user?.email || ''} disabled />
                    <span className="form-hint">Contact an administrator to change your email.</span>
                  </div>
                  {user?.role === ROLES.STUDENT && (
                    <div className="form-field">
                      <label htmlFor="prof-sid" className="form-label">Student / Roll ID</label>
                      <input
                        id="prof-sid"
                        type="text"
                        className="input"
                        placeholder="e.g. CS2026-042"
                        value={profileForm.studentId}
                        onChange={(e) => setProfileForm((p) => ({ ...p, studentId: e.target.value }))}
                      />
                    </div>
                  )}
                </div>
              </div>
              <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={profileSaving}>
                  {profileSaving ? <Loader2 size={15} className="spin" /> : <Save size={15} />}
                  Save changes
                </button>
              </div>
            </form>
          </div>

          <div className="card">
            <div className="card-header">
              <h2>Change Password</h2>
            </div>
            <form onSubmit={handlePasswordChange}>
              <div className="card-body stack-sm">
                {pwdError && (
                  <div className="alert alert-danger" role="alert">
                    <AlertCircle size={16} />
                    <span>{pwdError}</span>
                  </div>
                )}

                <div className="form-grid">
                  <div className="form-field full">
                    <label htmlFor="pwd-current" className="form-label">Current password</label>
                    <input
                      id="pwd-current"
                      type="password"
                      className="input"
                      autoComplete="current-password"
                      value={pwdForm.currentPassword}
                      onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="pwd-new" className="form-label">New password</label>
                    <input
                      id="pwd-new"
                      type="password"
                      className="input"
                      placeholder="Min 8 chars, letters & numbers"
                      autoComplete="new-password"
                      value={pwdForm.newPassword}
                      onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="pwd-confirm" className="form-label">Confirm new password</label>
                    <input
                      id="pwd-confirm"
                      type="password"
                      className="input"
                      autoComplete="new-password"
                      value={pwdForm.confirmPassword}
                      onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                      required
                    />
                  </div>
                </div>
              </div>
              <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary" disabled={pwdSaving}>
                  {pwdSaving ? <Loader2 size={15} className="spin" /> : <Lock size={15} />}
                  Update password
                </button>
              </div>
            </form>
          </div>
        </div>

        <aside className="card">
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: '0.625rem' }}>
            <div className="avatar" style={{ width: 64, height: 64, fontSize: '1.35rem' }}>
              {getInitials(user?.name)}
            </div>
            <div>
              <h3 style={{ fontSize: '1.05rem' }}>{user?.name}</h3>
              <p className="card-subtitle">{user?.email}</p>
            </div>
            <span className="role-pill">{ROLE_LABELS[user?.role]}</span>
            <div style={{ width: '100%', borderTop: '1px solid var(--border-default)', paddingTop: '0.875rem', marginTop: '0.5rem' }}>
              <div className="meta-list">
                <div className="meta-row">
                  <span className="meta-key">Department</span>
                  <span className="meta-val">{user?.department?.name || '—'}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-key">Member since</span>
                  <span className="meta-val">{formatDate(user?.createdAt)}</span>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </AppLayout>
  );
};

export default Profile;
