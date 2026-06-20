import { useState, useEffect, useRef } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import NotificationBell from './NotificationBell';
import OfflineBanner from './OfflineBanner';

/* ─── Icons ──────────────────────────────────────────────────────────────── */
const Ic = {
  grid:   <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  users:  <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  file:   <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>,
  layers: <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>,
  home:   <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>,
  check:  <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>,
  pill:   <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="M8.5 8.5 16 16"/></svg>,
  acct:   <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>,
  log:    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg>,
  plus:   <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>,
  logout: <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
  menu:   <svg width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>,
  search: <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>,
  chevL:  <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6"/></svg>,
  chevR:  <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6"/></svg>,
};

/* ─── Nav Config ─────────────────────────────────────────────────────────── */
const DOCTOR_NAV = [
  { path: '/dashboard',      label: 'Dashboard',     icon: Ic.grid   },
  { path: '/patients',       label: 'Patients',      icon: Ic.users  },
  { path: '/prescriptions',  label: 'Prescriptions', icon: Ic.file   },
  { path: '/templates',      label: 'Templates',     icon: Ic.layers },
  { path: '/clinic-profile', label: 'Clinic',        icon: Ic.home   },
  { path: '/account',        label: 'Account',       icon: Ic.acct   },
];
const ADMIN_NAV = [
  { path: '/admin/dashboard',  label: 'Dashboard', icon: Ic.grid  },
  { path: '/admin/approvals',  label: 'Approvals', icon: Ic.check },
  { path: '/admin/medicines',  label: 'Medicines', icon: Ic.pill  },
  { path: '/admin/audit-log',  label: 'Audit Log', icon: Ic.log   },
];

const getInitials = (name: string) =>
  name.split(/[\s._-]+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);

/* ─── Sidebar (module-level component) ──────────────────────────────────── */
interface SidebarProps {
  role: string | undefined;
  navItems: typeof DOCTOR_NAV;
  collapsed: boolean;
  displayName: string;
  spec: string;
  ini: string;
  currentPath: string;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  onNavClick: () => void;
}

const Sidebar = ({
  role, navItems, collapsed, displayName, spec, ini,
  currentPath, onNavigate, onLogout, onNavClick,
}: SidebarProps) => (
  <>
    {/* Logo */}
    <div
      className="flex items-center gap-3 px-4 py-5 border-b shrink-0"
      style={{ borderColor: 'var(--border-sidebar)', minHeight: 72 }}
    >
      <div
        className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center"
        style={{ background: 'linear-gradient(135deg,#2563EB,#7C3AED)' }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
          <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>
        </svg>
      </div>
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.div
            key="logo-text"
            initial={{ opacity: 0, width: 0 }}
            animate={{ opacity: 1, width: 'auto' }}
            exit={{ opacity: 0, width: 0 }}
            transition={{ duration: .18 }}
            className="overflow-hidden"
          >
            <p className="text-white font-bold text-[15px] leading-tight whitespace-nowrap">Auoshadh</p>
            <p className="text-[11px] whitespace-nowrap" style={{ color: 'var(--text-sidebar)' }}>Medical Platform</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>

    {/* Nav */}
    <nav className="flex-1 overflow-y-auto py-3 px-3">
      {!collapsed && (
        <p className="px-2 mb-2 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: '#475569' }}>
          {role === 'ADMIN' ? 'Administration' : 'Workspace'}
        </p>
      )}
      <ul className="space-y-0.5">
        {navItems.map(item => {
          const isActive = currentPath === item.path ||
            (item.path !== '/dashboard' && item.path !== '/admin/dashboard' && currentPath.startsWith(item.path));
          return (
            <li key={item.path}>
              <Link
                to={item.path}
                onClick={onNavClick}
                className={`nav-item ${isActive ? 'active' : ''}`}
                style={{ justifyContent: collapsed ? 'center' : 'flex-start', paddingLeft: collapsed ? 0 : undefined }}
                title={collapsed ? item.label : undefined}
              >
                <span className="nav-icon" style={{ color: isActive ? '#93C5FD' : 'var(--text-sidebar)', flexShrink: 0 }}>
                  {item.icon}
                </span>
                <AnimatePresence initial={false}>
                  {!collapsed && (
                    <motion.span key="label" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .12 }}
                      style={{ color: isActive ? '#E2E8F0' : 'var(--text-sidebar)', whiteSpace: 'nowrap' }}>
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
                {!collapsed && isActive && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />}
              </Link>
            </li>
          );
        })}
      </ul>

      {role === 'DOCTOR' && (
        <div className="mt-5">
          {!collapsed && (
            <p className="px-2 mb-2 text-[10.5px] font-semibold uppercase tracking-widest" style={{ color: '#475569' }}>
              Quick Actions
            </p>
          )}
          <button
            onClick={() => { onNavigate('/prescriptions/new'); onNavClick(); }}
            className="nav-item w-full"
            style={{ background: 'rgba(37,99,235,.18)', color: '#93C5FD', justifyContent: collapsed ? 'center' : 'flex-start', border: '1px solid rgba(37,99,235,.2)' }}
            title={collapsed ? 'New Prescription' : undefined}
          >
            <span style={{ flexShrink: 0 }}>{Ic.plus}</span>
            <AnimatePresence initial={false}>
              {!collapsed && (
                <motion.span key="qa" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .12 }}
                  style={{ whiteSpace: 'nowrap' }}>
                  New Prescription
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      )}
    </nav>

    {/* Profile + Logout */}
    <div className="shrink-0 border-t p-3 space-y-1" style={{ borderColor: 'var(--border-sidebar)' }}>
      {!collapsed ? (
        <div className="flex items-center gap-3 rounded-xl px-3 py-2 mb-1" style={{ background: 'rgba(255,255,255,.04)' }}>
          <div className="avatar avatar-sm shrink-0">{ini}</div>
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold text-white truncate">{displayName}</p>
            <p className="text-[11px] truncate capitalize" style={{ color: 'var(--text-sidebar)' }}>{spec}</p>
          </div>
        </div>
      ) : (
        <div className="flex justify-center mb-1 py-1">
          <div className="avatar avatar-sm">{ini}</div>
        </div>
      )}
      <button
        onClick={onLogout}
        className="nav-item w-full"
        style={{ color: '#F87171', justifyContent: collapsed ? 'center' : 'flex-start' }}
        title={collapsed ? 'Sign Out' : undefined}
      >
        <span style={{ flexShrink: 0 }}>{Ic.logout}</span>
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.span key="logout" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .12 }}
              style={{ whiteSpace: 'nowrap' }}>
              Sign Out
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    </div>
  </>
);

/* ─── Layout ──────────────────────────────────────────────────────────────── */
const Layout = () => {
  const { user, doctorProfile, logout } = useAuthStore();
  const navigate  = useNavigate();
  const location  = useLocation();

  const [collapsed,   setCollapsed]   = useState(false);
  const [mobileOpen,  setMobileOpen]  = useState(false);
  const [scrolled,    setScrolled]    = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);

  const navItems    = user?.role === 'ADMIN' ? ADMIN_NAV : DOCTOR_NAV;
  const displayName = doctorProfile?.user?.username || user?.username || user?.email || 'Doctor';
  const ini         = getInitials(displayName);
  const spec        = doctorProfile?.specialization
    ? `Dr · ${doctorProfile.specialization}`
    : (user?.role?.toLowerCase() ?? 'doctor');
  const sidebarW    = collapsed ? 72 : 280;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  /* ⌘K / Ctrl+K focuses search */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const handleSearch = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      const q = searchQuery.trim();
      setSearchQuery('');
      searchRef.current?.blur();
      /* Route to patients if it looks like a name, else prescriptions */
      navigate(`/patients?search=${encodeURIComponent(q)}`);
    }
    if (e.key === 'Escape') {
      setSearchQuery('');
      searchRef.current?.blur();
    }
  };

  const handleMenuClick = () => {
    /* On desktop: toggle sidebar collapse. On mobile: open drawer. */
    const isDesktop = window.innerWidth >= 1024;
    if (isDesktop) setCollapsed(c => !c);
    else setMobileOpen(o => !o);
  };

  const handleLogout = async () => {
    const refresh = localStorage.getItem('refresh_token');
    try {
      if (refresh) await api.post('/auth/logout/', { refresh });
    } catch {
      /* best-effort: clear local session regardless */
    }
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
      <OfflineBanner />

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: .18 }}
            className="fixed inset-0 z-30 bg-black/50 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`sidebar ${mobileOpen ? 'mobile-open' : ''} ${collapsed ? 'collapsed' : ''}`}
        style={{ width: sidebarW }}
      >
        <Sidebar
          role={user?.role}
          navItems={navItems}
          collapsed={collapsed}
          displayName={displayName}
          spec={spec}
          ini={ini}
          currentPath={location.pathname}
          onNavigate={navigate}
          onLogout={handleLogout}
          onNavClick={() => setMobileOpen(false)}
        />

      </aside>

      {/* Main area */}
      <div
        className="main-area flex-1 flex flex-col min-w-0"
        style={{ marginLeft: sidebarW, transition: 'margin-left .22s cubic-bezier(.4,0,.2,1)' }}
      >
        {/* Topbar */}
        <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
          {/* Hamburger — works on both mobile (opens drawer) and desktop (collapses sidebar) */}
          <button
            className="btn btn-ghost btn-icon mr-1 shrink-0"
            onClick={handleMenuClick}
            aria-label="Toggle menu"
          >
            {Ic.menu}
          </button>

          <div className="search-bar flex-1 max-w-[360px]">
            <span style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>{Ic.search}</span>
            <input
              ref={searchRef}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={handleSearch}
              placeholder="Search patients, prescriptions…"
            />
            {searchQuery ? (
              <button
                onClick={() => { setSearchQuery(''); searchRef.current?.focus(); }}
                style={{ color: 'var(--text-tertiary)', flexShrink: 0 }}
                aria-label="Clear search"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            ) : (
              <kbd
                className="hidden sm:inline-flex items-center text-[11px] px-1.5 py-0.5 rounded border shrink-0"
                style={{ color: 'var(--text-tertiary)', borderColor: 'var(--border)', background: '#F9FAFB', fontFamily: 'inherit' }}
              >
                ⌘K
              </kbd>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <div className="hidden sm:flex items-center gap-2.5 pl-2 ml-1 border-l" style={{ borderColor: 'var(--border)' }}>
              <div className="avatar">{ini}</div>
              <div className="text-left leading-tight">
                <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{displayName}</p>
                <p className="text-[11px] capitalize" style={{ color: 'var(--text-secondary)' }}>{spec}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-7 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
