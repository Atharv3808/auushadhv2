import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api from '../services/api';
import type { User } from '../types';
import ConfirmDialog from '../components/ConfirmDialog';

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
const initials = (name: string) =>
  name.split(/[\s._-]+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);

type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';
type Filter = ApprovalStatus | '';

const STATUS_BADGE: Record<ApprovalStatus, string> = {
  PENDING:   'badge-warning',
  APPROVED:  'badge-success',
  REJECTED:  'badge-danger',
  SUSPENDED: 'badge-gray',
};

/* ─── Skeleton ────────────────────────────────────────────────────────────── */
const Skeleton = () => (
  <div className="space-y-5 animate-fadeIn">
    <div className="flex items-center justify-between">
      <div className="skeleton h-8 w-56 rounded-xl" />
      <div className="skeleton h-9 w-32 rounded-xl" />
    </div>
    <div className="flex gap-2">
      {[...Array(5)].map((_, i) => <div key={i} className="skeleton h-8 w-24 rounded-full" />)}
    </div>
    <div className="card overflow-hidden">
      <div className="skeleton h-11 w-full rounded-none" />
      {[...Array(5)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="skeleton w-8 h-8 rounded-full" />
          <div className="skeleton h-4 w-32 rounded" />
          <div className="skeleton h-4 w-44 rounded" />
          <div className="skeleton h-6 w-20 rounded-full ml-auto" />
        </div>
      ))}
    </div>
  </div>
);

/* ─── Verify email icon ───────────────────────────────────────────────────── */
const VerifyIcon = () => (
  <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
    <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
    <polyline points="22 4 12 14.01 9 11.01"/>
  </svg>
);

/* ─── Page ────────────────────────────────────────────────────────────────── */
const AdminApprovals = () => {
  const [doctors, setDoctors]   = useState<User[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [filter, setFilter]     = useState<Filter>('');
  const [acting, setActing]     = useState<number | null>(null);

  /* Bulk selection */
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);

  /* Reject reason dialog */
  const [rejectTarget, setRejectTarget] = useState<User | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const fetchDoctors = async () => {
    try {
      const res = await api.get('/auth/doctors/');
      setDoctors(res.data.results ?? res.data);
    } catch {
      setError('Failed to load doctors.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { setTimeout(() => { void fetchDoctors(); }, 0); }, []);

  const handleAction = async (doctorId: number, approval_status: string, reason?: string) => {
    setError('');
    setActing(doctorId);
    try {
      const payload: Record<string, string> = { approval_status };
      if (reason) payload.rejection_reason = reason;
      await api.patch(`/auth/doctors/${doctorId}/approve/`, payload);
      await fetchDoctors();
      setSelected(prev => { const n = new Set(prev); n.delete(doctorId); return n; });
    } catch (err) {
      const axErr = err as { response?: { data?: { detail?: string } } };
      setError(axErr.response?.data?.detail || 'Action failed. Please try again.');
    } finally {
      setActing(null);
    }
  };

  const handleVerifyEmail = async (doctorId: number) => {
    setError('');
    setActing(doctorId);
    try {
      await api.post(`/auth/doctors/${doctorId}/verify-email/`);
      await fetchDoctors();
    } catch (err) {
      const axErr = err as { response?: { data?: { detail?: string } } };
      setError(axErr.response?.data?.detail || 'Verification failed.');
    } finally {
      setActing(null);
    }
  };

  const handleRejectConfirm = async () => {
    if (!rejectTarget) return;
    await handleAction(rejectTarget.id, 'REJECTED', rejectReason || undefined);
    setRejectTarget(null);
    setRejectReason('');
  };

  const handleBulkApprove = async () => {
    setBulkLoading(true);
    setError('');
    for (const id of selected) {
      try {
        await api.patch(`/auth/doctors/${id}/approve/`, { approval_status: 'APPROVED' });
      } catch {
        /* continue with others */
      }
    }
    setSelected(new Set());
    await fetchDoctors();
    setBulkLoading(false);
    toast.success('Selected doctors approved');
  };

  const toggleSelect = (id: number) => {
    setSelected(prev => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id); else n.add(id);
      return n;
    });
  };

  if (loading) return <Skeleton />;

  const filtered      = filter ? doctors.filter(d => d.approval_status === filter) : doctors;
  const pendingCount  = doctors.filter(d => d.approval_status === 'PENDING').length;
  const pendingFiltered = filtered.filter(d => d.approval_status === 'PENDING' && d.email_verified);

  const FILTERS: { val: Filter; label: string }[] = [
    { val: '',          label: `All (${doctors.length})` },
    { val: 'PENDING',   label: `Pending (${pendingCount})` },
    { val: 'APPROVED',  label: 'Approved' },
    { val: 'REJECTED',  label: 'Rejected' },
    { val: 'SUSPENDED', label: 'Suspended' },
  ];

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .28 }}
        className="flex items-center justify-between flex-wrap gap-3"
      >
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Doctor Approvals
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {doctors.length} registered &middot; {pendingCount} awaiting review
          </p>
        </div>
        <div className="flex items-center gap-3">
          {selected.size > 0 && (
            <button
              onClick={handleBulkApprove}
              disabled={bulkLoading}
              className="btn btn-success btn-sm"
            >
              {bulkLoading ? 'Approving…' : `Approve ${selected.size} selected`}
            </button>
          )}
          {pendingCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
                 style={{ background: 'rgba(245,158,11,.08)', border: '1.5px solid rgba(245,158,11,.25)' }}>
              <div className="w-2 h-2 rounded-full" style={{ background: '#F59E0B' }} />
              <span style={{ fontSize: 13, fontWeight: 600, color: '#92400E' }}>
                {pendingCount} pending
              </span>
            </div>
          )}
        </div>
      </motion.div>

      {/* Error */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="alert alert-critical"
          >
            <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink: 0 }}>
              <circle cx="12" cy="12" r="10"/>
              <line x1="15" y1="9" x2="9" y2="15"/>
              <line x1="9" y1="9" x2="15" y2="15"/>
            </svg>
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Filter chips + bulk hint */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {FILTERS.map(f => (
            <button
              key={f.val}
              onClick={() => setFilter(f.val)}
              className="btn btn-sm"
              style={{
                background: filter === f.val ? 'var(--primary)' : '#fff',
                color: filter === f.val ? '#fff' : 'var(--text-secondary)',
                border: `1.5px solid ${filter === f.val ? 'var(--primary)' : 'var(--border)'}`,
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        {pendingFiltered.length > 1 && selected.size === 0 && (
          <p className="text-[12px]" style={{ color: 'var(--text-tertiary)' }}>
            Tip: use checkboxes to bulk approve
          </p>
        )}
      </div>

      {/* Table */}
      <motion.div layout className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 36 }}></th>
                <th>Doctor</th>
                <th>Email</th>
                <th>Email Verified</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="flex flex-col items-center justify-center py-14 text-center">
                      <div style={{ color: 'var(--text-tertiary)', opacity: 0.4, marginBottom: 10 }}>
                        <svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.2">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                          <circle cx="12" cy="7" r="4"/>
                        </svg>
                      </div>
                      <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {filter ? 'No doctors with this status' : 'No doctors registered yet'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                <AnimatePresence>
                  {filtered.map((doctor, i) => {
                    const isPending = doctor.approval_status === 'PENDING' && doctor.email_verified;
                    return (
                      <motion.tr
                        key={doctor.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1, transition: { delay: i * 0.03 } }}
                        exit={{ opacity: 0 }}
                      >
                        {/* Checkbox */}
                        <td>
                          {isPending && (
                            <input
                              type="checkbox"
                              checked={selected.has(doctor.id)}
                              onChange={() => toggleSelect(doctor.id)}
                              style={{ cursor: 'pointer', width: 15, height: 15 }}
                            />
                          )}
                        </td>

                        {/* Doctor */}
                        <td>
                          <div className="flex items-center gap-3">
                            <div className="avatar avatar-sm">{initials(doctor.username)}</div>
                            <div>
                              <p style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--text-primary)' }}>
                                {doctor.username}
                              </p>
                              <p style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }}>ID #{doctor.id}</p>
                            </div>
                          </div>
                        </td>

                        {/* Email */}
                        <td>
                          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{doctor.email}</span>
                        </td>

                        {/* Email verified */}
                        <td>
                          {doctor.email_verified ? (
                            <div className="flex items-center gap-1.5">
                              <div style={{
                                width: 20, height: 20, borderRadius: 5, flexShrink: 0,
                                background: 'var(--success-light)', color: '#059669',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                              }}>
                                <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                  <polyline points="20 6 9 17 4 12"/>
                                </svg>
                              </div>
                              <span style={{ fontSize: 13, color: '#059669', fontWeight: 500 }}>Verified</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Not verified</span>
                              <button
                                onClick={() => handleVerifyEmail(doctor.id)}
                                disabled={acting === doctor.id}
                                className="flex items-center gap-1 btn btn-sm"
                                style={{
                                  fontSize: 11.5, padding: '4px 8px', background: 'var(--primary-light)',
                                  color: 'var(--primary)', border: 'none', boxShadow: 'none',
                                }}
                              >
                                <VerifyIcon />
                                Force verify
                              </button>
                            </div>
                          )}
                        </td>

                        {/* Status */}
                        <td>
                          <span className={`badge ${STATUS_BADGE[doctor.approval_status as ApprovalStatus] ?? 'badge-gray'}`}>
                            {doctor.approval_status}
                          </span>
                        </td>

                        {/* Actions */}
                        <td>
                          <div className="flex items-center gap-2">
                            {doctor.approval_status !== 'APPROVED' && (
                              <button
                                onClick={() => handleAction(doctor.id, 'APPROVED')}
                                disabled={!doctor.email_verified || acting === doctor.id}
                                title={!doctor.email_verified ? 'Email must be verified first' : ''}
                                className="btn btn-success btn-sm"
                              >
                                Approve
                              </button>
                            )}
                            {doctor.approval_status !== 'REJECTED' && doctor.approval_status !== 'APPROVED' && (
                              <button
                                onClick={() => { setRejectTarget(doctor); setRejectReason(''); }}
                                disabled={acting === doctor.id}
                                className="btn btn-danger btn-sm"
                              >
                                Reject
                              </button>
                            )}
                            {doctor.approval_status === 'APPROVED' && (
                              <button
                                onClick={() => handleAction(doctor.id, 'SUSPENDED')}
                                disabled={acting === doctor.id}
                                className="btn btn-sm"
                                style={{ background: '#F3F4F6', color: 'var(--text-secondary)', boxShadow: 'none' }}
                              >
                                Suspend
                              </button>
                            )}
                            {(doctor.approval_status === 'REJECTED' || doctor.approval_status === 'SUSPENDED') && (
                              <button
                                onClick={() => handleAction(doctor.id, 'APPROVED')}
                                disabled={!doctor.email_verified || acting === doctor.id}
                                className="btn btn-secondary btn-sm"
                              >
                                Reinstate
                              </button>
                            )}
                          </div>
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Reject reason dialog */}
      <ConfirmDialog
        open={!!rejectTarget}
        danger
        title={`Reject ${rejectTarget?.username}?`}
        message="This doctor will be denied platform access. You can optionally provide a reason."
        confirmLabel="Reject"
        onConfirm={handleRejectConfirm}
        onCancel={() => { setRejectTarget(null); setRejectReason(''); }}
      >
        <textarea
          value={rejectReason}
          onChange={e => setRejectReason(e.target.value)}
          placeholder="Rejection reason (optional)"
          className="input-field text-[13px]"
          rows={3}
          style={{ resize: 'vertical' }}
        />
      </ConfirmDialog>
    </div>
  );
};

export default AdminApprovals;
