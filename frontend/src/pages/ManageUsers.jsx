import { useState, useEffect } from 'react';
import { Search, UserCog, X, UserCheck, UserX } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { ActiveBadge } from '../components/Badges';
import { Pagination } from '../components/Pagination';
import { TableSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { userApi, catalogApi } from '../api/services';
import { ROLES, ROLE_LABELS } from '../utils/constants';
import { formatDate, getInitials, extractApiError } from '../utils/format';

const ManageUsers = ({ roleFilter }) => {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const isOfficerPage = roleFilter === ROLES.DEPARTMENT_OFFICER;
  const pageTitle = isOfficerPage ? 'Manage Department Officers' : 'Manage Students';
  const pageSub = isOfficerPage
    ? 'Assign department ownership, update roles, or manage active officer accounts.'
    : 'Review student accounts, promote students to officers, or control account access.';

  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [departments, setDepartments] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Edit role/department modal
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({ role: '', department: '', isActive: true });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    catalogApi.getDepartments().then((res) => setDepartments(res.data || [])).catch(() => {});
  }, []);

  const [reloadTick, setReloadTick] = useState(0);
  const triggerReload = () => {
    setLoading(true);
    setError('');
    setReloadTick((t) => t + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    const params = { role: roleFilter, page, limit: 15 };
    if (search) params.search = search;
    if (departmentFilter) params.department = departmentFilter;
    if (activeFilter !== '') params.isActive = activeFilter;

    userApi
      .list(params, controller.signal)
      .then((res) => {
        setUsers(res.data || []);
        setMeta(res.meta || null);
        setError('');
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(extractApiError(err, 'Failed to load users.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [roleFilter, page, search, departmentFilter, activeFilter, reloadTick]);

  const openEditModal = (target) => {
    setEditingUser(target);
    setEditForm({
      role: target.role,
      department: target.department?._id || '',
      isActive: target.isActive,
    });
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    if (editForm.role === ROLES.DEPARTMENT_OFFICER && !editForm.department) {
      toast.error('Department officers must be assigned to a department.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        role: editForm.role,
        department: editForm.department || null,
        isActive: editForm.isActive,
      };
      await userApi.update(editingUser._id, payload);
      toast.success('User account updated.');
      setEditingUser(null);
      triggerReload();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update user.'));
    } finally {
      setSaving(false);
    }
  };

  const quickToggleActive = async (target) => {
    try {
      await userApi.update(target._id, { isActive: !target.isActive });
      toast.success(`${target.name} is now ${target.isActive ? 'deactivated' : 'active'}.`);
      triggerReload();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not update account status.'));
    }
  };

  return (
    <AppLayout title={pageTitle}>
      <div className="page-header">
        <div>
          <h1>{pageTitle}</h1>
          <p>{pageSub}</p>
        </div>
      </div>

      {isOfficerPage && (
        <div className="alert alert-info" style={{ marginBottom: '1rem' }}>
          <span>
            To provision a new department officer, open <strong>Manage Students</strong>, click <strong>Manage</strong> on
            a registered user, change their role to <em>Department Officer</em>, and assign their department.
          </span>
        </div>
      )}

      {error ? (
        <ErrorState message={error} onRetry={triggerReload} />
      ) : (
        <div className="card">
          <div className="toolbar">
            <div className="input-icon-wrap toolbar-search">
              <Search size={15} className="input-icon" />
              <input
                type="search"
                className="input"
                placeholder="Search by name, email, or student ID..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            {isOfficerPage && (
              <select
                className="select toolbar-select"
                aria-label="Filter by department"
                value={departmentFilter}
                onChange={(e) => { setDepartmentFilter(e.target.value); setPage(1); }}
              >
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>{d.name}</option>
                ))}
              </select>
            )}

            <select
              className="select toolbar-select"
              aria-label="Filter by account status"
              value={activeFilter}
              onChange={(e) => { setActiveFilter(e.target.value); setPage(1); }}
            >
              <option value="">All statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          {loading ? (
            <TableSkeleton rows={5} cols={5} />
          ) : users.length === 0 ? (
            <EmptyState
              title={`No ${isOfficerPage ? 'officers' : 'students'} found`}
              description="Try changing your search query or filters."
            />
          ) : (
            <>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>User</th>
                      <th>{isOfficerPage ? 'Department' : 'Student ID'}</th>
                      <th>Status</th>
                      <th>Joined</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u._id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                            <div className="avatar avatar-sm avatar-slate">{getInitials(u.name)}</div>
                            <div>
                              <div style={{ fontWeight: 600 }}>{u.name}</div>
                              <div className="table-meta">{u.email}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          {isOfficerPage ? (
                            u.department ? (
                              <>
                                <div>{u.department.name}</div>
                                <div className="table-meta mono">{u.department.code}</div>
                              </>
                            ) : 'Unassigned'
                          ) : (
                            <span className="mono">{u.studentId || '—'}</span>
                          )}
                        </td>
                        <td><ActiveBadge isActive={u.isActive} /></td>
                        <td className="table-meta">{formatDate(u.createdAt)}</td>
                        <td>
                          <div className="table-actions">
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditModal(u)}>
                              <UserCog size={14} />
                              Manage
                            </button>
                            {u._id !== currentUser?._id && (
                              <button
                                type="button"
                                className={`btn btn-sm ${u.isActive ? 'btn-danger-outline' : 'btn-secondary'}`}
                                onClick={() => quickToggleActive(u)}
                                title={u.isActive ? 'Deactivate account' : 'Activate account'}
                              >
                                {u.isActive ? <UserX size={14} /> : <UserCheck size={14} />}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={meta} onPageChange={setPage} />
            </>
          )}
        </div>
      )}

      {editingUser && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setEditingUser(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Manage Account — {editingUser.name}</h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingUser(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveUser}>
              <div className="modal-body stack-sm">
                <div className="form-field">
                  <label htmlFor="usr-role" className="form-label">Role</label>
                  <select
                    id="usr-role"
                    className="select"
                    value={editForm.role}
                    onChange={(e) => setEditForm((p) => ({ ...p, role: e.target.value }))}
                  >
                    {Object.entries(ROLE_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="usr-dept" className="form-label">
                    Department {editForm.role === ROLES.DEPARTMENT_OFFICER && <span className="required">*</span>}
                  </label>
                  <select
                    id="usr-dept"
                    className="select"
                    value={editForm.department}
                    onChange={(e) => setEditForm((p) => ({ ...p, department: e.target.value }))}
                  >
                    <option value="">None</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                    ))}
                  </select>
                </div>

                <label className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={editForm.isActive}
                    disabled={editingUser._id === currentUser?._id}
                    onChange={(e) => setEditForm((p) => ({ ...p, isActive: e.target.checked }))}
                  />
                  Account active (uncheck to suspend login access)
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setEditingUser(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default ManageUsers;
