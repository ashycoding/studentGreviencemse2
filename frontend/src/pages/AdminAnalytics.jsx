import { useState, useEffect } from 'react';
import { Download, FileText, CheckCircle2, Clock } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { StatCard } from '../components/StatCard';
import { DonutChart, HorizontalBarChart, MonthlyTrendChart } from '../components/Charts';
import { StatsSkeleton, TableSkeleton } from '../components/Skeletons';
import { EmptyState, ErrorState } from '../components/States';
import { useToast } from '../context/ToastContext';
import { statsApi } from '../api/services';
import { STATUS_COLORS, PRIORITY_COLORS, CATEGORY_COLORS } from '../utils/constants';
import { extractApiError } from '../utils/format';

const AdminAnalytics = () => {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [deptStats, setDeptStats] = useState([]);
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
    ])
      .then(([sRes, dRes]) => {
        setStats(sRes.data);
        setDeptStats(dRes.data || []);
        setError('');
      })
      .catch((err) => {
        if (err.code === 'ERR_CANCELED') return;
        setError(extractApiError(err, 'Failed to load analytics report.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadTick]);

  const exportCsv = () => {
    if (!deptStats.length) {
      toast.info('No department rows available to export.');
      return;
    }
    const headers = [
      'Department',
      'Code',
      'Total',
      'Open',
      'In Progress',
      'Resolved',
      'Rejected',
      'High/Urgent',
      'Resolution Rate (%)',
      'Avg Resolution (hrs)',
    ];
    const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = deptStats.map((d) => [
      d.departmentName,
      d.departmentCode,
      d.total,
      d.open,
      d.inProgress,
      d.resolved,
      d.rejected,
      d.highPriorityCount,
      d.resolutionRate,
      d.avgResolutionHours ?? 'N/A',
    ]);
    const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `department-grievance-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Department report exported as CSV.');
  };

  const resolutionRate = stats?.summary?.total
    ? Math.round((stats.summary.resolved / stats.summary.total) * 1000) / 10
    : 0;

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

  const priorityItems = stats
    ? ['Urgent', 'High', 'Medium', 'Low'].map((p) => ({
        label: p,
        value: stats.byPriority?.[p] || 0,
        color: PRIORITY_COLORS[p],
      }))
    : [];

  return (
    <AppLayout title="Analytics & Reports">
      <div className="page-header">
        <div>
          <h1>Analytics &amp; Reports</h1>
          <p>Live institutional metrics computed directly from MongoDB aggregation pipelines.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={exportCsv} disabled={loading || !deptStats.length}>
            <Download size={15} />
            Export Department CSV
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={triggerReload} />
      ) : (
        <>
          {loading ? (
            <StatsSkeleton count={3} />
          ) : (
            <div className="stats-grid stats-grid-3">
              <StatCard
                label="Total Volume"
                value={stats?.summary?.total ?? 0}
                hint={`${stats?.summary?.open ?? 0} open • ${stats?.summary?.rejected ?? 0} rejected`}
                icon={FileText}
                tone="blue"
              />
              <StatCard
                label="Resolution Rate"
                value={`${resolutionRate}%`}
                hint={`${stats?.summary?.resolved ?? 0} cases resolved`}
                icon={CheckCircle2}
                tone="green"
              />
              <StatCard
                label="Avg Resolution Time"
                value={stats?.summary?.avgResolutionHours != null ? `${stats.summary.avgResolutionHours}h` : '—'}
                hint="Time from submission to resolve"
                icon={Clock}
                tone="teal"
              />
            </div>
          )}

          <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
            <div className="card">
              <div className="card-header"><h2>Monthly Submission Trend</h2></div>
              <div className="card-body">
                {loading ? <div className="skeleton" style={{ height: 170 }} /> : <MonthlyTrendChart data={stats?.monthlyTrend || []} />}
              </div>
            </div>
            <div className="card">
              <div className="card-header"><h2>Status Breakdown</h2></div>
              <div className="card-body">
                {loading ? <div className="skeleton" style={{ height: 150 }} /> : <DonutChart items={statusItems} centerLabel="Cases" />}
              </div>
            </div>
          </div>

          <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
            <div className="card">
              <div className="card-header"><h2>Volume by Category</h2></div>
              <div className="card-body">
                {loading ? <div className="skeleton" style={{ height: 150 }} /> : <HorizontalBarChart items={categoryItems} />}
              </div>
            </div>
            <div className="card">
              <div className="card-header"><h2>Volume by Priority</h2></div>
              <div className="card-body">
                {loading ? <div className="skeleton" style={{ height: 150 }} /> : <HorizontalBarChart items={priorityItems} />}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2>Department Performance Report</h2>
                <p className="card-subtitle">Detailed SLA and throughput comparison across departments</p>
              </div>
            </div>
            {loading ? (
              <TableSkeleton rows={5} cols={8} />
            ) : deptStats.length === 0 ? (
              <EmptyState title="No department metrics yet" description="Department metrics populate once grievances are submitted." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Department</th>
                      <th>Total</th>
                      <th>Open</th>
                      <th>In Progress</th>
                      <th>Resolved</th>
                      <th>Rejected</th>
                      <th>High/Urgent</th>
                      <th>Resolution Rate</th>
                      <th>Avg Time</th>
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
                        <td className="tabular">{d.inProgress}</td>
                        <td className="tabular">{d.resolved}</td>
                        <td className="tabular">{d.rejected}</td>
                        <td className="tabular">{d.highPriorityCount}</td>
                        <td className="tabular" style={{ fontWeight: 600 }}>{d.resolutionRate}%</td>
                        <td className="tabular">{d.avgResolutionHours != null ? `${d.avgResolutionHours}h` : '—'}</td>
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

export default AdminAnalytics;
