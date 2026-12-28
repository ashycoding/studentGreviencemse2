import { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Pencil,
  Trash2,
  RotateCcw,
  Send,
  Lock,
  CheckCircle2,
  UserPlus,
  Flag,
  Clock,
  MessageSquare,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { ConfirmModal } from '../components/ConfirmModal';
import { PageLoader } from '../components/Skeletons';
import { ErrorState } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { grievanceApi, catalogApi, userApi } from '../api/services';
import {
  ROLES,
  ROLE_LABELS,
  PRIORITIES,
  ALLOWED_STATUS_TRANSITIONS,
  STUDENT_EDITABLE_STATUSES,
  REOPENABLE_STATUSES,
  getGrievancesListRoute,
} from '../utils/constants';
import { formatDateTime, formatRelative, getInitials, extractApiError } from '../utils/format';

const GrievanceDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();

  const isStudent = user?.role === ROLES.STUDENT;
  const isAdmin = user?.role === ROLES.ADMIN;
  const isOfficer = user?.role === ROLES.DEPARTMENT_OFFICER;
  const isStaff = isAdmin || isOfficer;

  const listRoute = getGrievancesListRoute(user?.role);

  const [grievance, setGrievance] = useState(null);
  const [comments, setComments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [officers, setOfficers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Action states
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ title: '', category: '', description: '' });
  const [editSaving, setEditSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [statusForm, setStatusForm] = useState({ status: '', resolutionRemarks: '', note: '' });
  const [statusSaving, setStatusSaving] = useState(false);

  const [priorityVal, setPriorityVal] = useState('Medium');
  const [prioritySaving, setPrioritySaving] = useState(false);

  const [assignForm, setAssignForm] = useState({ departmentId: '', assignedTo: '', note: '' });
  const [assignSaving, setAssignSaving] = useState(false);

  const [reopenOpen, setReopenOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [reopenSaving, setReopenSaving] = useState(false);

  const [commentBody, setCommentBody] = useState('');
  const [commentInternal, setCommentInternal] = useState(false);
  const [commentSaving, setCommentSaving] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);
  const triggerReload = () => {
    setLoading(true);
    setError('');
    setReloadTick((t) => t + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      grievanceApi.getById(id, controller.signal),
      grievanceApi.getComments(id, controller.signal),
    ])
      .then(([gRes, cRes]) => {
        const g = gRes.data;
        setGrievance(g);
        setComments(cRes.data || []);
        setEditForm({ title: g.title, category: g.category, description: g.description });
        setPriorityVal(g.priority);
        setAssignForm({
          departmentId: g.department?._id || '',
          assignedTo: g.assignedTo?._id || '',
          note: '',
        });
        const nextOptions = ALLOWED_STATUS_TRANSITIONS[g.status] || [];
        setStatusForm({ status: nextOptions[0] || '', resolutionRemarks: '', note: '' });
        setError('');
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(extractApiError(err, 'Unable to load grievance details.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, reloadTick]);

  useEffect(() => {
    const loadSupporting = async () => {
      try {
        if (isStudent || isAdmin) {
          const catRes = await catalogApi.getCategories();
          setCategories(catRes.data || []);
        }
        if (isAdmin) {
          const [deptRes, offRes] = await Promise.all([
            catalogApi.getDepartments(),
            userApi.listOfficers(),
          ]);
          setDepartments(deptRes.data || []);
          setOfficers(offRes.data || []);
        }
      } catch {
        // Non-fatal
      }
    };
    loadSupporting();
  }, [isStudent, isAdmin]);

  const canEditDetails =
    isAdmin || (isStudent && grievance && STUDENT_EDITABLE_STATUSES.includes(grievance.status));
  const canDelete =
    isAdmin || (isStudent && grievance && grievance.status === 'Submitted');
  const canReopen =
    (isStudent || isAdmin) && grievance && REOPENABLE_STATUSES.includes(grievance.status);

  const availableTransitions = grievance ? ALLOWED_STATUS_TRANSITIONS[grievance.status] || [] : [];
  const filteredOfficers = assignForm.departmentId
    ? officers.filter((o) => o.department?._id === assignForm.departmentId)
    : officers;

  const refreshAfterUpdate = (updatedGrievance) => {
    setGrievance(updatedGrievance);
    setPriorityVal(updatedGrievance.priority);
    const nextOptions = ALLOWED_STATUS_TRANSITIONS[updatedGrievance.status] || [];
    setStatusForm({ status: nextOptions[0] || '', resolutionRemarks: '', note: '' });
    setAssignForm({
      departmentId: updatedGrievance.department?._id || '',
      assignedTo: updatedGrievance.assignedTo?._id || '',
      note: '',
    });
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (editForm.title.trim().length < 5 || editForm.description.trim().length < 10) {
      toast.error('Title (min 5 chars) and description (min 10 chars) are required.');
      return;
    }
    setEditSaving(true);
    try {
      const res = await grievanceApi.update(id, {
        title: editForm.title.trim(),
        category: editForm.category,
        description: editForm.description.trim(),
      });
      refreshAfterUpdate(res.data);
      setEditing(false);
      toast.success('Grievance details updated.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update grievance.'));
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await grievanceApi.remove(id);
      toast.success('Grievance deleted.');
      navigate(listRoute);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete grievance.'));
      setDeleting(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!assignForm.departmentId && !assignForm.assignedTo) {
      toast.error('Select a department or officer to assign.');
      return;
    }
    setAssignSaving(true);
    try {
      const payload = {
        ...(assignForm.departmentId ? { departmentId: assignForm.departmentId } : {}),
        assignedTo: assignForm.assignedTo || null,
        ...(assignForm.note.trim() ? { note: assignForm.note.trim() } : {}),
      };
      const res = await grievanceApi.assign(id, payload);
      refreshAfterUpdate(res.data);
      toast.success('Assignment saved.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to assign grievance.'));
    } finally {
      setAssignSaving(false);
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    if (!statusForm.status) return;
    if (
      (statusForm.status === 'Resolved' || statusForm.status === 'Rejected') &&
      statusForm.resolutionRemarks.trim().length < 5
    ) {
      toast.error('Provide resolution remarks or rejection reason (at least 5 characters).');
      return;
    }
    setStatusSaving(true);
    try {
      const payload = {
        status: statusForm.status,
        ...(statusForm.resolutionRemarks.trim()
          ? { resolutionRemarks: statusForm.resolutionRemarks.trim() }
          : {}),
        ...(statusForm.note.trim() ? { note: statusForm.note.trim() } : {}),
      };
      const res = await grievanceApi.updateStatus(id, payload);
      refreshAfterUpdate(res.data);
      toast.success(`Status updated to ${res.data.status}.`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update status.'));
    } finally {
      setStatusSaving(false);
    }
  };

  const handlePriorityUpdate = async () => {
    if (priorityVal === grievance.priority) return;
    setPrioritySaving(true);
    try {
      const res = await grievanceApi.updatePriority(id, { priority: priorityVal });
      refreshAfterUpdate(res.data);
      toast.success(`Priority updated to ${res.data.priority}.`);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update priority.'));
    } finally {
      setPrioritySaving(false);
    }
  };

  const handleReopen = async (e) => {
    e.preventDefault();
    if (reopenReason.trim().length < 10) {
      toast.error('Please provide at least 10 characters explaining why you are reopening.');
      return;
    }
    setReopenSaving(true);
    try {
      const res = await grievanceApi.reopen(id, { reason: reopenReason.trim() });
      refreshAfterUpdate(res.data);
      setReopenOpen(false);
      setReopenReason('');
      toast.success('Grievance reopened.');
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to reopen grievance.'));
    } finally {
      setReopenSaving(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setCommentSaving(true);
    try {
      const res = await grievanceApi.addComment(id, {
        body: commentBody.trim(),
        isInternal: isStaff ? commentInternal : false,
      });
      setComments((prev) => [...prev, res.data]);
      setCommentBody('');
      setCommentInternal(false);
      toast.success(res.data.isInternal ? 'Internal note added.' : 'Reply posted.');
      if (!res.data.isInternal) {
        const refreshed = await grievanceApi.getById(id);
        setGrievance(refreshed.data);
      }
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to post comment.'));
    } finally {
      setCommentSaving(false);
    }
  };

  if (loading) {
    return (
      <AppLayout title="Grievance Details">
        <PageLoader label="Loading grievance record..." />
      </AppLayout>
    );
  }

  if (error || !grievance) {
    return (
      <AppLayout title="Grievance Details">
        <div className="breadcrumb">
          <Link to={listRoute}><ArrowLeft size={14} /> Back to list</Link>
        </div>
        <ErrorState message={error || 'Grievance not found.'} onRetry={triggerReload} />
      </AppLayout>
    );
  }

  return (
    <AppLayout title={grievance.trackingId}>
      <div className="breadcrumb">
        <Link to={listRoute}><ArrowLeft size={14} /> Back to grievances</Link>
        <span>/</span>
        <span className="mono">{grievance.trackingId}</span>
      </div>

      <div className="page-header">
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flexWrap: 'wrap', marginBottom: '0.375rem' }}>
            <span className="mono" style={{ color: 'var(--text-muted)', fontWeight: 600 }}>{grievance.trackingId}</span>
            <StatusBadge status={grievance.status} />
            <PriorityBadge priority={grievance.priority} />
          </div>
          <h1>{grievance.title}</h1>
          <p>
            Filed under <strong>{grievance.category}</strong> on {formatDateTime(grievance.createdAt)}
            {grievance.user ? ` by ${grievance.user.name}` : ''}
          </p>
        </div>
        <div className="page-actions">
          {canEditDetails && !editing && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>
              <Pencil size={14} /> Edit
            </button>
          )}
          {canReopen && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReopenOpen(true)}>
              <RotateCcw size={14} /> Reopen
            </button>
          )}
          {canDelete && (
            <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setDeleteOpen(true)}>
              <Trash2 size={14} /> Delete
            </button>
          )}
        </div>
      </div>

      <div className="detail-layout">
        <div className="stack">
          {/* Grievance Description / Edit Form */}
          <div className="card">
            <div className="card-header">
              <h2>{editing ? 'Edit Grievance Details' : 'Description'}</h2>
            </div>
            {editing ? (
              <form onSubmit={handleEditSave}>
                <div className="card-body stack-sm">
                  <div className="form-field">
                    <label htmlFor="edit-title" className="form-label">Title</label>
                    <input
                      id="edit-title"
                      type="text"
                      className="input"
                      value={editForm.title}
                      onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                      minLength={5}
                      maxLength={140}
                      required
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="edit-category" className="form-label">Category</label>
                    <select
                      id="edit-category"
                      className="select"
                      value={editForm.category}
                      onChange={(e) => setEditForm((p) => ({ ...p, category: e.target.value }))}
                    >
                      {categories.map((c) => (
                        <option key={c._id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="edit-desc" className="form-label">Description</label>
                    <textarea
                      id="edit-desc"
                      className="textarea"
                      rows={5}
                      value={editForm.description}
                      onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
                      minLength={10}
                      maxLength={2500}
                      required
                    />
                  </div>
                </div>
                <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary btn-sm" disabled={editSaving}>
                    {editSaving ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="card-body">
                <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, color: 'var(--text-primary)', fontSize: '0.9375rem' }}>
                  {grievance.description}
                </p>
              </div>
            )}
          </div>

          {/* Official Resolution / Rejection Remarks */}
          {grievance.resolutionRemarks && (
            <div
              className={`alert ${
                grievance.status === 'Rejected'
                  ? 'alert-danger'
                  : grievance.status === 'Resolved'
                    ? 'alert-success'
                    : 'alert-warning'
              }`}
            >
              {grievance.status === 'Rejected' ? (
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              ) : (
                <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              )}
              <div>
                <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
                  {grievance.status === 'Rejected'
                    ? 'Rejection Reason'
                    : grievance.status === 'Resolved'
                      ? 'Official Resolution Remarks'
                      : 'Previous Resolution Remarks'}
                </div>
                <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.55 }}>{grievance.resolutionRemarks}</div>
                {grievance.resolvedBy && (
                  <div style={{ fontSize: '0.75rem', marginTop: '0.375rem', opacity: 0.85 }}>
                    By {grievance.resolvedBy.name} ({ROLE_LABELS[grievance.resolvedBy.role]})
                    {grievance.resolvedAt ? ` • ${formatDateTime(grievance.resolvedAt)}` : ''}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Comments & Communication */}
          <div className="card">
            <div className="card-header">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <MessageSquare size={17} />
                Communication Thread ({comments.length})
              </h2>
            </div>
            <div className="card-body stack">
              {comments.length === 0 ? (
                <p className="card-subtitle">No comments posted yet. Use the form below to send an update or question.</p>
              ) : (
                <div className="comment-list">
                  {comments.map((c) => (
                    <div key={c._id} className={`comment-item ${c.isInternal ? 'internal' : ''}`}>
                      <div className="comment-header">
                        <div className="comment-author">
                          <div className="avatar avatar-sm avatar-slate">{getInitials(c.author?.name)}</div>
                          <span>{c.author?.name || 'User'}</span>
                          <span className="badge badge-low">{ROLE_LABELS[c.authorRole] || c.authorRole}</span>
                          {c.isInternal && (
                            <span className="badge badge-internal">
                              <Lock size={11} /> Internal note
                            </span>
                          )}
                        </div>
                        <span className="table-meta">{formatRelative(c.createdAt)}</span>
                      </div>
                      <div className="comment-body">{c.body}</div>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleAddComment} className="stack-sm" style={{ borderTop: '1px solid var(--border-default)', paddingTop: '1rem' }}>
                <div className="form-field">
                  <label htmlFor="comment-body" className="form-label">
                    {isStaff && commentInternal ? 'Add internal staff note (hidden from student)' : 'Post a reply'}
                  </label>
                  <textarea
                    id="comment-body"
                    className="textarea"
                    rows={3}
                    maxLength={1500}
                    placeholder={
                      isStaff && commentInternal
                        ? 'Share internal escalation notes with admins and department officers...'
                        : 'Write a clear update or reply...'
                    }
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                    required
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                  {isStaff ? (
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={commentInternal}
                        onChange={(e) => setCommentInternal(e.target.checked)}
                      />
                      Mark as internal note (visible only to officers &amp; admins)
                    </label>
                  ) : (
                    <span className="form-hint">Visible to you and the assigned department.</span>
                  )}
                  <button type="submit" className="btn btn-primary btn-sm" disabled={commentSaving || !commentBody.trim()}>
                    {commentSaving ? <Loader2 size={14} className="spin" /> : <Send size={14} />}
                    {isStaff && commentInternal ? 'Save internal note' : 'Post reply'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Activity Timeline */}
          <div className="card">
            <div className="card-header">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Clock size={17} />
                Tracking Timeline
              </h2>
            </div>
            <div className="card-body">
              <div className="timeline">
                {[...(grievance.activityHistory || [])].reverse().map((entry) => (
                  <div key={entry._id} className="timeline-item">
                    <div className="timeline-node">
                      <Clock size={13} />
                    </div>
                    <div className="timeline-content">
                      <div className="timeline-title">
                        <span>{entry.action.replace(/_/g, ' ')}</span>
                        {entry.fromStatus && entry.toStatus && entry.fromStatus !== entry.toStatus && (
                          <span className="form-hint">
                            {entry.fromStatus} → <strong>{entry.toStatus}</strong>
                          </span>
                        )}
                      </div>
                      {entry.note && <div className="timeline-note">{entry.note}</div>}
                      <div className="timeline-meta">
                        {entry.performedBy?.name || 'System'} ({ROLE_LABELS[entry.performedByRole] || entry.performedByRole}) • {formatDateTime(entry.timestamp)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right Sidebar: Metadata & Staff Controls */}
        <aside className="stack">
          <div className="card">
            <div className="card-header">
              <h3>Case Details</h3>
            </div>
            <div className="card-body">
              <div className="meta-list">
                <div className="meta-row">
                  <span className="meta-key">Tracking ID</span>
                  <span className="meta-val mono">{grievance.trackingId}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-key">Category</span>
                  <span className="meta-val">{grievance.category}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-key">Department</span>
                  <span className="meta-val">{grievance.department?.name || 'Unassigned'}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-key">Assigned Officer</span>
                  <span className="meta-val">{grievance.assignedTo?.name || 'Unassigned'}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-key">Submitted By</span>
                  <span className="meta-val">{grievance.user?.name || '—'}</span>
                </div>
                {grievance.user?.studentId && (
                  <div className="meta-row">
                    <span className="meta-key">Student ID</span>
                    <span className="meta-val mono">{grievance.user.studentId}</span>
                  </div>
                )}
                <div className="meta-row">
                  <span className="meta-key">Reopened</span>
                  <span className="meta-val">{grievance.reopenedCount || 0} time(s)</span>
                </div>
                <div className="meta-row">
                  <span className="meta-key">Last Updated</span>
                  <span className="meta-val">{formatDateTime(grievance.updatedAt)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Admin Assignment Controls */}
          {isAdmin && !['Resolved', 'Rejected'].includes(grievance.status) && (
            <div className="card">
              <div className="card-header">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <UserPlus size={16} /> Assign Case
                </h3>
              </div>
              <form onSubmit={handleAssign}>
                <div className="card-body stack-sm">
                  <div className="form-field">
                    <label htmlFor="assign-dept" className="form-label">Department</label>
                    <select
                      id="assign-dept"
                      className="select"
                      value={assignForm.departmentId}
                      onChange={(e) => setAssignForm((p) => ({ ...p, departmentId: e.target.value, assignedTo: '' }))}
                    >
                      <option value="">Select department</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="assign-officer" className="form-label">Officer</label>
                    <select
                      id="assign-officer"
                      className="select"
                      value={assignForm.assignedTo}
                      onChange={(e) => setAssignForm((p) => ({ ...p, assignedTo: e.target.value }))}
                    >
                      <option value="">Unassigned</option>
                      {filteredOfficers.map((o) => (
                        <option key={o._id} value={o._id}>
                          {o.name}{o.department ? ` (${o.department.code})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="assign-note" className="form-label">Assignment note</label>
                    <input
                      id="assign-note"
                      type="text"
                      className="input"
                      placeholder="Optional routing note"
                      value={assignForm.note}
                      onChange={(e) => setAssignForm((p) => ({ ...p, note: e.target.value }))}
                    />
                  </div>
                  <button type="submit" className="btn btn-primary btn-sm btn-block" disabled={assignSaving}>
                    {assignSaving ? 'Assigning...' : 'Save assignment'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Staff Status Transition Controls */}
          {isStaff && availableTransitions.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h3>Update Status</h3>
              </div>
              <form onSubmit={handleStatusUpdate}>
                <div className="card-body stack-sm">
                  <div className="form-field">
                    <label htmlFor="status-next" className="form-label">Next Status</label>
                    <select
                      id="status-next"
                      className="select"
                      value={statusForm.status}
                      onChange={(e) => setStatusForm((p) => ({ ...p, status: e.target.value }))}
                    >
                      {availableTransitions.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>

                  {(statusForm.status === 'Resolved' || statusForm.status === 'Rejected') && (
                    <div className="form-field">
                      <label htmlFor="status-remarks" className="form-label">
                        {statusForm.status === 'Resolved' ? 'Resolution Remarks' : 'Rejection Reason'}
                        <span className="required">*</span>
                      </label>
                      <textarea
                        id="status-remarks"
                        className="textarea"
                        rows={3}
                        placeholder="Provide a clear explanation (min 5 characters)..."
                        value={statusForm.resolutionRemarks}
                        onChange={(e) => setStatusForm((p) => ({ ...p, resolutionRemarks: e.target.value }))}
                        required
                      />
                    </div>
                  )}

                  <div className="form-field">
                    <label htmlFor="status-note" className="form-label">Timeline note <span className="form-hint">(optional)</span></label>
                    <input
                      id="status-note"
                      type="text"
                      className="input"
                      placeholder="Short update note"
                      value={statusForm.note}
                      onChange={(e) => setStatusForm((p) => ({ ...p, note: e.target.value }))}
                    />
                  </div>

                  <button type="submit" className="btn btn-primary btn-sm btn-block" disabled={statusSaving}>
                    {statusSaving ? 'Updating...' : 'Update status'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Staff Priority Control */}
          {isStaff && (
            <div className="card">
              <div className="card-header">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Flag size={15} /> Priority
                </h3>
              </div>
              <div className="card-body" style={{ display: 'flex', gap: '0.5rem' }}>
                <select
                  aria-label="Change priority"
                  className="select"
                  value={priorityVal}
                  onChange={(e) => setPriorityVal(e.target.value)}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={prioritySaving || priorityVal === grievance.priority}
                  onClick={handlePriorityUpdate}
                >
                  {prioritySaving ? '...' : 'Apply'}
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={deleteOpen}
        title="Delete Grievance"
        description={
          <>
            Are you sure you want to permanently delete <strong>{grievance.trackingId}</strong>? This action removes
            all associated comments and activity history and cannot be undone.
          </>
        }
        confirmLabel="Delete permanently"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteOpen(false)}
      />

      {/* Reopen Modal */}
      {reopenOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={() => setReopenOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Reopen Grievance</h3>
            </div>
            <form onSubmit={handleReopen}>
              <div className="modal-body stack-sm">
                <p>Explain why this {grievance.status.toLowerCase()} grievance requires additional review.</p>
                <div className="form-field">
                  <label htmlFor="reopen-reason" className="form-label">Reason (min 10 characters)<span className="required">*</span></label>
                  <textarea
                    id="reopen-reason"
                    className="textarea"
                    rows={4}
                    minLength={10}
                    maxLength={1000}
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                    placeholder="Describe what remains unresolved..."
                    required
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setReopenOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={reopenSaving}>
                  {reopenSaving ? 'Reopening...' : 'Confirm reopen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default GrievanceDetail;
