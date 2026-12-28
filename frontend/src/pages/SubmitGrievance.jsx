import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle, Send, Loader2 } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { catalogApi, grievanceApi } from '../api/services';
import { useToast } from '../context/ToastContext';
import { PRIORITIES } from '../utils/constants';
import { extractApiError, extractFieldErrors } from '../utils/format';

const SubmitGrievance = () => {
  const navigate = useNavigate();
  const toast = useToast();

  const [categories, setCategories] = useState([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [form, setForm] = useState({ title: '', category: '', priority: 'Medium', description: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    const loadCategories = async () => {
      try {
        const res = await catalogApi.getCategories();
        if (!active) return;
        const list = res.data || [];
        setCategories(list);
        if (list.length > 0) {
          setForm((prev) => ({ ...prev, category: prev.category || list[0].name }));
        }
      } catch (err) {
        if (active) setError(extractApiError(err, 'Failed to load grievance categories.'));
      } finally {
        if (active) setLoadingCats(false);
      }
    };
    loadCategories();
    return () => {
      active = false;
    };
  }, []);

  const selectedCat = categories.find((c) => c.name === form.category);

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
    if (error) setError('');
  };

  const validate = () => {
    const errs = {};
    if (form.title.trim().length < 5) errs.title = 'Title must be at least 5 characters.';
    if (form.title.trim().length > 140) errs.title = 'Title cannot exceed 140 characters.';
    if (!form.category) errs.category = 'Please select a category.';
    if (form.description.trim().length < 10) {
      errs.description = 'Description must be at least 10 characters.';
    }
    if (form.description.trim().length > 2500) {
      errs.description = 'Description cannot exceed 2500 characters.';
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
      const res = await grievanceApi.create({
        title: form.title.trim(),
        category: form.category,
        priority: form.priority,
        description: form.description.trim(),
      });
      toast.success(`Grievance submitted (${res.data.trackingId})`);
      navigate(`/student/grievances/${res.data._id}`);
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(extractApiError(err, 'Could not submit grievance.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout title="Submit Grievance">
      <div className="breadcrumb">
        <Link to="/student/dashboard"><ArrowLeft size={14} /> Dashboard</Link>
        <span>/</span>
        <span>Submit Grievance</span>
      </div>

      <div className="page-header">
        <div>
          <h1>Submit a New Grievance</h1>
          <p>Provide clear details so the responsible department can investigate and resolve it promptly.</p>
        </div>
      </div>

      <div className="detail-layout">
        <div className="card">
          <div className="card-header">
            <h2>Grievance Details</h2>
          </div>
          <form onSubmit={onSubmit} noValidate>
            <div className="card-body">
              {error && (
                <div className="alert alert-danger" role="alert" style={{ marginBottom: '1rem' }}>
                  <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 1 }} />
                  <span>{error}</span>
                </div>
              )}

              <div className="form-grid">
                <div className="form-field full">
                  <label htmlFor="grv-title" className="form-label">
                    <span>Subject / Title<span className="required">*</span></span>
                    <span className="form-hint tabular">{form.title.length}/140</span>
                  </label>
                  <input
                    id="grv-title"
                    name="title"
                    type="text"
                    className={`input ${fieldErrors.title ? 'is-invalid' : ''}`}
                    placeholder="Concise summary of the issue (e.g. Wi-Fi outage in Hostel Block B)"
                    maxLength={140}
                    value={form.title}
                    onChange={onChange}
                    required
                  />
                  {fieldErrors.title && <span className="form-error">{fieldErrors.title}</span>}
                </div>

                <div className="form-field">
                  <label htmlFor="grv-category" className="form-label">
                    Category<span className="required">*</span>
                  </label>
                  <select
                    id="grv-category"
                    name="category"
                    className={`select ${fieldErrors.category ? 'is-invalid' : ''}`}
                    value={form.category}
                    onChange={onChange}
                    disabled={loadingCats}
                    required
                  >
                    {loadingCats ? (
                      <option value="">Loading categories...</option>
                    ) : categories.length === 0 ? (
                      <option value="">No active categories</option>
                    ) : (
                      categories.map((cat) => (
                        <option key={cat._id} value={cat.name}>{cat.name}</option>
                      ))
                    )}
                  </select>
                  {selectedCat?.defaultDepartment && (
                    <span className="form-hint">
                      Routed to: <strong>{selectedCat.defaultDepartment.name}</strong>
                    </span>
                  )}
                  {fieldErrors.category && <span className="form-error">{fieldErrors.category}</span>}
                </div>

                <div className="form-field">
                  <label htmlFor="grv-priority" className="form-label">Priority</label>
                  <select
                    id="grv-priority"
                    name="priority"
                    className="select"
                    value={form.priority}
                    onChange={onChange}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <span className="form-hint">Urgent should be reserved for safety or time-critical issues.</span>
                </div>

                <div className="form-field full">
                  <label htmlFor="grv-description" className="form-label">
                    <span>Detailed Description<span className="required">*</span></span>
                    <span className="form-hint tabular">{form.description.length}/2500</span>
                  </label>
                  <textarea
                    id="grv-description"
                    name="description"
                    rows={7}
                    maxLength={2500}
                    className={`textarea ${fieldErrors.description ? 'is-invalid' : ''}`}
                    placeholder="Include what happened, when it started, location/course details, and any steps you already tried."
                    value={form.description}
                    onChange={onChange}
                    required
                  />
                  {fieldErrors.description && <span className="form-error">{fieldErrors.description}</span>}
                </div>
              </div>
            </div>

            <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.625rem' }}>
              <Link to="/student/grievances" className="btn btn-secondary">
                Cancel
              </Link>
              <button type="submit" className="btn btn-primary" disabled={submitting || loadingCats || categories.length === 0}>
                {submitting ? (
                  <>
                    <Loader2 size={15} className="spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send size={15} />
                    Submit Grievance
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <aside className="card">
          <div className="card-header">
            <h3>Submission Guidelines</h3>
          </div>
          <div className="card-body stack-sm" style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            <p><strong>Tracking ID:</strong> Once submitted, a unique <span className="mono">GRV-YYYY-NNNN</span> code is generated for reference.</p>
            <p><strong>Editing &amp; Deletion:</strong> You can edit details while the status is <em>Submitted</em> or <em>Under Review</em>, and delete only while <em>Submitted</em>.</p>
            <p><strong>Updates &amp; Replies:</strong> Track progress and exchange messages with officers directly from the grievance details page.</p>
            <p><strong>Reopening:</strong> If a resolved or rejected grievance requires follow-up, you can reopen it with a reason.</p>
          </div>
        </aside>
      </div>
    </AppLayout>
  );
};

export default SubmitGrievance;
