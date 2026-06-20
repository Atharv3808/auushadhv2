import { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api, { extractErrorMessage } from '../services/api';
import type { Patient, Prescription } from '../types';
import ConfirmDialog from '../components/ConfirmDialog';

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
const initials = (name: string) =>
  name.split(/[\s._-]+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);

const AVATAR_COLORS = [
  'linear-gradient(135deg,#2563EB,#7C3AED)',
  'linear-gradient(135deg,#10B981,#059669)',
  'linear-gradient(135deg,#F59E0B,#D97706)',
  'linear-gradient(135deg,#EF4444,#DC2626)',
  'linear-gradient(135deg,#8B5CF6,#7C3AED)',
  'linear-gradient(135deg,#06B6D4,#0284C7)',
];
const avatarColor = (id: number) => AVATAR_COLORS[id % AVATAR_COLORS.length];
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'];

const fmtDate = (s: string) => new Date(s).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

/* ─── Empty State ─────────────────────────────────────────────────────────── */
const EmptyState = ({ onAdd }: { onAdd: () => void }) => (
  <div className="flex flex-col items-center justify-center py-20 text-center animate-fadeIn">
    <div className="w-20 h-20 rounded-3xl flex items-center justify-center mb-5"
         style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}>
      <svg width="36" height="36" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.4">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
        <circle cx="9" cy="7" r="4"/>
        <line x1="19" y1="8" x2="19" y2="14"/>
        <line x1="22" y1="11" x2="16" y2="11"/>
      </svg>
    </div>
    <h3 className="font-bold text-[18px] mb-2" style={{ color: 'var(--text-primary)' }}>No patients yet</h3>
    <p className="text-[14px] max-w-xs" style={{ color: 'var(--text-secondary)' }}>
      Add your first patient to start writing prescriptions and managing their health records.
    </p>
    <button onClick={onAdd} className="btn btn-primary mt-6">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      Add First Patient
    </button>
  </div>
);

/* ─── Patient Card ────────────────────────────────────────────────────────── */
const PatientCard = ({
  patient, onPrescribe, onEdit, onDelete, onView,
}: {
  patient: Patient;
  onPrescribe: (id: number) => void;
  onEdit: (p: Patient) => void;
  onDelete: (p: Patient) => void;
  onView: (p: Patient) => void;
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handle = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    if (menuOpen) document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [menuOpen]);

  const genderLabel = patient.gender === 'M' ? 'Male' : patient.gender === 'F' ? 'Female' : 'Other';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: .97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: .97 }}
      transition={{ duration: .22 }}
      className="card card-hover group p-5 flex flex-col gap-4"
    >
      {/* Top row */}
      <div className="flex items-start justify-between">
        <button className="flex items-center gap-3 text-left" onClick={() => onView(patient)}>
          <div className="avatar avatar-lg" style={{ background: avatarColor(patient.id) }}>
            {initials(patient.name)}
          </div>
          <div>
            <p className="font-semibold text-[15px] hover:underline" style={{ color: 'var(--text-primary)' }}>{patient.name}</p>
            <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {patient.age} yrs · {genderLabel}
              {patient.blood_group ? ` · ${patient.blood_group}` : ''}
            </p>
          </div>
        </button>

        {/* 3-dot menu */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setMenuOpen(o => !o)}
            className="btn btn-ghost btn-icon btn-sm opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>
            </svg>
          </button>
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: .92, y: -4 }}
                animate={{ opacity: 1, scale: 1,  y: 0 }}
                exit={{ opacity: 0, scale: .92, y: -4 }}
                transition={{ duration: .14 }}
                className="absolute right-0 top-8 bg-white rounded-xl shadow-xl border z-20 w-44 py-1"
                style={{ borderColor: 'var(--border)' }}
              >
                <button onClick={() => { onView(patient); setMenuOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] hover:bg-gray-50 text-left" style={{ color: 'var(--text-primary)' }}>
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  View Details
                </button>
                <button onClick={() => { onPrescribe(patient.id); setMenuOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] hover:bg-gray-50 text-left" style={{ color: 'var(--text-primary)' }}>
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                    <polyline points="14 2 14 8 20 8"/>
                    <line x1="12" y1="13" x2="12" y2="17"/>
                    <line x1="10" y1="15" x2="14" y2="15"/>
                  </svg>
                  New Prescription
                </button>
                <button onClick={() => { onEdit(patient); setMenuOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] hover:bg-gray-50 text-left" style={{ color: 'var(--text-primary)' }}>
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  Edit Patient
                </button>
                <div style={{ height: 1, background: 'var(--border)', margin: '4px 16px' }} />
                <button onClick={() => { onDelete(patient); setMenuOpen(false); }}
                  className="w-full flex items-center gap-2.5 px-4 py-2.5 text-[13px] hover:bg-red-50 text-left" style={{ color: '#DC2626' }}>
                  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
                  Delete
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Contact */}
      {patient.phone && (
        <div className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--text-secondary)' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.65 3.35 2 2 0 0 1 3.64 1.18h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 9A16 16 0 0 0 15 16.09l1.27-.95a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
          </svg>
          {patient.phone}
        </div>
      )}

      {/* Conditions */}
      {patient.chronic_conditions?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {patient.chronic_conditions.slice(0, 3).map(c => (
            <span key={c} className="badge badge-warning text-[11px]">{c}</span>
          ))}
          {patient.chronic_conditions.length > 3 && (
            <span className="badge badge-gray text-[11px]">+{patient.chronic_conditions.length - 3}</span>
          )}
        </div>
      )}

      {/* Allergies */}
      {patient.allergies?.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {patient.allergies.slice(0, 2).map(a => (
            <span key={a} className="badge badge-danger text-[11px]">⚠ {a}</span>
          ))}
        </div>
      )}

      {/* Footer */}
      <div className="mt-auto pt-3 border-t flex items-center gap-2" style={{ borderColor: 'var(--border)' }}>
        <button onClick={() => onPrescribe(patient.id)} className="btn btn-primary btn-sm flex-1">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Prescription
        </button>
        <button onClick={() => onEdit(patient)} className="btn btn-ghost btn-icon btn-sm" title="Edit">
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button onClick={() => onDelete(patient)} className="btn btn-ghost btn-icon btn-sm" title="Delete" style={{ color: '#DC2626' }}>
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M9 6V4h6v2"/></svg>
        </button>
      </div>
    </motion.div>
  );
};

/* ─── Patient Form Panel (Add + Edit) ────────────────────────────────────── */
interface PatientPanelProps {
  open: boolean;
  editPatient: Patient | null;
  onClose: () => void;
  onSaved: () => void;
}

const PatientFormPanel = ({ open, editPatient, onClose, onSaved }: PatientPanelProps) => {
  const isEdit = !!editPatient;

  const blank = { name: '', date_of_birth: '', gender: 'M', phone: '', blood_group: '', allergies: '', chronic_conditions: '', consent_status: true };

  const [formData, setFormData] = useState(blank);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (editPatient) {
      setFormData({
        name: editPatient.name,
        date_of_birth: editPatient.date_of_birth ?? '',
        gender: editPatient.gender ?? 'M',
        phone: editPatient.phone ?? '',
        blood_group: editPatient.blood_group ?? '',
        allergies: (editPatient.allergies ?? []).join(', '),
        chronic_conditions: (editPatient.chronic_conditions ?? []).join(', '),
        consent_status: true,
      });
    } else {
      setFormData(blank);
    }
    setError('');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editPatient, open]);

  const change = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        ...formData,
        allergies: formData.allergies.split(',').map(s => s.trim()).filter(Boolean),
        chronic_conditions: formData.chronic_conditions.split(',').map(s => s.trim()).filter(Boolean),
        consent_status: true,
      };
      if (isEdit) {
        await api.patch(`/patients/${editPatient!.id}/`, payload);
        toast.success('Patient updated');
      } else {
        await api.post('/patients/', payload);
        toast.success('Patient added');
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save patient.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div key="overlay" className="slideover-overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose} />
          <motion.div key="panel" className="slideover-panel"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
            <div className="flex items-center justify-between px-6 py-5 border-b shrink-0" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h2 className="font-bold text-[17px]" style={{ color: 'var(--text-primary)' }}>
                  {isEdit ? 'Edit Patient' : 'Add New Patient'}
                </h2>
                <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  {isEdit ? `Editing ${editPatient!.name}` : "Fill in the patient's details"}
                </p>
              </div>
              <button onClick={onClose} className="btn btn-ghost btn-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5">
              <AnimatePresence>
                {error && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden mb-4">
                    <div className="px-4 py-3 rounded-xl text-[13px]" style={{ background: 'var(--danger-light)', color: '#991B1B' }}>{error}</div>
                  </motion.div>
                )}
              </AnimatePresence>

              <form id="patient-form" onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                    Full Name <span style={{ color: 'var(--danger)' }}>*</span>
                  </label>
                  <input name="name" value={formData.name} onChange={change} required placeholder="Patient's full name" className="input-field" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                      Date of Birth <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <input type="date" name="date_of_birth" value={formData.date_of_birth} onChange={change} required className="input-field" />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                      Gender <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <select name="gender" value={formData.gender} onChange={change} required className="input-field select-field">
                      <option value="M">Male</option>
                      <option value="F">Female</option>
                      <option value="O">Other</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>
                      Phone <span style={{ color: 'var(--danger)' }}>*</span>
                    </label>
                    <input name="phone" value={formData.phone} onChange={change} required placeholder="+91 98765 43210" className="input-field" />
                  </div>
                  <div>
                    <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>Blood Group</label>
                    <select name="blood_group" value={formData.blood_group} onChange={change} className="input-field select-field">
                      <option value="">Select…</option>
                      {BLOOD_GROUPS.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>Allergies</label>
                  <input name="allergies" value={formData.allergies} onChange={change}
                    placeholder="Penicillin, Sulfa (comma-separated)" className="input-field" />
                </div>

                <div>
                  <label className="block text-[13px] font-semibold mb-1.5" style={{ color: 'var(--text-primary)' }}>Chronic Conditions</label>
                  <textarea name="chronic_conditions" value={formData.chronic_conditions} onChange={change}
                    placeholder="Diabetes, Hypertension (comma-separated)" className="input-field" rows={2} />
                </div>
              </form>
            </div>

            <div className="px-6 py-4 border-t flex items-center gap-3 shrink-0" style={{ borderColor: 'var(--border)' }}>
              <button type="button" onClick={onClose} className="btn btn-secondary flex-1">Cancel</button>
              <button type="submit" form="patient-form" disabled={loading} className="btn btn-primary flex-1">
                {loading ? (
                  <>
                    <svg className="animate-spin-slow" width="14" height="14" viewBox="0 0 24 24" fill="none">
                      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity=".25"/>
                      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
                    </svg>
                    Saving…
                  </>
                ) : isEdit ? 'Save Changes' : 'Add Patient'}
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

/* ─── Patient Detail Drawer ───────────────────────────────────────────────── */
const PatientDetailDrawer = ({
  patient, onClose, onPrescribe, onEdit,
}: {
  patient: Patient | null;
  onClose: () => void;
  onPrescribe: (id: number) => void;
  onEdit: (p: Patient) => void;
}) => {
  const [rxHistory, setRxHistory] = useState<Prescription[]>([]);
  const [loadingRx, setLoadingRx] = useState(false);

  useEffect(() => {
    if (!patient) return;
    setLoadingRx(true);
    api.get(`/prescriptions/?patient_id=${patient.id}&is_draft=false`)
      .then(r => setRxHistory((r.data.results ?? r.data).slice(0, 5)))
      .catch(() => {})
      .finally(() => setLoadingRx(false));
  }, [patient]);

  return (
    <AnimatePresence>
      {patient && (
        <>
          <motion.div key="overlay" className="slideover-overlay"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose} />
          <motion.div key="drawer" className="slideover-panel"
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}>
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-5 border-b shrink-0" style={{ borderColor: 'var(--border)' }}>
              <div className="flex items-center gap-3">
                <div className="avatar avatar-lg" style={{ background: avatarColor(patient.id) }}>
                  {initials(patient.name)}
                </div>
                <div>
                  <h2 className="font-bold text-[17px]" style={{ color: 'var(--text-primary)' }}>{patient.name}</h2>
                  <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {patient.age} yrs · {patient.gender === 'M' ? 'Male' : patient.gender === 'F' ? 'Female' : 'Other'}
                    {patient.blood_group ? ` · ${patient.blood_group}` : ''}
                  </p>
                </div>
              </div>
              <button onClick={onClose} className="btn btn-ghost btn-icon">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {/* Basic info */}
              <div className="card p-4 space-y-3">
                <h3 className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Contact</h3>
                {patient.phone && (
                  <div className="flex items-center gap-2 text-[13px]" style={{ color: 'var(--text-primary)' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.65 3.35 2 2 0 0 1 3.64 1.18h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 9A16 16 0 0 0 15 16.09l1.27-.95a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
                    </svg>
                    {patient.phone}
                  </div>
                )}
                {patient.date_of_birth && (
                  <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>DOB: {fmtDate(patient.date_of_birth)}</p>
                )}
              </div>

              {/* Allergies */}
              {patient.allergies?.length > 0 && (
                <div className="card p-4 space-y-3" style={{ border: '1px solid #FEE2E2', background: '#FFF8F8' }}>
                  <h3 className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: '#991B1B' }}>Allergies</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {patient.allergies.map(a => (
                      <span key={a} className="badge badge-danger text-[12px]">⚠ {a}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Chronic conditions */}
              {patient.chronic_conditions?.length > 0 && (
                <div className="card p-4 space-y-3">
                  <h3 className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Chronic Conditions</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {patient.chronic_conditions.map(c => (
                      <span key={c} className="badge badge-warning text-[12px]">{c}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Prescription history */}
              <div className="card p-4 space-y-3">
                <h3 className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>
                  Recent Prescriptions
                </h3>
                {loadingRx ? (
                  <div className="space-y-2">
                    {[1,2,3].map(i => <div key={i} className="skeleton h-9 rounded-lg" />)}
                  </div>
                ) : rxHistory.length === 0 ? (
                  <p className="text-[13px]" style={{ color: 'var(--text-tertiary)' }}>No prescriptions yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {rxHistory.map(rx => (
                      <li key={rx.id} className="flex items-center justify-between py-2 border-b last:border-0" style={{ borderColor: 'var(--border)' }}>
                        <div>
                          <p className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>{rx.prescription_number}</p>
                          <p className="text-[11px]" style={{ color: 'var(--text-tertiary)' }}>{fmtDate(rx.created_at)}</p>
                        </div>
                        <span className="badge badge-success text-[10px]">Finalized</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t flex items-center gap-3 shrink-0" style={{ borderColor: 'var(--border)' }}>
              <button onClick={() => { onEdit(patient); onClose(); }} className="btn btn-secondary flex-1">
                Edit Patient
              </button>
              <button onClick={() => { onPrescribe(patient.id); onClose(); }} className="btn btn-primary flex-1">
                New Prescription
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

/* ─── Skeleton ────────────────────────────────────────────────────────────── */
const PatientsSkeleton = () => (
  <div className="space-y-5 animate-fadeIn">
    <div className="flex items-center justify-between">
      <div className="skeleton h-7 w-32 rounded-lg" />
      <div className="skeleton h-9 w-36 rounded-xl" />
    </div>
    <div className="skeleton h-11 rounded-xl" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {[...Array(6)].map((_, i) => <div key={i} className="skeleton h-52 rounded-2xl" />)}
    </div>
  </div>
);

/* ─── Page ────────────────────────────────────────────────────────────────── */
const Patients = () => {
  const [patients, setPatients]   = useState<Patient[]>([]);
  const [filtered, setFiltered]   = useState<Patient[]>([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [nextUrl, setNextUrl]     = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const [panelOpen, setPanelOpen]   = useState(false);
  const [editPatient, setEditPatient] = useState<Patient | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Patient | null>(null);
  const [detailPatient, setDetailPatient] = useState<Patient | null>(null);

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const q = searchParams.get('search');
    if (q) setSearch(q);
  }, [searchParams]);

  const fetchPatients = useCallback(async () => {
    try {
      const res = await api.get('/patients/');
      const list = res.data.results ?? res.data;
      setPatients(list);
      setFiltered(list);
      setNextUrl(res.data.next ?? null);
    } catch {
      toast.error('Failed to load patients');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void fetchPatients(); }, [fetchPatients]);

  useEffect(() => {
    let list = patients;
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.phone?.includes(q) ||
        p.blood_group?.toLowerCase().includes(q)
      );
    }
    if (genderFilter) list = list.filter(p => p.gender === genderFilter);
    setFiltered(list);
  }, [search, genderFilter, patients]);

  const handleLoadMore = async () => {
    if (!nextUrl) return;
    setLoadingMore(true);
    try {
      const res = await api.get(nextUrl);
      const more: Patient[] = res.data.results ?? res.data;
      setPatients(prev => [...prev, ...more]);
      setNextUrl(res.data.next ?? null);
    } catch {
      toast.error('Failed to load more patients');
    } finally {
      setLoadingMore(false);
    }
  };

  const handlePrescribe = (patientId: number) => navigate(`/prescriptions/new?patient=${patientId}`);

  const handleEdit = (p: Patient) => {
    setEditPatient(p);
    setPanelOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/patients/${deleteTarget.id}/`);
      toast.success('Patient deleted');
      setPatients(prev => prev.filter(p => p.id !== deleteTarget.id));
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete patient'));
    } finally {
      setDeleteTarget(null);
    }
  };

  const openAddPanel = () => {
    setEditPatient(null);
    setPanelOpen(true);
  };

  if (loading) return <PatientsSkeleton />;

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-bold text-[22px]" style={{ color: 'var(--text-primary)' }}>Patients</h1>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {patients.length} registered patient{patients.length !== 1 ? 's' : ''}
          </p>
        </div>
        <button onClick={openAddPanel} className="btn btn-primary">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add Patient
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="search-bar flex-1 min-w-55 max-w-md">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name, phone…" />
          {search && (
            <button onClick={() => setSearch('')} className="shrink-0" style={{ color: 'var(--text-tertiary)' }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {[['', 'All'], ['M', 'Male'], ['F', 'Female'], ['O', 'Other']].map(([val, label]) => (
            <button key={val} onClick={() => setGenderFilter(val)} className="btn btn-sm transition-all"
              style={{
                background: genderFilter === val ? 'var(--primary)' : '#fff',
                color: genderFilter === val ? '#fff' : 'var(--text-secondary)',
                border: `1.5px solid ${genderFilter === val ? 'var(--primary)' : 'var(--border)'}`,
              }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {(search || genderFilter) && (
        <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
          Showing {filtered.length} of {patients.length} patients
        </p>
      )}

      {/* Patient Grid */}
      {filtered.length === 0 && !loading ? (
        patients.length === 0
          ? <EmptyState onAdd={openAddPanel} />
          : (
            <div className="text-center py-16">
              <div className="text-4xl mb-3">🔍</div>
              <p className="font-medium" style={{ color: 'var(--text-secondary)' }}>No patients match your search</p>
              <button onClick={() => { setSearch(''); setGenderFilter(''); }} className="btn btn-secondary btn-sm mt-3">
                Clear filters
              </button>
            </div>
          )
      ) : (
        <motion.div layout className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {filtered.map(patient => (
              <PatientCard
                key={patient.id}
                patient={patient}
                onPrescribe={handlePrescribe}
                onEdit={handleEdit}
                onDelete={setDeleteTarget}
                onView={setDetailPatient}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {nextUrl && (
        <div className="flex justify-center py-4">
          <button className="btn btn-secondary" onClick={handleLoadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading...' : 'Load more patients'}
          </button>
        </div>
      )}

      {/* Patient form panel */}
      <PatientFormPanel
        open={panelOpen}
        editPatient={editPatient}
        onClose={() => setPanelOpen(false)}
        onSaved={fetchPatients}
      />

      {/* Detail drawer */}
      <PatientDetailDrawer
        patient={detailPatient}
        onClose={() => setDetailPatient(null)}
        onPrescribe={handlePrescribe}
        onEdit={handleEdit}
      />

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        danger
        title="Delete Patient"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone and will remove all associated records.`}
        confirmLabel="Delete"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default Patients;
