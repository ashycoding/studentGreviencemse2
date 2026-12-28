import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  GitBranch,
  Building2,
  MessageSquare,
  BarChart3,
  Clock,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getHomeRouteForRole } from '../utils/constants';

const FEATURES = [
  {
    icon: GitBranch,
    tone: 'blue',
    title: 'Structured Resolution Workflow',
    desc: 'Every grievance moves through verified stages — Submitted, Under Review, Assigned, In Progress, Resolved, or Reopened — with complete accountability.',
  },
  {
    icon: Building2,
    tone: 'teal',
    title: 'Department Routing & Ownership',
    desc: 'Categories map directly to campus departments. Administrators assign tickets to designated officers with role-isolated queues.',
  },
  {
    icon: MessageSquare,
    tone: 'violet',
    title: 'Transparent Communication',
    desc: 'Two-way comment threads keep students informed, while internal staff notes let officers collaborate privately on complex escalations.',
  },
  {
    icon: Clock,
    tone: 'amber',
    title: 'Unique Tracking IDs & Timelines',
    desc: 'Every submission receives a permanent GRV tracking ID and an auditable activity timeline documenting every update, assignment, and remark.',
  },
  {
    icon: BarChart3,
    tone: 'green',
    title: 'Live Analytics & Reporting',
    desc: 'Role-scoped dashboards compute open backlogs, priority distribution, resolution times, and department-wise performance directly from live records.',
  },
  {
    icon: Lock,
    tone: 'rose',
    title: 'Role-Based Access Control',
    desc: 'Strict server-side authorization ensures students view only their own cases, officers manage authorized departments, and admins oversee the institution.',
  },
];

const WORKFLOW_STEPS = [
  { num: '01', title: 'Submit & Track', desc: 'Students file a grievance with category and priority and receive a unique tracking ID immediately.' },
  { num: '02', title: 'Review & Assign', desc: 'Administrators review incoming cases and assign them to the responsible department officer.' },
  { num: '03', title: 'Investigate & Update', desc: 'Officers update progress, communicate with the student, and coordinate resolution.' },
  { num: '04', title: 'Resolve or Reopen', desc: 'Closed cases record official resolution remarks and can be reopened if follow-up is needed.' },
];

const Landing = () => {
  const { user } = useAuth();
  const dashboardRoute = user ? getHomeRouteForRole(user.role) : null;

  return (
    <div className="landing">
      <header className="landing-nav">
        <div className="landing-nav-inner">
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', color: 'inherit' }}>
            <div className="brand-mark">
              <ShieldCheck size={19} />
            </div>
            <div style={{ lineHeight: 1.15 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.05rem' }}>
                CampusResolve
              </div>
              <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                University Portal
              </div>
            </div>
          </Link>

          <div className="landing-nav-links">
            {user ? (
              <Link to={dashboardRoute} className="btn btn-primary btn-sm">
                Go to Dashboard
                <ArrowRight size={15} />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  Sign in
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Student Registration
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="hero-inner">
          <div className="hero-eyebrow">
            <ShieldCheck size={14} />
            University Student Grievance Management System
          </div>
          <h1>Transparent, accountable resolution for every campus concern.</h1>
          <p>
            CampusResolve connects students, department officers, and university administrators in one structured
            platform — from submission and tracking ID assignment to resolution remarks and analytics.
          </p>
          <div className="hero-cta">
            {user ? (
              <Link to={dashboardRoute} className="btn btn-primary btn-lg">
                Open Workspace
                <ArrowRight size={17} />
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary btn-lg">
                  Create Student Account
                  <ArrowRight size={17} />
                </Link>
                <Link to="/login" className="btn btn-secondary btn-lg">
                  Sign in to Portal
                </Link>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="landing-section">
        <div className="section-heading">
          <h2>Built for modern campus governance</h2>
          <p>
            Designed for clarity across every stakeholder role — replacing emails and spreadsheets with verifiable
            workflows.
          </p>
        </div>
        <div className="feature-grid">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="feature-card">
                <div className={`stat-icon ${f.tone}`}>
                  <Icon size={20} />
                </div>
                <h3>{f.title}</h3>
                <p>{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="landing-section" style={{ paddingTop: 0 }}>
        <div className="section-heading">
          <h2>How the resolution lifecycle works</h2>
          <p>Every action is timestamped and preserved in a permanent audit history.</p>
        </div>
        <div className="workflow-strip">
          {WORKFLOW_STEPS.map((s) => (
            <div key={s.num} className="workflow-step">
              <div className="step-num">STEP {s.num}</div>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <footer className="landing-footer">
        <p>© {new Date().getFullYear()} CampusResolve — University Grievance Management Platform</p>
      </footer>
    </div>
  );
};

export default Landing;
