export const StatsSkeleton = ({ count = 4 }) => (
  <div className={`stats-grid ${count === 3 ? 'stats-grid-3' : ''}`}>
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="stat-card" aria-hidden="true">
        <div style={{ flex: 1 }}>
          <div className="skeleton" style={{ height: 14, width: '55%', marginBottom: 12 }} />
          <div className="skeleton" style={{ height: 28, width: '38%', marginBottom: 8 }} />
          <div className="skeleton" style={{ height: 12, width: '70%' }} />
        </div>
        <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 8 }} />
      </div>
    ))}
  </div>
);

export const TableSkeleton = ({ rows = 5, cols = 5 }) => (
  <div className="table-wrap" aria-hidden="true">
    <table className="table">
      <thead>
        <tr>
          {Array.from({ length: cols }).map((_, i) => (
            <th key={i}>
              <div className="skeleton" style={{ height: 12, width: '70%' }} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: rows }).map((_, r) => (
          <tr key={r}>
            {Array.from({ length: cols }).map((__, c) => (
              <td key={c}>
                <div className="skeleton" style={{ height: 16, width: c === 0 ? '85%' : '65%' }} />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export const PageLoader = ({ label = 'Loading...' }) => (
  <div className="page-loader" role="status">
    <div
      className="spin"
      style={{
        width: 28,
        height: 28,
        borderRadius: '50%',
        border: '3px solid var(--border-default)',
        borderTopColor: 'var(--brand-600)',
      }}
    />
    <span>{label}</span>
  </div>
);
