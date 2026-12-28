import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, PlusCircle, RotateCw, X } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { Pagination } from '../components/Pagination';
import { TableSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { grievanceApi, catalogApi } from '../api/services';
import {
  ROLES,
  GRIEVANCE_STATUSES,
  PRIORITIES,
  getGrievanceDetailRoute,
} from '../utils/constants';
import { formatDate, extractApiError } from '../utils/format';

const GrievanceListPage = ({ title, subtitle }) => {
  const { user } = useAuth();
  const isStudent = user?.role === ROLES.STUDENT;
  const isAdmin = user?.role === ROLES.ADMIN;
  const isOfficer = user?.role === ROLES.DEPARTMENT_OFFICER;

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [categories, setCategories] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    status: '',
    category: '',
    priority: '',
    department: '',
    assignedTo: '',
    sortBy: 'createdAt',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const loadMeta = async () => {
      try {
        const [catRes, deptRes] = await Promise.all([
          catalogApi.getCategories(),
          isAdmin ? catalogApi.getDepartments() : Promise.resolve({ data: [] }),
        ]);
        if (!active) return;
        setCategories(catRes.data || []);
        setDepartments(deptRes.data || []);
      } catch {
        // Non-blocking filter metadata load
      }
    };
    loadMeta();
    return () => {
      active = false;
    };
  }, [isAdmin]);

  // Debounce search input cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput.trim() ? prev : { ...prev, search: searchInput.trim(), page: 1 }
      );
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const [reloadTick, setReloadTick] = useState(0);
  const triggerReload = () => {
    setLoading(true);
    setError('');
    setReloadTick((t) => t + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    const params = { page: filters.page, limit: filters.limit, sortBy: filters.sortBy, sortOrder: filters.sortOrder };
    if (filters.search) params.search = filters.search;
    if (filters.status) params.status = filters.status;
    if (filters.category) params.category = filters.category;
    if (filters.priority) params.priority = filters.priority;
    if (filters.department) params.department = filters.department;
    if (filters.assignedTo) params.assignedTo = filters.assignedTo;

    grievanceApi
      .list(params, controller.signal)
      .then((res) => {
        setItems(res.data || []);
        setMeta(res.meta || null);
        setError('');
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(extractApiError(err, 'Failed to fetch grievances.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [filters, reloadTick]);

  const setFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const hasActiveFilters = Boolean(
    filters.search || filters.status || filters.category || filters.priority || filters.department || filters.assignedTo
  );

  const clearFilters = () => {
    setSearchInput('');
    setFilters((prev) => ({
      ...prev,
      search: '',
      status: '',
      category: '',
      priority: '',
      department: '',
      assignedTo: '',
      page: 1,
    }));
  };

  return (
    <AppLayout title={title}>
      <div className="page-header">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={triggerReload}>
            <RotateCw size={14} />
            Refresh
          </button>
          {isStudent && (
            <Link to="/student/submit" className="btn btn-primary btn-sm">
              <PlusCircle size={15} />
              Submit Grievance
            </Link>
          )}
        </div>
      </div>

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
                placeholder="Search by tracking ID, title, or description..."
                aria-label="Search grievances"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>

            <select
              className="select toolbar-select"
              aria-label="Filter by status"
              value={filters.status}
              onChange={(e) => setFilter('status', e.target.value)}
            >
              <option value="">All statuses</option>
              {GRIEVANCE_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              className="select toolbar-select"
              aria-label="Filter by category"
              value={filters.category}
              onChange={(e) => setFilter('category', e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c._id} value={c.name}>{c.name}</option>
              ))}
            </select>

            <select
              className="select toolbar-select"
              aria-label="Filter by priority"
              value={filters.priority}
              onChange={(e) => setFilter('priority', e.target.value)}
            >
              <option value="">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>

            {isAdmin && (
              <select
                className="select toolbar-select"
                aria-label="Filter by department"
                value={filters.department}
                onChange={(e) => setFilter('department', e.target.value)}
              >
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>{d.name}</option>
                ))}
              </select>
            )}

            {(isAdmin || isOfficer) && (
              <select
                className="select toolbar-select"
                aria-label="Filter by assignment"
                value={filters.assignedTo}
                onChange={(e) => setFilter('assignedTo', e.target.value)}
              >
                <option value="">Any assignee</option>
                {isOfficer && <option value="me">Assigned to me</option>}
                <option value="unassigned">Unassigned</option>
              </select>
            )}

            <select
              className="select toolbar-select"
              aria-label="Sort order"
              value={`${filters.sortBy}:${filters.sortOrder}`}
              onChange={(e) => {
                const [sortBy, sortOrder] = e.target.value.split(':');
                setFilters((prev) => ({ ...prev, sortBy, sortOrder, page: 1 }));
              }}
            >
              <option value="createdAt:desc">Newest first</option>
              <option value="createdAt:asc">Oldest first</option>
              <option value="priorityRank:desc">Highest priority</option>
              <option value="updatedAt:desc">Recently updated</option>
            </select>

            {hasActiveFilters && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
                <X size={14} />
                Clear
              </button>
            )}
          </div>

          {loading ? (
            <TableSkeleton rows={6} cols={isStudent ? 6 : 7} />
          ) : items.length === 0 ? (
            <EmptyState
              title={hasActiveFilters ? 'No matching grievances' : 'No grievances found'}
              description={
                hasActiveFilters
                  ? 'Try adjusting or clearing your search filters.'
                  : isStudent
                    ? 'Submit your first grievance to start tracking it here.'
                    : 'No grievances are currently available in this queue.'
              }
              action={
                hasActiveFilters ? (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                    Clear filters
                  </button>
                ) : isStudent ? (
                  <Link to="/student/submit" className="btn btn-primary btn-sm">
                    <PlusCircle size={15} />
                    Submit Grievance
                  </Link>
                ) : null
              }
            />
          ) : (
            <>
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tracking ID</th>
                      <th>Grievance</th>
                      {!isStudent && <th>Student</th>}
                      <th>Department</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((g) => (
                      <tr key={g._id}>
                        <td className="mono">{g.trackingId}</td>
                        <td className="table-title-cell">
                          <Link to={getGrievanceDetailRoute(user.role, g._id)} className="table-title-link">
                            {g.title}
                          </Link>
                          <div className="table-meta">{g.category}</div>
                        </td>
                        {!isStudent && (
                          <td>
                            <div style={{ fontWeight: 500 }}>{g.user?.name || '—'}</div>
                            <div className="table-meta">{g.user?.studentId || g.user?.email || ''}</div>
                          </td>
                        )}
                        <td>
                          <div>{g.department?.name || 'Unassigned'}</div>
                          {g.assignedTo && (
                            <div className="table-meta">{g.assignedTo.name}</div>
                          )}
                        </td>
                        <td><PriorityBadge priority={g.priority} /></td>
                        <td><StatusBadge status={g.status} /></td>
                        <td className="table-meta">{formatDate(g.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination meta={meta} onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))} />
            </>
          )}
        </div>
      )}
    </AppLayout>
  );
};

export default GrievanceListPage;
