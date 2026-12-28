import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Clock,
  CheckCircle2,
  UserX,
  ArrowRight,
  BarChart3,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { StatCard } from '../components/StatCard';
import { StatusBadge, PriorityBadge } from '../components/Badges';
import { DonutChart, MonthlyTrendChart, HorizontalBarChart } from '../components/Charts';
import { StatsSkeleton, TableSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/States';
import { statsApi, grievanceApi } from '../api/services';
import { STATUS_COLORS, PRIORITY_COLORS } from '../utils/constants';
import { formatDate, extractApiError } from '../utils/format';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [deptStats, setDeptStats] = useState([]);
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
      statsApi.getDepartments(controller.signal),
      grievanceApi.list({ limit: 6, sortBy: 'createdAt', sortOrder: 'desc' }, controller.signal),
    ])
      .then(([sRes, dRes, rRes]) => {
        setStats(sRes.data);
        setDeptStats(dRes.data || []);
        setRecent(rRes.data || []);
        setError('');
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(extractApiError(err, 'Failed to load admin overview.'));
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

  return (
    <AppLayout title="Admin Dashboard">
      <div className="page-header">
        <div>
          <h1>Institutional Overview</h1>
          <p>Monitor campus-wide grievance volume, assignment coverage, and department performance.</p>
        </div>
        <div className="page-actions">
          <Link to="/admin/analytics" className="btn btn-secondary">
            <BarChart3 size={15} />
            Analytics &amp; Reports
          </Link>
          <Link to="/admin/grievances" className="btn btn-primary">
            Manage Grievances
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
                label="Total Grievances"
                value={stats?.summary?.total ?? 0}
                hint="Across all departments"
                icon={FileText}
                tone="blue"
              />
              <StatCard
                label="Open Cases"
                value={stats?.summary?.open ?? 0}
                hint="Active workflow queue"
                icon={Clock}
                tone="amber"
              />
              <StatCard
                label="Unassigned"
                value={stats?.summary?.unassigned ?? 0}
                hint="Require officer assignment"
                icon={UserX}
                tone="rose"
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
            </div>
          )}

          <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <h2>Monthly Submissions</h2>
                  <p className="card-subtitle">Last 6 active months</p>
                </div>
              </div>
              <div className="card-body">
                {loading ? <div className="skeleton" style={{ height: 170 }} /> : <MonthlyTrendChart data={stats?.monthlyTrend || []} />}
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2>Status Distribution</h2>
                  <p className="card-subtitle">Live case counts by stage</p>
                </div>
              </div>
              <div className="card-body">
                {loading ? <div className="skeleton" style={{ height: 150 }} /> : <DonutChart items={statusItems} centerLabel="Total" />}
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
            <div className="card">
              <div className="card-header">
                <h2>Department Workload</h2>
              </div>
              {loading ? (
                <TableSkeleton rows={4} cols={4} />
              ) : deptStats.length === 0 ? (
                <EmptyState title="No department data yet" description="Metrics appear once grievances are filed." />
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Department</th>
                        <th>Total</th>
                        <th>Open</th>
                        <th>Resolution</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deptStats.map((d) => (
                        <tr key={d.departmentCode + (d.departmentId || '')}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{d.departmentName}</div>
                            <div className="table-meta mono">{d.departmentCode}</div>
                          </td>
                          <td className="tabular">{d.total}</td>
                          <td className="tabular">{d.open}</td>
                          <td className="tabular">{d.resolutionRate}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2>Priority Breakdown</h2>
              </div>
              <div className="card-body">
                {loading ? <div className="skeleton" style={{ height: 150 }} /> : <HorizontalBarChart items={priorityItems} />}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2>Recent Submissions</h2>
                <p className="card-subtitle">Latest cases filed by students</p>
              </div>
              <Link to="/admin/grievances" className="btn btn-ghost btn-sm">
                View all <ArrowRight size={14} />
              </Link>
            </div>
            {loading ? (
              <TableSkeleton rows={4} cols={6} />
            ) : recent.length === 0 ? (
              <EmptyState title="No grievances submitted yet" description="New student submissions will appear here." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Tracking ID</th>
                      <th>Title</th>
                      <th>Student</th>
                      <th>Department</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Submitted</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((g) => (
                      <tr key={g._id}>
                        <td className="mono">{g.trackingId}</td>
                        <td className="table-title-cell">
                          <Link to={`/admin/grievances/${g._id}`} className="table-title-link">
                            {g.title}
                          </Link>
                        </td>
                        <td>{g.user?.name || '—'}</td>
                        <td>{g.department?.name || 'Unassigned'}</td>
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

export default AdminDashboard;
