import { formatMonthLabel } from '../utils/format';

export const HorizontalBarChart = ({ items = [], emptyText = 'No data available yet.' }) => {
  if (!items.length) {
    return <p className="card-subtitle">{emptyText}</p>;
  }
  const max = Math.max(...items.map((item) => item.value), 1);

  return (
    <div className="bar-chart">
      {items.map((item) => {
        const pct = Math.round((item.value / max) * 100);
        return (
          <div key={item.label} className="bar-row">
            <div className="bar-row-head">
              <span className="bar-row-label">{item.label}</span>
              <span className="bar-row-value">{item.value}</span>
            </div>
            <div className="bar-track">
              <div
                className="bar-fill"
                style={{ width: `${Math.max(pct, item.value > 0 ? 4 : 0)}%`, background: item.color || 'var(--brand-600)' }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const DonutChart = ({ items = [], size = 148, stroke = 20, centerLabel = 'Total' }) => {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const segments = [];
  items.reduce((offset, item) => {
    const pct = total > 0 ? item.value / total : 0;
    const dash = pct * circumference;
    if (item.value > 0) {
      segments.push({ ...item, dash, offset });
    }
    return offset + dash;
  }, 0);

  return (
    <div className="donut-wrap">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${centerLabel} breakdown`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth={stroke}
        />
        {segments.map((seg) => (
          <circle
            key={seg.label}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth={stroke}
            strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
            strokeDashoffset={-seg.offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ))}
        <text
          x="50%"
          y="48%"
          textAnchor="middle"
          fill="#0f172a"
          fontSize="24"
          fontWeight="700"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {total}
        </text>
        <text x="50%" y="62%" textAnchor="middle" fill="#64748b" fontSize="11" fontWeight="500">
          {centerLabel}
        </text>
      </svg>

      <div className="donut-legend">
        {items.length === 0 ? (
          <p className="card-subtitle">No records yet.</p>
        ) : (
          items.map((item) => (
            <div key={item.label} className="legend-item">
              <span className="legend-left">
                <span className="legend-swatch" style={{ background: item.color }} />
                {item.label}
              </span>
              <span className="legend-val">
                {item.value}
                {total > 0 ? ` (${Math.round((item.value / total) * 100)}%)` : ''}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const MonthlyTrendChart = ({ data = [], emptyText = 'Trend data will appear as grievances are submitted.' }) => {
  if (!data.length) {
    return <p className="card-subtitle">{emptyText}</p>;
  }
  const max = Math.max(...data.map((d) => d.count), 1);

  return (
    <div className="trend-chart" role="img" aria-label="Monthly grievance submission trend">
      {data.map((d) => {
        const pct = Math.round((d.count / max) * 100);
        return (
          <div key={`${d.year}-${d.month}`} className="trend-col">
            <span className="trend-count">{d.count}</span>
            <div className="trend-bar-wrap">
              <div className="trend-bar" style={{ height: `${Math.max(pct, d.count > 0 ? 8 : 0)}%` }} />
            </div>
            <span className="trend-label">{formatMonthLabel(d.year, d.month)}</span>
          </div>
        );
      })}
    </div>
  );
};
