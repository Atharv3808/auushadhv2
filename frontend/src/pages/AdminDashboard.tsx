import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement,
  LineElement, PointElement, Title, Tooltip, Filler,
} from 'chart.js';
import { motion } from 'framer-motion';
import api from '../services/api';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Title, Tooltip, Filler);

/* ─── Types ───────────────────────────────────────────────────────────────── */
interface Stats {
  total_doctors: number;
  pending_approvals: number;
  total_patients: number;
  total_prescriptions: number;
}
interface Analytics {
  growth: { date: string; count: number }[];
  medicine_trends: { name: string; count: number }[];
  doctor_activity: { doctor: string; count: number }[];
}

/* ─── Animations ──────────────────────────────────────────────────────────── */
const card = {
  hidden:  { opacity: 0, y: 14 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.06, duration: 0.32, ease: 'easeOut' as const },
  }),
};

/* ─── KPI Card ────────────────────────────────────────────────────────────── */
const KPICard = ({
  label, value, sub, accent, icon, i, alert,
}: {
  label: string; value: number; sub?: string;
  accent: string; icon: React.ReactNode; i: number; alert?: boolean;
}) => (
  <motion.div
    custom={i} initial="hidden" animate="visible" variants={card}
    className="card"
    style={{ padding: '20px 22px', position: 'relative', overflow: 'hidden' }}
  >
    <div style={{
      position: 'absolute', left: 0, top: 0, bottom: 0,
      width: 3, background: accent, borderRadius: '14px 0 0 14px',
    }} />
    {alert && value > 0 && (
      <span
        className="absolute top-3 right-3 flex h-2 w-2"
      >
        <span
          className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
          style={{ background: accent }}
        />
        <span className="relative inline-flex rounded-full h-2 w-2" style={{ background: accent }} />
      </span>
    )}
    <div className="flex items-start justify-between mb-3">
      <div style={{
        width: 38, height: 38, borderRadius: 10,
        background: `${accent}14`, color: accent,
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        {icon}
      </div>
    </div>
    <p style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1 }}>{value}</p>
    <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 3 }}>{label}</p>
    {sub && <p style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2 }}>{sub}</p>}
  </motion.div>
);

/* ─── Empty Chart ─────────────────────────────────────────────────────────── */
const EmptyChart = ({ message }: { message: string }) => (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    <div style={{ color: 'var(--text-tertiary)', opacity: 0.4, marginBottom: 10 }}>
      <svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.2">
        <rect x="2" y="3" width="20" height="14" rx="2"/>
        <line x1="8" y1="21" x2="16" y2="21"/>
        <line x1="12" y1="17" x2="12" y2="21"/>
        <path d="M7 11l3-4 3 4 3-6"/>
      </svg>
    </div>
    <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>{message}</p>
  </div>
);

/* ─── Skeleton ────────────────────────────────────────────────────────────── */
const Skeleton = () => (
  <div className="space-y-5 animate-fadeIn">
    <div className="skeleton h-8 w-60 rounded-xl" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}
    </div>
    <div className="skeleton h-64 rounded-2xl" />
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="skeleton h-56 rounded-2xl" />
      <div className="skeleton h-56 rounded-2xl" />
    </div>
  </div>
);

/* ─── Shared chart options ────────────────────────────────────────────────── */
const baseScales = {
  x: {
    grid: { display: false },
    ticks: { font: { size: 11, family: 'Inter' }, color: '#9CA3AF' },
    border: { display: false },
  },
  y: {
    grid: { color: '#F3F4F6' },
    ticks: { font: { size: 11, family: 'Inter' }, color: '#9CA3AF', stepSize: 1 },
    border: { display: false },
  },
} as const;

const baseTooltip = {
  backgroundColor: '#111827',
  padding: 10,
  cornerRadius: 8,
  titleFont: { size: 12, family: 'Inter' },
  bodyFont: { size: 12, family: 'Inter' },
} as const;

/* ─── Page ────────────────────────────────────────────────────────────────── */
const AdminDashboard = () => {
  const [stats, setStats]       = useState<Stats | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [loading, setLoading]   = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([
      api.get('/auth/admin/stats/'),
      api.get('/auth/admin/analytics/'),
    ]).then(([s, a]) => {
      setStats(s.data);
      setAnalytics(a.data);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton />;

  /* Chart data */
  const growthData = {
    labels: analytics?.growth.map(g =>
      new Date(g.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
    ) ?? [],
    datasets: [{
      data: analytics?.growth.map(g => g.count) ?? [],
      borderColor: '#2563EB',
      backgroundColor: 'rgba(37,99,235,.07)',
      borderWidth: 2,
      pointRadius: 3,
      pointBackgroundColor: '#2563EB',
      tension: 0.4,
      fill: true,
    }],
  };

  const medData = {
    labels: analytics?.medicine_trends.map(m =>
      m.name.length > 14 ? m.name.slice(0, 14) + '…' : m.name
    ) ?? [],
    datasets: [{
      data: analytics?.medicine_trends.map(m => m.count) ?? [],
      backgroundColor: '#10B981',
      hoverBackgroundColor: '#059669',
      borderRadius: 5,
      borderSkipped: false,
    }],
  };

  const docData = {
    labels: analytics?.doctor_activity.map(d =>
      d.doctor.length > 12 ? d.doctor.slice(0, 12) + '…' : d.doctor
    ) ?? [],
    datasets: [{
      data: analytics?.doctor_activity.map(d => d.count) ?? [],
      backgroundColor: '#F59E0B',
      hoverBackgroundColor: '#D97706',
      borderRadius: 5,
      borderSkipped: false,
    }],
  };

  const chartBase = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: baseTooltip,
    },
    scales: baseScales,
  } as const;

  return (
    <div className="space-y-5 animate-fadeIn">

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .3 }}
        className="flex items-center justify-between flex-wrap gap-4"
      >
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Platform Overview
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <button onClick={() => navigate('/admin/approvals')} className="btn btn-primary">
          <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
            <polyline points="22 4 12 14.01 9 11.01"/>
          </svg>
          Review Approvals
          {(stats?.pending_approvals ?? 0) > 0 && (
            <span
              className="inline-flex items-center justify-center text-[11px] font-bold rounded-full"
              style={{ background: 'rgba(255,255,255,.28)', minWidth: 20, height: 20, padding: '0 6px' }}
            >
              {stats!.pending_approvals}
            </span>
          )}
        </button>
      </motion.div>

      {/* ── Pending alert banner ───────────────────────────────────────────── */}
      {(stats?.pending_approvals ?? 0) > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .28 }}
          className="flex items-center gap-3"
          style={{
            padding: '12px 16px', borderRadius: 12,
            background: 'rgba(245,158,11,.07)',
            border: '1.5px solid rgba(245,158,11,.3)',
          }}
        >
          <div style={{
            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(245,158,11,.12)', color: '#D97706',
          }}>
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </div>
          <div className="flex-1 min-w-0">
            <p style={{ fontSize: 13.5, fontWeight: 600, color: '#92400E' }}>
              {stats!.pending_approvals} doctor{stats!.pending_approvals !== 1 ? 's' : ''} awaiting approval
            </p>
            <p style={{ fontSize: 12, color: '#B45309', marginTop: 1 }}>
              Review and approve or reject their registration requests.
            </p>
          </div>
          <button
            onClick={() => navigate('/admin/approvals')}
            className="btn btn-sm shrink-0"
            style={{ background: '#F59E0B', color: '#fff', boxShadow: 'none' }}
          >
            Review now
          </button>
        </motion.div>
      )}

      {/* ── KPI Row ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard i={0} label="Registered Doctors" value={stats?.total_doctors ?? 0}
          sub="All approved" accent="#2563EB"
          icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>}
        />
        <KPICard i={1} label="Pending Approvals" value={stats?.pending_approvals ?? 0}
          sub="Awaiting review" accent="#F59E0B" alert
          icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>}
        />
        <KPICard i={2} label="Total Patients" value={stats?.total_patients ?? 0}
          sub="Platform-wide" accent="#10B981"
          icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>}
        />
        <KPICard i={3} label="Total Prescriptions" value={stats?.total_prescriptions ?? 0}
          sub="All time" accent="#7C3AED"
          icon={<svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>}
        />
      </div>

      {/* ── Growth Chart ──────────────────────────────────────────────────── */}
      <motion.div
        custom={4} initial="hidden" animate="visible" variants={card}
        className="card"
        style={{ padding: '20px 24px' }}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>Platform Growth</h2>
            <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>Prescriptions written per day — last 30 days</p>
          </div>
          {analytics && analytics.growth.length > 0 && (
            <span className="badge badge-info" style={{ fontSize: 11 }}>
              {analytics.growth.reduce((s, g) => s + g.count, 0)} total
            </span>
          )}
        </div>
        {analytics && analytics.growth.length > 0 ? (
          <div style={{ height: 200 }}>
            <Line data={growthData} options={chartBase} />
          </div>
        ) : (
          <EmptyChart message="No prescription activity in the last 30 days." />
        )}
      </motion.div>

      {/* ── Bottom charts ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        <motion.div
          custom={5} initial="hidden" animate="visible" variants={card}
          className="card"
          style={{ padding: '20px 24px' }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>Top Medicines</h2>
              <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>Most prescribed across all doctors</p>
            </div>
            <div style={{ width: 10, height: 10, borderRadius: 3, background: '#10B981', flexShrink: 0 }} />
          </div>
          {analytics && analytics.medicine_trends.length > 0 ? (
            <div style={{ height: 200 }}>
              <Bar data={medData} options={chartBase} />
            </div>
          ) : (
            <EmptyChart message="No medicine data yet." />
          )}
        </motion.div>

        <motion.div
          custom={6} initial="hidden" animate="visible" variants={card}
          className="card"
          style={{ padding: '20px 24px' }}
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>Doctor Activity</h2>
              <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 2 }}>Prescriptions by doctor</p>
            </div>
            <div style={{ width: 10, height: 10, borderRadius: 3, background: '#F59E0B', flexShrink: 0 }} />
          </div>
          {analytics && analytics.doctor_activity.length > 0 ? (
            <div style={{ height: 200 }}>
              <Bar data={docData} options={chartBase} />
            </div>
          ) : (
            <EmptyChart message="No doctor activity yet." />
          )}
        </motion.div>
      </div>

      {/* ── Quick links ────────────────────────────────────────────────────── */}
      <motion.div
        custom={7} initial="hidden" animate="visible" variants={card}
        className="card"
        style={{ padding: '18px 22px' }}
      >
        <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>Admin Tools</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              path: '/admin/approvals', label: 'Doctor Approvals', sub: 'Review registrations',
              accent: '#F59E0B', bg: '#FFFBEB',
              icon: <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>,
            },
            {
              path: '/admin/medicines', label: 'Medicine Database', sub: 'Import / export CSV',
              accent: '#10B981', bg: '#ECFDF5',
              icon: <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="M8.5 8.5 16 16"/></svg>,
            },
            {
              path: '/dashboard', label: 'Doctor View', sub: 'Preview doctor portal',
              accent: '#2563EB', bg: '#EFF6FF',
              icon: <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
            },
          ].map(a => (
            <button
              key={a.path}
              onClick={() => navigate(a.path)}
              className="flex items-center gap-3 text-left"
              style={{
                padding: '12px 14px', borderRadius: 11, cursor: 'pointer',
                border: '1.5px solid var(--border)', background: '#fff',
                transition: 'border-color .15s, box-shadow .15s, transform .15s',
              }}
              onMouseEnter={e => {
                const el = e.currentTarget as HTMLElement;
                el.style.borderColor = a.accent;
                el.style.boxShadow = `0 4px 12px ${a.accent}18`;
                el.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLElement;
                el.style.borderColor = 'var(--border)';
                el.style.boxShadow = 'none';
                el.style.transform = 'none';
              }}
            >
              <div style={{
                width: 36, height: 36, borderRadius: 9, flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: a.bg, color: a.accent,
              }}>
                {a.icon}
              </div>
              <div className="min-w-0">
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.2 }}>{a.label}</p>
                <p style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2 }}>{a.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default AdminDashboard;
