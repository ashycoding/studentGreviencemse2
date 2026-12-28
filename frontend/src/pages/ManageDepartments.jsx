import { useState, useEffect } from 'react';
import { Plus, Pencil, Power, X } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { ActiveBadge } from '../components/Badges';
import { TableSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/States';
import { useToast } from '../context/ToastContext';
import { catalogApi } from '../api/services';
import { extractApiError } from '../utils/format';

const ManageDepartments = () => {
  const toast = useToast();
  const [tab, setTab] = useState('departments');
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal state
  const [modalMode, setModalMode] = useState(null); // 'dept' | 'cat'
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', code: '', description: '', defaultDepartment: '', isActive: true });
  const [saving, setSaving] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);
  const triggerReload = () => {
    setLoading(true);
    setError('');
    setReloadTick((t) => t + 1);
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      catalogApi.getDepartments(true),
      catalogApi.getCategories(true),
    ])
      .then(([dRes, cRes]) => {
        if (!active) return;
        setDepartments(dRes.data || []);
        setCategories(cRes.data || []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiError(err, 'Failed to load departments and categories.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  const openCreate = (mode) => {
    setModalMode(mode);
    setEditing(null);
    setForm({ name: '', code: '', description: '', defaultDepartment: '', isActive: true });
  };

  const openEditDept = (dept) => {
    setModalMode('dept');
    setEditing(dept);
    setForm({
      name: dept.name,
      code: dept.code,
      description: dept.description || '',
      defaultDepartment: '',
      isActive: dept.isActive,
    });
  };

  const openEditCat = (cat) => {
    setModalMode('cat');
    setEditing(cat);
    setForm({
      name: cat.name,
      code: '',
      description: cat.description || '',
      defaultDepartment: cat.defaultDepartment?._id || '',
      isActive: cat.isActive,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (modalMode === 'dept') {
        const payload = {
          name: form.name.trim(),
          code: form.code.trim().toUpperCase(),
          description: form.description.trim(),
          ...(editing ? { isActive: form.isActive } : {}),
        };
        if (editing) {
          await catalogApi.updateDepartment(editing._id, payload);
          toast.success('Department updated.');
        } else {
          await catalogApi.createDepartment(payload);
          toast.success('Department created.');
        }
      } else {
        const payload = {
          name: form.name.trim(),
          description: form.description.trim(),
          defaultDepartment: form.defaultDepartment || null,
          ...(editing ? { isActive: form.isActive } : {}),
        };
        if (editing) {
          await catalogApi.updateCategory(editing._id, payload);
          toast.success('Category updated.');
        } else {
          await catalogApi.createCategory(payload);
          toast.success('Category created.');
        }
      }
      setModalMode(null);
      triggerReload();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to save record.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (mode, item) => {
    try {
      if (mode === 'dept') {
        await catalogApi.updateDepartment(item._id, { isActive: !item.isActive });
      } else {
        await catalogApi.updateCategory(item._id, { isActive: !item.isActive });
      }
      toast.success(`${item.name} ${item.isActive ? 'deactivated' : 'activated'}.`);
      triggerReload();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update status.'));
    }
  };

  const activeDepts = departments.filter((d) => d.isActive);

  return (
    <AppLayout title="Departments & Categories">
      <div className="page-header">
        <div>
          <h1>Departments &amp; Categories</h1>
          <p>Configure campus departments and map grievance categories for automatic routing.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={() => openCreate(tab === 'departments' ? 'dept' : 'cat')}>
            <Plus size={16} />
            {tab === 'departments' ? 'New Department' : 'New Category'}
          </button>
        </div>
      </div>

      <div style={{ marginBottom: '1rem' }}>
        <div className="tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'departments'}
            className={`tab-btn ${tab === 'departments' ? 'active' : ''}`}
            onClick={() => setTab('departments')}
          >
            Departments ({departments.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'categories'}
            className={`tab-btn ${tab === 'categories' ? 'active' : ''}`}
            onClick={() => setTab('categories')}
          >
            Categories ({categories.length})
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={triggerReload} />
      ) : (
        <div className="card">
          {loading ? (
            <TableSkeleton rows={5} cols={4} />
          ) : tab === 'departments' ? (
            departments.length === 0 ? (
              <EmptyState title="No departments configured" description="Create your first campus department to enable routing." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Code</th>
                      <th>Description</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {departments.map((d) => (
                      <tr key={d._id}>
                        <td style={{ fontWeight: 600 }}>{d.name}</td>
                        <td className="mono">{d.code}</td>
                        <td className="table-meta" style={{ maxWidth: 340 }}>{d.description || '—'}</td>
                        <td><ActiveBadge isActive={d.isActive} /></td>
                        <td>
                          <div className="table-actions">
                            <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditDept(d)}>
                              <Pencil size={13} /> Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              title={d.isActive ? 'Deactivate' : 'Activate'}
                              onClick={() => toggleActive('dept', d)}
                            >
                              <Power size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : categories.length === 0 ? (
            <EmptyState title="No categories configured" description="Create categories so students can classify grievances." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Default Department</th>
                    <th>Description</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c._id}>
                      <td style={{ fontWeight: 600 }}>{c.name}</td>
                      <td>
                        {c.defaultDepartment ? (
                          <span>{c.defaultDepartment.name}</span>
                        ) : (
                          <span className="table-meta">Not mapped</span>
                        )}
                      </td>
                      <td className="table-meta" style={{ maxWidth: 340 }}>{c.description || '—'}</td>
                      <td><ActiveBadge isActive={c.isActive} /></td>
                      <td>
                        <div className="table-actions">
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openEditCat(c)}>
                            <Pencil size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            title={c.isActive ? 'Deactivate' : 'Activate'}
                            onClick={() => toggleActive('cat', c)}
                          >
                            <Power size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {modalMode && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setModalMode(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {editing ? 'Edit' : 'Create'} {modalMode === 'dept' ? 'Department' : 'Category'}
              </h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModalMode(null)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body stack-sm">
                <div className="form-field">
                  <label htmlFor="dc-name" className="form-label">Name<span className="required">*</span></label>
                  <input
                    id="dc-name"
                    type="text"
                    className="input"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>

                {modalMode === 'dept' ? (
                  <div className="form-field">
                    <label htmlFor="dc-code" className="form-label">Code (2–10 alphanumeric)<span className="required">*</span></label>
                    <input
                      id="dc-code"
                      type="text"
                      className="input mono"
                      placeholder="e.g. ACAD"
                      maxLength={10}
                      value={form.code}
                      onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                      required
                    />
                  </div>
                ) : (
                  <div className="form-field">
                    <label htmlFor="dc-dept" className="form-label">Default Routed Department</label>
                    <select
                      id="dc-dept"
                      className="select"
                      value={form.defaultDepartment}
                      onChange={(e) => setForm((p) => ({ ...p, defaultDepartment: e.target.value }))}
                    >
                      <option value="">None (assign manually)</option>
                      {activeDepts.map((d) => (
                        <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-field">
                  <label htmlFor="dc-desc" className="form-label">Description</label>
                  <textarea
                    id="dc-desc"
                    className="textarea"
                    rows={3}
                    maxLength={300}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  />
                </div>

                {editing && (
                  <label className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                    />
                    Active
                  </label>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalMode(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editing ? 'Save changes' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default ManageDepartments;
