import { useState } from 'react';
import toast from 'react-hot-toast';
import api, { extractErrorMessage } from '../services/api';
import { useAuthStore } from '../store/authStore';
import type { DoctorProfile } from '../types';

/* ─── Section wrapper ────────────────────────────────────────────────────── */
const Section = ({ title, desc, children }: { title: string; desc: string; children: React.ReactNode }) => (
  <div className="card p-6 space-y-5">
    <div>
      <h2 className="font-bold text-[15px]" style={{ color: 'var(--text-primary)' }}>{title}</h2>
      <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>{desc}</p>
    </div>
    {children}
  </div>
);

/* ─── Doctor Credentials Section ─────────────────────────────────────────── */
const CredentialsSection = () => {
  const { doctorProfile: raw, setDoctorProfile } = useAuthStore();
  const dp = raw as DoctorProfile | null;

  const [form, setForm] = useState({
    phone: dp?.phone ?? '',
    license_number: dp?.license_number ?? '',
    qualifications: dp?.qualifications ?? '',
    mci_number: dp?.mci_number ?? '',
    specialization: dp?.specialization ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const change = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.patch('/auth/profile/', form);
      setDoctorProfile(res.data);
      toast.success('Profile updated');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section title="Doctor Profile" desc="Update your professional credentials and contact information.">
      {error && (
        <div className="px-3 py-2 rounded-xl text-[13px]" style={{ background: 'var(--danger-light)', color: '#991B1B' }}>
          {error}
        </div>
      )}
      <form onSubmit={handleSave} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Phone</label>
            <input name="phone" value={form.phone} onChange={change} placeholder="+91 9999999999" className="input-field mt-1" />
          </div>
          <div>
            <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Specialization</label>
            <input name="specialization" value={form.specialization} onChange={change} placeholder="e.g. General Physician" className="input-field mt-1" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>License Number</label>
            <input name="license_number" value={form.license_number} onChange={change} placeholder="Medical license #" className="input-field mt-1" />
          </div>
          <div>
            <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>MCI Number</label>
            <input name="mci_number" value={form.mci_number} onChange={change} placeholder="MCI registration #" className="input-field mt-1" />
          </div>
        </div>
        <div>
          <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Qualifications</label>
          <input name="qualifications" value={form.qualifications} onChange={change} placeholder="e.g. MBBS, MD" className="input-field mt-1" />
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Section>
  );
};

/* ─── Change Password Section ────────────────────────────────────────────── */
const PasswordSection = () => {
  const [form, setForm] = useState({ old_password: '', new_password: '', confirm_password: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const change = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.new_password !== form.confirm_password) {
      setError('New passwords do not match.');
      return;
    }
    if (form.new_password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/password/change/', {
        old_password: form.old_password,
        new_password: form.new_password,
      });
      toast.success('Password changed successfully');
      setForm({ old_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to change password.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section title="Change Password" desc="Update your account password. You'll remain logged in after changing it.">
      {error && (
        <div className="px-3 py-2 rounded-xl text-[13px]" style={{ background: 'var(--danger-light)', color: '#991B1B' }}>
          {error}
        </div>
      )}
      <form onSubmit={handleSave} className="space-y-3">
        <div>
          <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Current Password</label>
          <input type="password" name="old_password" value={form.old_password} onChange={change} required className="input-field mt-1" autoComplete="current-password" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>New Password</label>
            <input type="password" name="new_password" value={form.new_password} onChange={change} required minLength={8} className="input-field mt-1" autoComplete="new-password" />
          </div>
          <div>
            <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Confirm New Password</label>
            <input type="password" name="confirm_password" value={form.confirm_password} onChange={change} required className="input-field mt-1" autoComplete="new-password" />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Change Password'}
          </button>
        </div>
      </form>
    </Section>
  );
};

/* ─── Email Status Section ────────────────────────────────────────────────── */
const EmailSection = () => {
  const { user } = useAuthStore();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const resend = async () => {
    setSending(true);
    try {
      await api.post('/auth/resend-verification/');
      setSent(true);
      toast.success('Verification email sent');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to resend email.'));
    } finally {
      setSending(false);
    }
  };

  return (
    <Section title="Email Address" desc="Manage your email verification status.">
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-[14px] font-medium" style={{ color: 'var(--text-primary)' }}>{user?.email}</span>
        {user?.email_verified ? (
          <span className="badge badge-success text-[11px] flex items-center gap-1">
            <svg width="10" height="10" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
            Verified
          </span>
        ) : (
          <span className="badge badge-warning text-[11px]">Not Verified</span>
        )}
      </div>
      {!user?.email_verified && (
        <div className="flex items-center gap-3">
          <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
            Check your inbox for a verification link.
          </p>
          <button
            onClick={resend}
            disabled={sending || sent}
            className="btn btn-ghost btn-sm"
          >
            {sent ? 'Email Sent ✓' : sending ? 'Sending…' : 'Resend Email'}
          </button>
        </div>
      )}
    </Section>
  );
};

/* ─── Page ───────────────────────────────────────────────────────────────── */
const AccountSettings = () => (
  <div className="animate-fadeIn space-y-5">
    <div>
      <h1 className="font-bold text-[22px]" style={{ color: 'var(--text-primary)' }}>Account Settings</h1>
      <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
        Manage your profile, credentials, and account security
      </p>
    </div>
    <CredentialsSection />
    <PasswordSection />
    <EmailSection />
  </div>
);

export default AccountSettings;
