import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api, { extractErrorMessage } from '../services/api';
import { useAuthStore } from '../store/authStore';

/* ─── Sub-components ──────────────────────────────────────────────────────── */
const EyeOpen = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
  </svg>
);
const EyeOff = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
    <line x1="1" y1="1" x2="23" y2="23"/>
  </svg>
);

const Spinner = () => (
  <svg className="animate-spin-slow" width="16" height="16" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity=".25"/>
    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
  </svg>
);

const Feature = ({ icon, title, desc }: { icon: string; title: string; desc: string }) => (
  <div className="flex items-start gap-3.5">
    <div
      className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0"
      style={{ background: 'rgba(255,255,255,.1)', border: '1px solid rgba(255,255,255,.12)' }}
    >
      {icon}
    </div>
    <div>
      <p className="text-white font-semibold text-sm leading-tight">{title}</p>
      <p className="text-[13px] mt-0.5 leading-relaxed" style={{ color: '#93C5FD' }}>{desc}</p>
    </div>
  </div>
);

const Stat = ({ value, label }: { value: string; label: string }) => (
  <div
    className="flex-1 text-center py-3 px-2 rounded-xl"
    style={{ background: 'rgba(255,255,255,.07)', border: '1px solid rgba(255,255,255,.1)' }}
  >
    <p className="text-white font-bold text-lg leading-tight">{value}</p>
    <p className="text-[11px] mt-0.5" style={{ color: '#93C5FD' }}>{label}</p>
  </div>
);

/* ─── Page ────────────────────────────────────────────────────────────────── */
const Login = () => {
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [showPwd, setShowPwd]     = useState(false);
  const [remember, setRemember]   = useState(false);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState('');

  const navigate = useNavigate();
  const { setTokens, setUser } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login/', { email, password });
      setTokens(res.data.access, res.data.refresh);
      const me = await api.get('/auth/me/');
      setUser(me.data);
      toast.success(`Welcome back, ${me.data.username}`);
      navigate(me.data.role === 'ADMIN' ? '/admin/dashboard' : '/dashboard');
    } catch (err: any) {
      setError(extractErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex" style={{ fontFamily: 'Inter, sans-serif' }}>

      {/* ── Left: Marketing Panel ─────────────────────────────────────────── */}
      <div
        className="hidden lg:flex flex-col justify-between w-[52%] p-12 relative overflow-hidden"
        style={{ background: 'linear-gradient(160deg,#0B1220 0%,#0F2040 55%,#0B1220 100%)' }}
      >
        {/* Grid pattern */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(37,99,235,.14) 1px, transparent 0)',
            backgroundSize: '38px 38px',
          }}
        />
        {/* Glow orbs */}
        <div className="absolute top-1/4 left-1/3 w-80 h-80 rounded-full pointer-events-none"
             style={{ background: 'radial-gradient(circle,rgba(37,99,235,.22) 0%,transparent 70%)' }} />
        <div className="absolute bottom-1/4 right-1/4 w-56 h-56 rounded-full pointer-events-none"
             style={{ background: 'radial-gradient(circle,rgba(124,58,237,.16) 0%,transparent 70%)' }} />

        {/* Logo */}
        <div className="relative flex items-center gap-3.5 z-10">
          <div className="w-11 h-11 rounded-2xl flex items-center justify-center"
               style={{ background: 'linear-gradient(135deg,#2563EB,#7C3AED)' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
              <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>
            </svg>
          </div>
          <div>
            <p className="text-white font-bold text-lg leading-tight">Auoshadh</p>
            <p className="text-[12px]" style={{ color: '#93C5FD' }}>Medical Platform</p>
          </div>
        </div>

        {/* Hero content */}
        <div className="relative z-10 space-y-8">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[.2em] mb-3" style={{ color: '#60A5FA' }}>
              Next-Generation Healthcare OS
            </p>
            <h1 className="font-bold text-white leading-[1.12]" style={{ fontSize: 'clamp(36px,3.5vw,52px)' }}>
              Modern Medicine,
              <br />
              <span style={{
                background: 'linear-gradient(135deg,#60A5FA,#A78BFA)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}>
                Simplified.
              </span>
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed max-w-md" style={{ color: '#93C5FD' }}>
              The all-in-one prescription management platform built for the modern doctor.
            </p>
          </div>

          <div className="space-y-4">
            <Feature icon="🧠" title="AI-Powered Drug Interaction Detection"  desc="Real-time DDI alerts with critical/warning severity classification" />
            <Feature icon="⚡" title="Smart Prescription Engine"               desc="Templates, keyboard shortcuts — prescriptions in under 60 seconds" />
            <Feature icon="📱" title="PDF & WhatsApp Sharing"                  desc="Share finalized prescriptions with patients instantly" />
            <Feature icon="🔒" title="Clinically Secure by Design"             desc="End-to-end encryption, audit logs and GDPR-conscious data handling" />
          </div>

          <div className="flex gap-3">
            <Stat value="50K+" label="Prescriptions" />
            <Stat value="1000+" label="Doctors" />
            <Stat value="99.9%" label="Uptime" />
          </div>
        </div>

        {/* Footer */}
        <p className="relative z-10 text-[12px]" style={{ color: '#475569' }}>
          Trusted by doctors across India · HIPAA-conscious design
        </p>
      </div>

      {/* ── Right: Auth Card ───────────────────────────────────────────────── */}
      <div
        className="flex-1 flex items-center justify-center p-6 lg:p-12 overflow-y-auto"
        style={{ background: '#F8FAFC' }}
      >
        <motion.div
          className="w-full max-w-[400px]"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: .38, ease: [.22,1,.36,1] }}
        >
          {/* Mobile logo */}
          <div className="flex lg:hidden items-center gap-3 mb-8">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center"
                 style={{ background: 'linear-gradient(135deg,#2563EB,#7C3AED)' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round">
                <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>
              </svg>
            </div>
            <span className="font-bold text-xl" style={{ color: 'var(--text-primary)' }}>Auoshadh</span>
          </div>

          {/* Card */}
          <div
            className="bg-white rounded-2xl p-8"
            style={{ border: '1px solid var(--border)', boxShadow: '0 8px 40px rgba(0,0,0,.08)' }}
          >
            <div className="mb-7">
              <h2 className="font-bold text-[22px]" style={{ color: 'var(--text-primary)' }}>Welcome back</h2>
              <p className="text-[14px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                Sign in to your Auoshadh account
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Error */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div
                      className="flex items-start gap-2.5 px-4 py-3 rounded-xl text-[13px]"
                      style={{ background: 'var(--danger-light)', color: '#991B1B' }}
                    >
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mt-0.5 flex-shrink-0">
                        <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                      </svg>
                      {error}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Email */}
              <div>
                <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  Email address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="doctor@clinic.com"
                  className="input-field"
                  required
                  autoComplete="email"
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPwd ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="input-field"
                    style={{ paddingRight: 44 }}
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(s => !s)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 p-0.5 rounded transition-colors"
                    style={{ color: 'var(--text-secondary)' }}
                    tabIndex={-1}
                  >
                    {showPwd ? <EyeOff /> : <EyeOpen />}
                  </button>
                </div>
              </div>

              {/* Remember + Forgot */}
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={e => setRemember(e.target.checked)}
                    className="w-4 h-4 rounded"
                    style={{ accentColor: 'var(--primary)' }}
                  />
                  <span className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>Remember me</span>
                </label>
                <Link
                  to="/forgot-password"
                  className="text-[13px] font-semibold"
                  style={{ color: 'var(--primary)' }}
                >
                  Forgot password?
                </Link>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary btn-lg w-full"
              >
                {loading ? <><Spinner /> Signing in…</> : 'Sign In'}
              </button>
            </form>

            <hr className="my-6" style={{ borderColor: 'var(--border)' }} />

            <p className="text-center text-[13px]" style={{ color: 'var(--text-secondary)' }}>
              New to Auoshadh?{' '}
              <Link to="/register" className="font-semibold" style={{ color: 'var(--primary)' }}>
                Create an account
              </Link>
            </p>
          </div>

          <p className="mt-5 text-center text-[11.5px]" style={{ color: 'var(--text-tertiary)' }}>
            Protected by end-to-end encryption
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default Login;
