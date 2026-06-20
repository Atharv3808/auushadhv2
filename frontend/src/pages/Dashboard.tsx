import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement,
  Title, Tooltip, Legend, ArcElement,
} from 'chart.js';
import { motion } from 'framer-motion';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import type { Patient, Prescription } from '../types';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ArcElement);

/* ─── Types ───────────────────────────────────────────────────────────────── */
interface DoctorAnalytics {
  today_count: number;
  week_count: number;
  month_count: number;
  top_medicines: { name: string; count: number }[];
  return_patient_rate: number;
}

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
const initials = (name: string) =>
  name.split(/[\s._-]+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const cardVariants = {
  hidden:  { opacity: 0, y: 14 },
  visible: (i: number) => ({
    opacity: 1, y: 0,
    transition: { delay: i * 0.055, duration: 0.32, ease: 'easeOut' as const },
  }),
};

/* ─── SVG Icon set ────────────────────────────────────────────────────────── */
const Ic = {
  users: (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  ),
  file: (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  ),
  calendar: (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
      <line x1="16" y1="2" x2="16" y2="6"/>
      <line x1="8" y1="2" x2="8" y2="6"/>
      <line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  ),
  activity: (
    <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
    </svg>
  ),
  plus: (
    <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
      <line x1="12" y1="5" x2="12" y2="19"/>
      <line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  ),
  arrowRight: (
    <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <line x1="5" y1="12" x2="19" y2="12"/>
      <polyline points="12 5 19 12 12 19"/>
    </svg>
  ),
  trendUp: (
    <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
      <polyline points="18 15 12 9 6 15"/>
    </svg>
  ),
  trendDown: (
    <svg width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
      <polyline points="6 9 12 15 18 9"/>
    </svg>
  ),
  newRx: (
    <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="12" y1="13" x2="12" y2="17"/>
      <line x1="10" y1="15" x2="14" y2="15"/>
    </svg>
  ),
  addPatient: (
    <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <line x1="19" y1="8" x2="19" y2="14"/>
      <line x1="22" y1="11" x2="16" y2="11"/>
    </svg>
  ),
  listRx: (
    <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75">
      <line x1="8" y1="6" x2="21" y2="6"/>
      <line x1="8" y1="12" x2="21" y2="12"/>
      <line x1="8" y1="18" x2="21" y2="18"/>
      <line x1="3" y1="6" x2="3.01" y2="6"/>
      <line x1="3" y1="12" x2="3.01" y2="12"/>
      <line x1="3" y1="18" x2="3.01" y2="18"/>
    </svg>
  ),
  clinic: (
    <svg width="17" height="17" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.75">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  ),
  emptyChart: (
    <svg width="44" height="44" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <rect x="2" y="3" width="20" height="14" rx="2"/>
      <line x1="8" y1="21" x2="16" y2="21"/>
      <line x1="12" y1="17" x2="12" y2="21"/>
      <path d="M7 11l3-4 3 4 3-6"/>
    </svg>
  ),
  emptyDoc: (
    <svg width="44" height="44" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
      <line x1="10" y1="9" x2="8" y2="9"/>
    </svg>
  ),
};

/* ─── KPI Card ────────────────────────────────────────────────────────────── */
interface KPIProps {
  label: string;
  value: string | number;
  sub?: string;
  trend?: string;
  trendUp?: boolean;
  accent: string;
  icon: React.ReactNode;
  i: number;
}

const KPICard = ({ label, value, sub, trend, trendUp = true, accent, icon, i }: KPIProps) => (
  <motion.div
    custom={i}
    initial="hidden"
    animate="visible"
    variants={cardVariants}
    className="card"
    style={{ padding: '20px 22px', position: 'relative', overflow: 'hidden' }}
  >
    {/* Left accent bar */}
    <div
      style={{
        position: 'absolute', left: 0, top: 0, bottom: 0,
        width: 3, background: accent, borderRadius: '14px 0 0 14px',
      }}
    />
    <div className="flex items-start justify-between mb-3">
      <div
        style={{
          width: 38, height: 38, borderRadius: 10,
          background: `${accent}14`,
          color: accent,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      {trend && (
        <div
          className="flex items-center gap-1"
          style={{
            fontSize: 11, fontWeight: 600,
            padding: '3px 8px', borderRadius: 6,
            background: trendUp ? '#D1FAE5' : '#FEE2E2',
            color: trendUp ? '#065F46' : '#991B1B',
          }}
        >
          {trendUp ? Ic.trendUp : Ic.trendDown}
          {trend}
        </div>
      )}
    </div>
    <p style={{ fontSize: 26, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.1 }}>{value}</p>
    <p style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-secondary)', marginTop: 3 }}>{label}</p>
    {sub && <p style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2 }}>{sub}</p>}
  </motion.div>
);

/* ─── Section Header ──────────────────────────────────────────────────────── */
const SectionHeader = ({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) => (
  <div className="flex items-center justify-between mb-4">
    <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>{title}</h2>
    {action && (
      <button
        onClick={onAction}
        className="flex items-center gap-1.5"
        style={{ fontSize: 12.5, fontWeight: 500, color: 'var(--primary)' }}
      >
        {action}
        {Ic.arrowRight}
      </button>
    )}
  </div>
);

/* ─── Empty State ─────────────────────────────────────────────────────────── */
const EmptyChart = ({ message, sub, cta, onCta }: { message: string; sub?: string; cta?: string; onCta?: () => void }) => (
  <div className="flex flex-col items-center justify-center py-10 text-center">
    <div style={{ color: 'var(--text-tertiary)', marginBottom: 12, opacity: 0.5 }}>{Ic.emptyChart}</div>
    <p style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-secondary)' }}>{message}</p>
    {sub && <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', marginTop: 3 }}>{sub}</p>}
    {cta && onCta && (
      <button onClick={onCta} className="btn btn-primary btn-sm" style={{ marginTop: 14 }}>
        {Ic.plus}
        {cta}
      </button>
    )}
  </div>
);

/* ─── Skeleton ────────────────────────────────────────────────────────────── */
const DashboardSkeleton = () => (
  <div className="space-y-6 animate-fadeIn">
    <div className="skeleton h-8 w-72 rounded-lg" />
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {[...Array(4)].map((_, i) => <div key={i} className="skeleton h-32 rounded-2xl" />)}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <div className="skeleton h-64 rounded-2xl lg:col-span-2" />
      <div className="skeleton h-64 rounded-2xl" />
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="skeleton h-64 rounded-2xl" />
      <div className="skeleton h-64 rounded-2xl" />
    </div>
  </div>
);

/* ─── Page ────────────────────────────────────────────────────────────────── */
const Dashboard = () => {
  const [patients, setPatients]           = useState<Patient[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [analytics, setAnalytics]         = useState<DoctorAnalytics | null>(null);
  const [loading, setLoading]             = useState(true);
  const { setUser, doctorProfile, setDoctorProfile } = useAuthStore();
  const navigate = useNavigate();

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    (async () => {
      try {
        const [pRes, rxRes, profRes, aRes] = await Promise.all([
          api.get('/patients/', { signal }),
          api.get('/prescriptions/', { signal }),
          api.get('/auth/profile/', { signal }),
          api.get('/prescriptions/analytics/', { signal }),
        ]);
        setPatients(pRes.data.results ?? pRes.data);
        setPrescriptions(rxRes.data.results ?? rxRes.data);
        setDoctorProfile(profRes.data);
        setUser(profRes.data.user);
        setAnalytics(aRes.data);
      } catch (err: any) {
        if (err?.code !== 'ERR_CANCELED') console.error('Dashboard fetch failed:', err);
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [setUser, setDoctorProfile]);

  if (loading) return <DashboardSkeleton />;

  const totalRx         = prescriptions.length;
  const draftCount      = prescriptions.filter(p => p.is_draft).length;
  const finalizedCount  = totalRx - draftCount;
  const displayName     = doctorProfile?.user?.username || 'Doctor';
  const hour            = new Date().getHours();
  const greeting        = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  /* Chart data */
  const barData = {
    labels: analytics?.top_medicines.map(m =>
      m.name.length > 14 ? m.name.slice(0, 14) + '…' : m.name
    ) ?? [],
    datasets: [{
      data: analytics?.top_medicines.map(m => m.count) ?? [],
      backgroundColor: '#2563EB',
      hoverBackgroundColor: '#1D4ED8',
      borderRadius: 5,
      borderSkipped: false,
    }],
  };

  const donutData = {
    labels: ['Finalized', 'Drafts'],
    datasets: [{
      data: [finalizedCount, draftCount],
      backgroundColor: ['#10B981', '#E5E7EB'],
      borderWidth: 0,
      hoverOffset: 3,
    }],
  };

  const barOptions = {
    responsive: true,
    maintainAspectRatio: true,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#111827',
        padding: 10,
        cornerRadius: 8,
        titleFont: { size: 12, family: 'Inter' },
        bodyFont: { size: 12, family: 'Inter' },
        callbacks: {
          label: (ctx: { raw: unknown }) => `  ${ctx.raw} prescriptions`,
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        ticks: { font: { size: 11, family: 'Inter' }, color: '#9CA3AF' },
        border: { display: false },
      },
      y: {
        grid: { color: '#F3F4F6', drawBorder: false },
        ticks: { font: { size: 11, family: 'Inter' }, color: '#9CA3AF', stepSize: 1 },
        border: { display: false },
      },
    },
  } as const;

  const donutOptions = {
    responsive: true,
    cutout: '76%',
    plugins: { legend: { display: false }, tooltip: { enabled: true } },
  } as const;

  const quickActions = [
    { label: 'New Prescription', sub: 'Write a new Rx',  path: '/prescriptions/new', icon: Ic.newRx,     accent: '#2563EB', bg: '#EFF6FF' },
    { label: 'Add Patient',      sub: 'Register patient', path: '/patients',          icon: Ic.addPatient, accent: '#10B981', bg: '#ECFDF5' },
    { label: 'Prescriptions',    sub: 'View all Rx',      path: '/prescriptions',     icon: Ic.listRx,     accent: '#F59E0B', bg: '#FFFBEB' },
    { label: 'Clinic Profile',   sub: 'Manage settings',  path: '/clinic-profile',    icon: Ic.clinic,     accent: '#7C3AED', bg: '#F5F3FF' },
  ];

  return (
    <div className="space-y-5 animate-fadeIn">

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: .3 }}
        className="flex items-center justify-between flex-wrap gap-4"
      >
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            {greeting}, Dr. {displayName}
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            {doctorProfile?.clinic?.name && (
              <span style={{ color: 'var(--text-tertiary)' }}> &middot; {doctorProfile.clinic.name}</span>
            )}
          </p>
        </div>
        <button onClick={() => navigate('/prescriptions/new')} className="btn btn-primary">
          {Ic.plus}
          New Prescription
        </button>
      </motion.div>

      {/* ── KPI Row ───────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard i={0}
          label="Total Patients" value={patients.length}
          sub="Registered in system"
          accent="#2563EB" icon={Ic.users}
        />
        <KPICard i={1}
          label="Today's Prescriptions" value={analytics?.today_count ?? 0}
          sub="Written today"
          accent="#10B981" icon={Ic.newRx}
        />
        <KPICard i={2}
          label="This Month" value={analytics?.month_count ?? 0}
          sub={`${analytics?.week_count ?? 0} this week`}
          accent="#F59E0B" icon={Ic.calendar}
        />
        <KPICard i={3}
          label="Return Rate" value={`${analytics?.return_patient_rate ?? 0}%`}
          sub="90-day cohort"
          accent="#7C3AED" icon={Ic.activity}
        />
      </div>

      {/* ── Charts Row ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Bar chart */}
        <motion.div
          custom={4} initial="hidden" animate="visible" variants={cardVariants}
          className="card lg:col-span-2"
          style={{ padding: '20px 24px' }}
        >
          <SectionHeader title="Top Prescribed Medicines" />
          {analytics && analytics.top_medicines.length > 0 ? (
            <div style={{ height: 200 }}>
              <Bar data={barData} options={{ ...barOptions, maintainAspectRatio: false }} />
            </div>
          ) : (
            <EmptyChart
              message="No prescription data yet"
              sub="Start writing prescriptions to see analytics here"
              cta="Write Prescription"
              onCta={() => navigate('/prescriptions/new')}
            />
          )}
        </motion.div>

        {/* Donut */}
        <motion.div
          custom={5} initial="hidden" animate="visible" variants={cardVariants}
          className="card"
          style={{ padding: '20px 24px' }}
        >
          <SectionHeader title="Prescription Status" />
          {totalRx > 0 ? (
            <div>
              <div style={{ position: 'relative', width: 140, margin: '0 auto 16px' }}>
                <Doughnut data={donutData} options={donutOptions} />
                <div
                  style={{
                    position: 'absolute', inset: 0,
                    display: 'flex', flexDirection: 'column',
                    alignItems: 'center', justifyContent: 'center',
                    pointerEvents: 'none',
                  }}
                >
                  <p style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1 }}>{totalRx}</p>
                  <p style={{ fontSize: 10.5, color: 'var(--text-tertiary)', marginTop: 2 }}>Total</p>
                </div>
              </div>
              <div className="space-y-2">
                {[
                  { label: 'Finalized', value: finalizedCount, color: '#10B981', bg: '#ECFDF5' },
                  { label: 'Drafts',    value: draftCount,     color: '#D1D5DB', bg: '#F9FAFB' },
                ].map(item => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between"
                    style={{ padding: '9px 12px', borderRadius: 9, background: item.bg }}
                  >
                    <div className="flex items-center gap-2">
                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: item.color, flexShrink: 0 }} />
                      <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{item.label}</span>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyChart message="No data yet" sub="Prescriptions will appear here" />
          )}
        </motion.div>
      </div>

      {/* ── Activity Row ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Recent Patients */}
        <motion.div
          custom={6} initial="hidden" animate="visible" variants={cardVariants}
          className="card"
          style={{ overflow: 'hidden' }}
        >
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
            <SectionHeader title="Recent Patients" action="View all" onAction={() => navigate('/patients')} />
          </div>
          {patients.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center' }}>
              <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>No patients registered yet.</p>
              <button onClick={() => navigate('/patients')} className="btn btn-secondary btn-sm" style={{ marginTop: 12 }}>
                Add First Patient
              </button>
            </div>
          ) : (
            <div>
              {patients.slice(-6).reverse().map((p, idx) => (
                <button
                  key={p.id}
                  onClick={() => navigate('/patients')}
                  className="w-full flex items-center gap-3 text-left"
                  style={{
                    padding: '11px 20px',
                    borderBottom: idx < Math.min(patients.length, 6) - 1 ? '1px solid #F3F4F6' : 'none',
                    transition: 'background .12s',
                    background: 'transparent',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={e => { (e.currentTarget as HTMLElement).style.background = '#F8FAFC'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                >
                  <div className="avatar avatar-sm">{initials(p.name)}</div>
                  <div className="flex-1 min-w-0">
                    <p style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--text-primary)' }} className="truncate">{p.name}</p>
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                      {p.age} yrs
                      {' · '}
                      {p.gender === 'M' ? 'Male' : p.gender === 'F' ? 'Female' : 'Other'}
                      {p.blood_group ? ` · ${p.blood_group}` : ''}
                    </p>
                  </div>
                  {p.chronic_conditions?.length > 0 && (
                    <span className="badge badge-warning hidden sm:inline-flex" style={{ fontSize: 11 }}>
                      {p.chronic_conditions[0]}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </motion.div>

        {/* Recent Prescriptions */}
        <motion.div
          custom={7} initial="hidden" animate="visible" variants={cardVariants}
          className="card"
          style={{ overflow: 'hidden' }}
        >
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
            <SectionHeader title="Recent Prescriptions" action="View all" onAction={() => navigate('/prescriptions')} />
          </div>
          {prescriptions.length === 0 ? (
            <div style={{ padding: '32px 20px', textAlign: 'center' }}>
              <p style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>No prescriptions yet.</p>
              <button onClick={() => navigate('/prescriptions/new')} className="btn btn-primary btn-sm" style={{ marginTop: 12 }}>
                Write Prescription
              </button>
            </div>
          ) : (
            <div>
              {prescriptions.slice(-6).reverse().map((rx, idx) => (
                <button
                  key={rx.id}
                  onClick={() => rx.is_draft ? navigate(`/prescriptions/${rx.id}`) : undefined}
                  className="w-full flex items-center gap-3 text-left"
                  style={{
                    padding: '11px 20px',
                    borderBottom: idx < Math.min(prescriptions.length, 6) - 1 ? '1px solid #F3F4F6' : 'none',
                    transition: 'background .12s',
                    background: 'transparent',
                    cursor: rx.is_draft ? 'pointer' : 'default',
                  }}
                  onMouseEnter={e => { if (rx.is_draft) (e.currentTarget as HTMLElement).style.background = '#F8FAFC'; }}
                  onMouseLeave={e => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                >
                  <div
                    style={{
                      width: 34, height: 34, borderRadius: 9, flexShrink: 0,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      background: rx.is_draft ? '#FFFBEB' : '#ECFDF5',
                      color: rx.is_draft ? '#B45309' : '#065F46',
                    }}
                  >
                    {Ic.file}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--text-primary)' }} className="truncate">
                      {rx.prescription_number ?? 'Draft'}
                    </p>
                    <p style={{ fontSize: 12, color: 'var(--text-secondary)' }} className="truncate">
                      {rx.patient?.name}
                    </p>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <span className={`badge ${rx.is_draft ? 'badge-warning' : 'badge-success'}`} style={{ fontSize: 11 }}>
                      {rx.is_draft ? 'Draft' : 'Final'}
                    </span>
                    <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 3 }}>
                      {formatDate(rx.created_at)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </motion.div>
      </div>

      {/* ── Quick Actions ──────────────────────────────────────────────────── */}
      <motion.div
        custom={8} initial="hidden" animate="visible" variants={cardVariants}
        className="card"
        style={{ padding: '20px 22px' }}
      >
        <h2 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 14 }}>Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {quickActions.map(action => (
            <button
              key={action.path}
              onClick={() => navigate(action.path)}
              className="flex items-center gap-3 text-left"
              style={{
                padding: '12px 14px',
                borderRadius: 11,
                border: '1.5px solid var(--border)',
                background: '#fff',
                cursor: 'pointer',
                transition: 'border-color .15s, box-shadow .15s, transform .15s',
              }}
              onMouseEnter={e => {
                const el = e.currentTarget as HTMLElement;
                el.style.borderColor = action.accent;
                el.style.boxShadow = `0 4px 12px ${action.accent}18`;
                el.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={e => {
                const el = e.currentTarget as HTMLElement;
                el.style.borderColor = 'var(--border)';
                el.style.boxShadow = 'none';
                el.style.transform = 'none';
              }}
            >
              <div
                style={{
                  width: 36, height: 36, borderRadius: 9, flexShrink: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: action.bg, color: action.accent,
                }}
              >
                {action.icon}
              </div>
              <div className="min-w-0">
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', lineHeight: 1.2 }}>
                  {action.label}
                </p>
                <p style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2 }}>{action.sub}</p>
              </div>
            </button>
          ))}
        </div>
      </motion.div>
    </div>
  );
};

export default Dashboard;
