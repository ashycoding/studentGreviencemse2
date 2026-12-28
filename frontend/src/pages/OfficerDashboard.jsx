import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertOctagon,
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
import { STATUS_COLORS, PRIORITY_COLORS } from '../utils/constants';
import { formatDate, extractApiError } from '../utils/format';

const OfficerDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [deptStats, setDeptStats] = useState([]);
  const [queue, setQueue] = useState([]);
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
      statsApi.getDepartments(controller.signal),
      grievanceApi.list({ limit: 6, sortBy: 'priorityRank', sortOrder: 'desc' }, controller.signal),
    ])
      .then(([sRes, dRes, qRes]) => {
        setStats(sRes.data);
        setDeptStats(dRes.data || []);
        setQueue(qRes.data || []);
        setError('');
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(extractApiError(err, 'Failed to load officer dashboard.'));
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

  const priorityItems = stats
    ? ['Urgent', 'High', 'Medium', 'Low'].map((p) => ({
        label: p,
        value: stats.byPriority?.[p] || 0,
        color: PRIORITY_COLORS[p],
      }))
    : [];

  const myDept = deptStats[0];

  return (
    <AppLayout title="Department Officer Dashboard">
      <div className="page-header">
        <div>
          <h1>{user?.department?.name || 'Department'} Workspace</h1>
          <p>Review assigned grievances, prioritize urgent cases, and record resolution remarks.</p>
        </div>
        <div className="page-actions">
          <Link to="/officer/grievances" className="btn btn-primary">
            Open Assigned Queue
            <ArrowRight size={15} />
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
                label="Department Cases"
                value={stats?.summary?.total ?? 0}
                hint={myDept ? `${myDept.resolutionRate}% resolution rate` : 'Assigned & department scope'}
                icon={ClipboardList}
                tone="blue"
              />
              <StatCard
                label="Open Backlog"
                value={stats?.summary?.open ?? 0}
                hint="Awaiting resolution"
                icon={Clock}
                tone="amber"
              />
              <StatCard
                label="Unassigned"
                value={stats?.summary?.unassigned ?? 0}
                hint="No officer assigned yet"
                icon={AlertOctagon}
                tone="rose"
              />
              <StatCard
                label="Resolved"
                value={stats?.summary?.resolved ?? 0}
                hint={
                  stats?.summary?.avgResolutionHours != null
                    ? `Avg ${stats.summary.avgResolutionHours}h`
                    : 'Completed'
                }
                icon={CheckCircle2}
                tone="green"
              />
            </div>
          )}

          <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <h2>Workload by Status</h2>
                  <p className="card-subtitle">Current lifecycle breakdown</p>
                </div>
              </div>
              <div className="card-body">
                {loading ? <div className="skeleton" style={{ height: 148 }} /> : <DonutChart items={statusItems} centerLabel="Cases" />}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2>Workload by Priority</h2>
                  <p className="card-subtitle">Focus on Urgent &amp; High cases first</p>
                </div>
              </div>
              <div className="card-body">
                {loading ? <div className="skeleton" style={{ height: 148 }} /> : <HorizontalBarChart items={priorityItems} />}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2>Highest Priority Queue</h2>
                <p className="card-subtitle">Cases authorized for your department</p>
              </div>
              <Link to="/officer/grievances" className="btn btn-ghost btn-sm">
                View queue <ArrowRight size={14} />
              </Link>
            </div>
            {loading ? (
              <TableSkeleton rows={4} cols={6} />
            ) : queue.length === 0 ? (
              <EmptyState
                title="Queue is clear"
                description="There are currently no grievances assigned to you or your department."
              />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tracking ID</th>
                      <th>Title</th>
                      <th>Student</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {queue.map((g) => (
                      <tr key={g._id}>
                        <td className="mono">{g.trackingId}</td>
                        <td className="table-title-cell">
                          <Link to={`/officer/grievances/${g._id}`} className="table-title-link">
                            {g.title}
                          </Link>
                        </td>
                        <td>{g.user?.name || '—'}</td>
                        <td><PriorityBadge priority={g.priority} /></td>
                        <td><StatusBadge status={g.status} /></td>
                        <td className="table-meta">{formatDate(g.createdAt)}</td>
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

export default OfficerDashboard;
