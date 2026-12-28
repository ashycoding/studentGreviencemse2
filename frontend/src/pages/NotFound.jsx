import { Link } from 'react-router-dom';
import { FileQuestion } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getHomeRouteForRole } from '../utils/constants';

const NotFound = () => {
  const { user } = useAuth();
  const backRoute = user ? getHomeRouteForRole(user.role) : '/';

  return (
    <div className="page-loader" style={{ minHeight: '100vh', padding: '2rem' }}>
      <div className="card" style={{ maxWidth: 440, width: '100%' }}>
        <div className="empty-state">
          <div className="empty-icon">
            <FileQuestion size={24} />
          </div>
          <h3>Page not found</h3>
          <p>The page you are looking for does not exist or may have been moved.</p>
          <Link to={backRoute} className="btn btn-primary" style={{ marginTop: '0.5rem' }}>
            {user ? 'Return to dashboard' : 'Return home'}
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
