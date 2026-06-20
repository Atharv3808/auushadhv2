import { useState, useEffect, useRef } from 'react';
import { Outlet, useNavigate, useLocation, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Users, Receipt, Layers, Building2, Settings,
  HelpCircle, LogOut, ChevronLeft, ChevronRight,
  CheckSquare, Pill, FileText, Plus, Search, X, Menu, Moon, Sun,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import api from '../services/api';
import NotificationBell from './NotificationBell';
import OfflineBanner from './OfflineBanner';

/* ─── Nav Config ─────────────────────────────────────────────────────────── */
const DOCTOR_NAV = [
  { path: '/dashboard',      label: 'Dashboard',     icon: LayoutDashboard },
  { path: '/patients',       label: 'Patients',      icon: Users           },
  { path: '/prescriptions',  label: 'Prescriptions', icon: Receipt         },
  { path: '/templates',      label: 'Templates',     icon: Layers          },
  { path: '/clinic-profile', label: 'Clinic',        icon: Building2       },
  { path: '/account',        label: 'Account',       icon: Settings        },
];
const ADMIN_NAV = [
  { path: '/admin/dashboard',  label: 'Dashboard', icon: LayoutDashboard },
  { path: '/admin/approvals',  label: 'Approvals', icon: CheckSquare     },
  { path: '/admin/medicines',  label: 'Medicines', icon: Pill            },
  { path: '/admin/audit-log',  label: 'Audit Log', icon: FileText        },
];

const getInitials = (name: string) =>
  name.split(/[\s._-]+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);

/* ─── NavItem ────────────────────────────────────────────────────────────── */
interface NavItemProps {
  path: string;
  label: string;
  Icon: React.ElementType;
  isActive: boolean;
  collapsed: boolean;
  onClick: () => void;
}

const NavItem = ({ path, label, Icon, isActive, collapsed, onClick }: NavItemProps) => {
  const [hovered, setHovered] = useState(false);
  return (
    <Link
      to={path}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={collapsed ? label : undefined}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: collapsed ? '11px 0' : '10px 14px',
        borderRadius: 9999,
        justifyContent: collapsed ? 'center' : 'flex-start',
        textDecoration: 'none',
        background: isActive
          ? '#3B82F6'
          : hovered
            ? 'rgba(59,130,246,0.1)'
            : 'transparent',
        color: isActive ? '#ffffff' : hovered ? '#3B82F6' : '#374151',
        boxShadow: isActive ? '0 4px 14px rgba(59,130,246,0.35)' : 'none',
        transition: 'background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease',
        fontWeight: isActive ? 600 : 500,
        fontSize: 13.5,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        minWidth: 0,
      }}
    >
      <span style={{ flexShrink: 0, display: 'flex' }}>
        <Icon size={18} />
      </span>
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.span
            key="label"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{ overflow: 'hidden', display: 'block' }}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </Link>
  );
};

/* ─── FooterButton ───────────────────────────────────────────────────────── */
interface FooterBtnProps {
  Icon: React.ElementType;
  label: string;
  collapsed: boolean;
  onClick?: () => void;
  danger?: boolean;
}

const FooterBtn = ({ Icon, label, collapsed, onClick, danger }: FooterBtnProps) => {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      title={collapsed ? label : undefined}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: collapsed ? '10px 0' : '9px 14px',
        borderRadius: 9999,
        justifyContent: collapsed ? 'center' : 'flex-start',
        background: danger
          ? hovered ? 'rgba(239,68,68,0.09)' : 'transparent'
          : hovered ? 'rgba(59,130,246,0.1)' : 'transparent',
        color: danger
          ? hovered ? '#EF4444' : '#9CA3AF'
          : hovered ? '#3B82F6' : '#9CA3AF',
        border: 'none',
        cursor: 'pointer',
        fontWeight: 500,
        fontSize: 13.5,
        width: '100%',
        transition: 'background 0.2s ease, color 0.2s ease',
        whiteSpace: 'nowrap',
        fontFamily: 'inherit',
      }}
    >
      <span style={{ flexShrink: 0, display: 'flex' }}>
        <Icon size={17} />
      </span>
      <AnimatePresence initial={false}>
        {!collapsed && (
          <motion.span
            key="label"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            style={{ overflow: 'hidden', display: 'block' }}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
};

/* ─── Sidebar ────────────────────────────────────────────────────────────── */
interface SidebarProps {
  role: string | undefined;
  navItems: typeof DOCTOR_NAV;
  collapsed: boolean;
  onToggleCollapse: () => void;
  displayName: string;
  spec: string;
  ini: string;
  currentPath: string;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  onNavClick: () => void;
  darkMode: boolean;
  onToggleDark: () => void;
}

const Sidebar = ({
  role, navItems, collapsed, onToggleCollapse, displayName, spec, ini,
  currentPath, onNavigate, onLogout, onNavClick, darkMode, onToggleDark,
}: SidebarProps) => {
  const [newRxHovered, setNewRxHovered] = useState(false);
  const [toggleHovered, setToggleHovered] = useState(false);

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#ffffff' }}>

      {/* ── Logo ── */}
      <div style={{
        padding: collapsed ? '22px 0 18px' : '22px 16px 18px',
        position: 'relative',
        borderBottom: '1px solid #F3F4F6',
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 11, justifyContent: collapsed ? 'center' : 'flex-start' }}>
          {/* Logo icon */}
          <div style={{ width: 42, height: 42, borderRadius: '50%', flexShrink: 0, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img src="/brand-icon.png" alt="Auoshadh" style={{ width: 42, height: 42, objectFit: 'contain' }} />
          </div>

          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.div
                key="logo-text"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.22 }}
                style={{ overflow: 'hidden', flex: 1, minWidth: 0 }}
              >
                <p style={{ fontWeight: 700, fontSize: 15, color: '#111827', whiteSpace: 'nowrap', margin: 0, lineHeight: 1.35 }}>
                  Auoshadh
                </p>
                <p style={{ fontSize: 11, color: '#3B82F6', whiteSpace: 'nowrap', margin: 0, fontWeight: 500 }}>
                  Medical Platform
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Collapse chevron — only when expanded */}
        <AnimatePresence>
          {!collapsed && (
            <motion.button
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ duration: 0.2 }}
              onClick={onToggleCollapse}
              style={{
                position: 'absolute', top: '50%', right: 14,
                transform: 'translateY(-50%)',
                width: 26, height: 26, borderRadius: '50%',
                background: '#EFF6FF', border: '1px solid #DBEAFE',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', color: '#3B82F6', padding: 0,
                transition: 'background 0.15s ease',
                flexShrink: 0,
              }}
              onMouseEnter={e => { e.currentTarget.style.background = '#DBEAFE'; }}
              onMouseLeave={e => { e.currentTarget.style.background = '#EFF6FF'; }}
            >
              <ChevronLeft size={13} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* ── Nav ── */}
      <nav style={{ flex: 1, padding: '14px 10px', overflowY: 'auto' }}>
        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.p
              key="section-label"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              style={{
                fontSize: 10, fontWeight: 700, color: '#93C5FD',
                textTransform: 'uppercase', letterSpacing: '0.1em',
                paddingLeft: 14, marginBottom: 8, marginTop: 0,
              }}
            >
              {role === 'ADMIN' ? 'Administration' : 'Workspace'}
            </motion.p>
          )}
        </AnimatePresence>

        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
          {navItems.map(({ path, label, icon: Icon }) => {
            const isActive = currentPath === path ||
              (path !== '/dashboard' && path !== '/admin/dashboard' && currentPath.startsWith(path));
            return (
              <li key={path}>
                <NavItem
                  path={path} label={label} Icon={Icon}
                  isActive={isActive} collapsed={collapsed} onClick={onNavClick}
                />
              </li>
            );
          })}
        </ul>

        {role === 'DOCTOR' && (
          <div style={{ marginTop: 20 }}>
            <AnimatePresence initial={false}>
              {!collapsed && (
                <motion.p
                  key="qa-label"
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  style={{
                    fontSize: 10, fontWeight: 700, color: '#93C5FD',
                    textTransform: 'uppercase', letterSpacing: '0.1em',
                    paddingLeft: 14, marginBottom: 8, marginTop: 0,
                  }}
                >
                  Quick Actions
                </motion.p>
              )}
            </AnimatePresence>
            <button
              onClick={() => { onNavigate('/prescriptions/new'); onNavClick(); }}
              onMouseEnter={() => setNewRxHovered(true)}
              onMouseLeave={() => setNewRxHovered(false)}
              title={collapsed ? 'New Prescription' : undefined}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: collapsed ? '11px 0' : '10px 14px',
                borderRadius: 9999, justifyContent: collapsed ? 'center' : 'flex-start',
                background: newRxHovered ? 'rgba(59,130,246,0.14)' : 'rgba(59,130,246,0.07)',
                color: '#3B82F6',
                border: '1.5px dashed rgba(59,130,246,0.35)',
                cursor: 'pointer', fontWeight: 600, fontSize: 13.5, width: '100%',
                transition: 'all 0.2s ease', whiteSpace: 'nowrap', fontFamily: 'inherit',
              }}
            >
              <span style={{ flexShrink: 0, display: 'flex' }}><Plus size={16} /></span>
              <AnimatePresence initial={false}>
                {!collapsed && (
                  <motion.span key="qa" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
                    New Prescription
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </div>
        )}
      </nav>

      {/* ── Footer ── */}
      <div style={{ padding: '10px 10px 0', borderTop: '1px solid #F3F4F6', flexShrink: 0 }}>
        <FooterBtn Icon={HelpCircle} label="Help & Support" collapsed={collapsed} />
        <FooterBtn Icon={LogOut} label="Sign Out" collapsed={collapsed} onClick={onLogout} danger />

        {/* Bottom row: theme toggle + collapse button */}
        <div style={{
          display: 'flex', alignItems: 'center',
          justifyContent: collapsed ? 'center' : 'space-between',
          padding: '12px 4px 16px',
          gap: 8,
        }}>
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.button
                key="theme-btn"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={onToggleDark}
                style={{
                  width: 34, height: 34, borderRadius: '50%',
                  background: '#EFF6FF', border: '1px solid #DBEAFE',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', color: '#3B82F6', padding: 0,
                  transition: 'background 0.15s ease, transform 0.2s ease',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = '#DBEAFE';
                  e.currentTarget.style.transform = 'scale(1.08)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = '#EFF6FF';
                  e.currentTarget.style.transform = 'scale(1)';
                }}
              >
                {darkMode ? <Sun size={15} /> : <Moon size={15} />}
              </motion.button>
            )}
          </AnimatePresence>

          <button
            onClick={onToggleCollapse}
            onMouseEnter={() => setToggleHovered(true)}
            onMouseLeave={() => setToggleHovered(false)}
            style={{
              width: 36, height: 36, borderRadius: '50%',
              background: toggleHovered
                ? 'linear-gradient(135deg, #2563EB, #3B82F6)'
                : 'linear-gradient(135deg, #3B82F6, #2563EB)',
              color: '#fff', border: 'none', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: toggleHovered
                ? '0 6px 22px rgba(59,130,246,0.6)'
                : '0 4px 16px rgba(59,130,246,0.45)',
              transition: 'background 0.2s ease, box-shadow 0.2s ease, transform 0.2s ease',
              transform: toggleHovered ? 'scale(1.08)' : 'scale(1)',
              padding: 0, flexShrink: 0,
            }}
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─── Layout ─────────────────────────────────────────────────────────────── */
const Layout = () => {
  const { user, doctorProfile, logout } = useAuthStore();
  const navigate  = useNavigate();
  const location  = useLocation();

  const [collapsed,   setCollapsed]   = useState(false);
  const [mobileOpen,  setMobileOpen]  = useState(false);
  const [scrolled,    setScrolled]    = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [darkMode,    setDarkMode]    = useState(() => localStorage.getItem('theme') === 'dark');
  const searchRef = useRef<HTMLInputElement>(null);

  const navItems    = user?.role === 'ADMIN' ? ADMIN_NAV : DOCTOR_NAV;
  const displayName = doctorProfile?.user?.username || user?.username || user?.email || 'Doctor';
  const ini         = getInitials(displayName);
  const spec        = doctorProfile?.specialization
    ? `Dr · ${doctorProfile.specialization}`
    : (user?.role?.toLowerCase() ?? 'doctor');
  const sidebarW    = collapsed ? 70 : 240;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
      navigate(`/patients?search=${encodeURIComponent(q)}`);
    }
    if (e.key === 'Escape') {
      setSearchQuery('');
      searchRef.current?.blur();
    }
  };

  const handleMenuClick = () => {
    const isDesktop = window.innerWidth >= 1024;
    if (isDesktop) setCollapsed(c => !c);
    else setMobileOpen(o => !o);
  };

  const handleLogout = async () => {
    const refresh = localStorage.getItem('refresh_token');
    try {
      if (refresh) await api.post('/auth/logout/', { refresh });
    } catch {
      /* best-effort */
    }
    logout();
    navigate('/login');
  };

  const handleToggleDark = () => {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
  };

  return (
    <div className="flex min-h-screen" style={{ background: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 18%, #faf7ff 55%, #f3f0ff 100%)', position: 'relative' }}>
      {/* Background blobs */}
      <div style={{
        position: 'fixed', top: -100, left: 180, width: 520, height: 520,
        background: 'radial-gradient(circle, rgba(59,130,246,0.13) 0%, transparent 70%)',
        borderRadius: '50%', filter: 'blur(70px)', pointerEvents: 'none', zIndex: 0,
      }} />
      <div style={{
        position: 'fixed', bottom: -120, right: 80, width: 440, height: 440,
        background: 'radial-gradient(circle, rgba(167,139,250,0.1) 0%, transparent 70%)',
        borderRadius: '50%', filter: 'blur(70px)', pointerEvents: 'none', zIndex: 0,
      }} />
      <div style={{
        position: 'fixed', top: '40%', right: '20%', width: 300, height: 300,
        background: 'radial-gradient(circle, rgba(196,181,253,0.08) 0%, transparent 70%)',
        borderRadius: '50%', filter: 'blur(50px)', pointerEvents: 'none', zIndex: 0,
      }} />

      <OfflineBanner />

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-30 bg-black/40 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        animate={{ width: sidebarW }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}
        style={{
          background: '#ffffff',
          borderRight: '1px solid rgba(59,130,246,0.1)',
          boxShadow: '4px 0 32px rgba(59,130,246,0.08), 2px 0 8px rgba(0,0,0,0.04)',
          borderRadius: '0 28px 28px 0',
          zIndex: 40,
        }}
      >
        <Sidebar
          role={user?.role}
          navItems={navItems}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed(c => !c)}
          displayName={displayName}
          spec={spec}
          ini={ini}
          currentPath={location.pathname}
          onNavigate={navigate}
          onLogout={handleLogout}
          onNavClick={() => setMobileOpen(false)}
          darkMode={darkMode}
          onToggleDark={handleToggleDark}
        />
      </motion.aside>

      {/* Main area */}
      <motion.div
        animate={{ marginLeft: sidebarW }}
        transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
        className="main-area flex-1 flex flex-col min-w-0"
        style={{ position: 'relative', zIndex: 1 }}
      >
        {/* Topbar */}
        <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
          <button
            className="btn btn-ghost btn-icon mr-1 shrink-0 lg:hidden"
            onClick={handleMenuClick}
            aria-label="Toggle menu"
          >
            <Menu size={20} />
          </button>

          <div className="search-bar flex-1 max-w-90">
            <span style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>
              <Search size={17} />
            </span>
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
                <X size={13} />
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
      </motion.div>
    </div>
  );
};

export default Layout;
