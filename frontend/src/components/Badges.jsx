export const StatusBadge = ({ status }) => {
  const slug = String(status || 'Submitted').toLowerCase().replace(/\s+/g, '-');
  return (
    <span className={`badge badge-${slug}`}>
      <span className="badge-dot" aria-hidden="true" />
      {status}
    </span>
  );
};

export const PriorityBadge = ({ priority }) => {
  const slug = String(priority || 'Medium').toLowerCase();
  return <span className={`badge badge-${slug}`}>{priority}</span>;
};

export const ActiveBadge = ({ isActive }) => (
  <span className={`badge ${isActive ? 'badge-active' : 'badge-inactive'}`}>
    <span className="badge-dot" aria-hidden="true" />
    {isActive ? 'Active' : 'Inactive'}
  </span>
);
