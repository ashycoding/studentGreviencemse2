import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  PlusCircle,
  FileText,
  UserCircle,
  LogOut,
  Users,
  UserCog,
  Building2,
  BarChart3,
  Menu,
  X,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ROLES, ROLE_LABELS } from '../utils/constants';
import { getInitials } from '../utils/format';

const NAV_BY_ROLE = {
  [ROLES.STUDENT]: [
    {
      label: 'Workspace',
      items: [
        { to: '/student/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/student/submit', label: 'Submit Grievance', icon: PlusCircle },
        { to: '/student/grievances', label: 'My Grievances', icon: FileText },
      ],
    },
    {
      label: 'Account',
      items: [{ to: '/profile', label: 'Profile & Security', icon: UserCircle }],
    },
  ],
  [ROLES.DEPARTMENT_OFFICER]: [
    {
      label: 'Operations',
      items: [
        { to: '/officer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/officer/grievances', label: 'Assigned Queue', icon: ClipboardList },
      ],
    },
    {
      label: 'Account',
      items: [{ to: '/profile', label: 'Profile & Security', icon: UserCircle }],
    },
  ],
  [ROLES.ADMIN]: [
    {
      label: 'Overview',
      items: [
        { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { to: '/admin/grievances', label: 'All Grievances', icon: FileText },
        { to: '/admin/analytics', label: 'Analytics & Reports', icon: BarChart3 },
      ],
    },
    {
      label: 'Administration',
      items: [
        { to: '/admin/students', label: 'Manage Students', icon: Users },
        { to: '/admin/officers', label: 'Manage Officers', icon: UserCog },
        { to: '/admin/departments', label: 'Departments & Categories', icon: Building2 },
      ],
    },
    {
      label: 'Account',
      items: [{ to: '/profile', label: 'Profile & Security', icon: UserCircle }],
    },
  ],
};

export const AppLayout = ({ title, children }) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const sections = NAV_BY_ROLE[user?.role] || NAV_BY_ROLE[ROLES.STUDENT];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">
            <ShieldCheck size={19} />
          </div>
          <div className="brand-text">
            <span className="brand-name">CampusResolve</span>
            <span className="brand-sub">Grievance Portal</span>
          </div>
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => (
            <div key={section.label}>
              <div className="nav-section-label">{section.label}</div>
              <div className="nav-list">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                    >
                      <Icon size={17} />
                      <span>{item.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="avatar">{getInitials(user?.name)}</div>
            <div className="sidebar-user-meta">
              <div className="sidebar-user-name">{user?.name}</div>
              <div className="sidebar-user-role">{user?.department?.name || ROLE_LABELS[user?.role]}</div>
            </div>
          </div>
          <button type="button" className="sidebar-logout" onClick={handleLogout}>
            <LogOut size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-toggle"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={19} />
            </button>
            <span className="topbar-title">{title || 'CampusResolve'}</span>
          </div>
          <div className="topbar-right">
            <span className="role-pill">{ROLE_LABELS[user?.role] || 'User'}</span>
          </div>
        </header>

        <main className="page-container">{children}</main>
      </div>
    </div>
  );
};
