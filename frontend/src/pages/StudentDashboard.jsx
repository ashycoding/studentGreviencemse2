import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Clock,
  CheckCircle2,
  RotateCcw,
  PlusCircle,
  ArrowRight,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { StatCard } from '../components/StatCard';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { DonutChart, HorizontalBarChart } from '../components/Charts';
import { StatsSkeleton, TableSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/States';
import { useAuth } from '../context/AuthContext';
import { statsApi, grievanceApi } from '../api/services';
import { STATUS_COLORS, CATEGORY_COLORS } from '../utils/constants';
import { formatDate, extractApiError } from '../utils/format';

const StudentDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [reloadTick, setReloadTick] = useState(0);
  const triggerReload = () => {
    setLoading(true);
    setError('');
    setReloadTick((t) => t + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      statsApi.getDashboard(controller.signal),
      grievanceApi.list({ limit: 5, sortBy: 'updatedAt', sortOrder: 'desc' }, controller.signal),
    ])
      .then(([statsRes, listRes]) => {
        setStats(statsRes.data);
        setRecent(listRes.data || []);
        setError('');
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(extractApiError(err, 'Failed to load your dashboard.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadTick]);

  const statusItems = stats
    ? Object.entries(stats.byStatus || {}).map(([label, value]) => ({
        label,
        value,
        color: STATUS_COLORS[label] || '#64748b',
      }))
    : [];

  const categoryItems = stats
    ? Object.entries(stats.byCategory || {}).map(([label, value], idx) => ({
        label,
        value,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
      }))
    : [];

  return (
    <AppLayout title="Student Dashboard">
      <div className="page-header">
        <div>
          <h1>Welcome, {user?.name}</h1>
          <p>Track your submitted grievances, monitor department updates, and submit new concerns.</p>
        </div>
        <div className="page-actions">
          <Link to="/student/grievances" className="btn btn-secondary">
            View all grievances
          </Link>
          <Link to="/student/submit" className="btn btn-primary">
            <PlusCircle size={16} />
            Submit Grievance
          </Link>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={triggerReload} />
      ) : (
        <>
          {loading ? (
            <StatsSkeleton count={4} />
          ) : (
            <div className="stats-grid">
              <StatCard
                label="Total Submitted"
                value={stats?.summary?.total ?? 0}
                hint="All time cases"
                icon={FileText}
                tone="blue"
              />
              <StatCard
                label="Active / Open"
                value={stats?.summary?.open ?? 0}
                hint="Pending or in progress"
                icon={Clock}
                tone="amber"
              />
              <StatCard
                label="Resolved"
                value={stats?.summary?.resolved ?? 0}
                hint={
                  stats?.summary?.avgResolutionHours != null
                    ? `Avg ${stats.summary.avgResolutionHours}h resolution`
                    : 'Completed cases'
                }
                icon={CheckCircle2}
                tone="green"
              />
              <StatCard
                label="Reopened"
                value={stats?.summary?.reopened ?? 0}
                hint="Follow-up requested"
                icon={RotateCcw}
                tone="violet"
              />
            </div>
          )}

          <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <h2>Status Overview</h2>
                  <p className="card-subtitle">Distribution across workflow stages</p>
                </div>
              </div>
              <div className="card-body">
                {loading ? (
                  <div className="skeleton" style={{ height: 148 }} />
                ) : (
                  <DonutChart items={statusItems} centerLabel="Cases" />
                )}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2>By Category</h2>
                  <p className="card-subtitle">Where your concerns are filed</p>
                </div>
              </div>
              <div className="card-body">
                {loading ? (
                  <div className="skeleton" style={{ height: 148 }} />
                ) : (
                  <HorizontalBarChart
                    items={categoryItems}
                    emptyText="Submit your first grievance to see category distribution."
                  />
                )}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2>Recent Activity</h2>
                <p className="card-subtitle">Most recently updated grievances</p>
              </div>
              <Link to="/student/grievances" className="btn btn-ghost btn-sm">
                See all <ArrowRight size={14} />
              </Link>
            </div>
            {loading ? (
              <TableSkeleton rows={4} cols={5} />
            ) : recent.length === 0 ? (
              <EmptyState
                title="No grievances submitted yet"
                description="When you submit a concern, you can track its status timeline and department replies right here."
                action={
                  <Link to="/student/submit" className="btn btn-primary btn-sm">
                    <PlusCircle size={15} />
                    Submit your first grievance
                  </Link>
                }
              />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tracking ID</th>
                      <th>Title</th>
                      <th>Category</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Updated</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((g) => (
                      <tr key={g._id}>
                        <td className="mono">{g.trackingId}</td>
                        <td className="table-title-cell">
                          <Link to={`/student/grievances/${g._id}`} className="table-title-link">
                            {g.title}
                          </Link>
                        </td>
                        <td>{g.category}</td>
                        <td><PriorityBadge priority={g.priority} /></td>
                        <td><StatusBadge status={g.status} /></td>
                        <td className="table-meta">{formatDate(g.updatedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </AppLayout>
  );
};

export default StudentDashboard;
