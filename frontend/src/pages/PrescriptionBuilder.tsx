import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api, { API_ORIGIN, extractErrorMessage } from '../services/api';
import { useAuthStore } from '../store/authStore';
import TemplatePreviewModal from '../components/TemplatePreviewModal';
import TemplateEditModal from '../components/TemplateEditModal';
import type {
  DoctorProfile, InteractionAlert, Medicine, Patient,
  Prescription, PrescriptionItem, PrescriptionTemplate,
} from '../types';

/* ─── DDI Alert config ────────────────────────────────────────────────────── */
const SEVERITY: Record<string, { label: string; cls: string; icon: React.ReactNode }> = {
  CRITICAL: {
    label: 'Critical', cls: 'alert-critical',
    icon: (
      <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/>
        <line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    ),
  },
  WARNING: {
    label: 'Warning', cls: 'alert-warning',
    icon: (
      <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
        <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/>
        <line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    ),
  },
  INFO: {
    label: 'Info', cls: 'alert-info',
    icon: (
      <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="8" x2="12" y2="12"/>
        <line x1="12" y1="16" x2="12.01" y2="16"/>
      </svg>
    ),
  },
  SAFE: {
    label: 'Safe', cls: 'alert-safe',
    icon: (
      <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
        <polyline points="22 4 12 14.01 9 11.01"/>
      </svg>
    ),
  },
};

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
const initials = (name: string) =>
  name.split(/[\s._-]+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2);

const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

/* ─── Small icon components ──────────────────────────────────────────────── */
const Spinner = () => (
  <svg className="animate-spin-slow" width="14" height="14" viewBox="0 0 24 24" fill="none">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity=".25"/>
    <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
  </svg>
);

/* ─── DDI Alert Badge ─────────────────────────────────────────────────────── */
const AlertCard = ({ alert }: { alert: InteractionAlert }) => {
  const cfg = SEVERITY[alert.severity] ?? SEVERITY.INFO;
  return (
    <div className={`alert ${cfg.cls}`}>
      <span className="text-lg leading-none mt-0.5 shrink-0">{cfg.icon}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="font-bold text-[12px] uppercase tracking-wide">{cfg.label}</span>
          <span className="font-medium text-[13px]">
            {alert.drug_a}{alert.drug_b ? ` + ${alert.drug_b}` : ''}
          </span>
        </div>
        {alert.mechanism    && <p className="text-[12.5px] opacity-90">{alert.mechanism}</p>}
        {alert.recommendation && <p className="text-[12px] mt-1 italic opacity-75">{alert.recommendation}</p>}
      </div>
    </div>
  );
};

/* ─── Live Rx Preview ─────────────────────────────────────────────────────── */
interface PreviewProps {
  patient: Patient | undefined;
  diagnosis: string;
  notes: string;
  items: PrescriptionItem[];
  prescription: Prescription | null;
  doctorName?: string;
  clinicName?: string;
  onDownload?: () => void;
  onPrint?: () => void;
  onWhatsApp?: () => void;
}

interface RxPreviewInnerProps extends PreviewProps {
  doctorProfile: DoctorProfile | null;
}

const RxPreview = ({
  patient, diagnosis, notes, items, prescription,
  doctorName = 'Doctor', clinicName = 'Clinic',
  onPrint, onWhatsApp, doctorProfile,
}: RxPreviewInnerProps) => {
  const isFinalized = prescription && !prescription.is_draft;
  return (
    <div className="rx-paper print:shadow-none print:border-0">
      {/* Header */}
      <div className="rx-header">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-bold text-[17px]">{clinicName}</p>
            <p className="text-blue-200 text-[13px] mt-0.5">Dr. {doctorName}</p>
            {doctorProfile?.mci_number && (
              <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 1 }}>
                MCI Reg: {doctorProfile.mci_number}
              </p>
            )}
          </div>
          <div className="text-right">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round">
                <path d="M9 3H5a2 2 0 0 0-2 2v4m6-6h10a2 2 0 0 1 2 2v4M9 3v18m0 0h10a2 2 0 0 0 2-2V9M9 21H5a2 2 0 0 1-2-2V9m0 0h18"/>
              </svg>
            </div>
          </div>
        </div>
        {isFinalized && (
          <div className="mt-3 pt-3 border-t border-white/20">
            <p className="text-blue-100 text-[12px]">Rx No. <span className="font-bold text-white">{prescription.prescription_number}</span></p>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="rx-body space-y-4">
        {/* Patient info */}
        <div className="flex items-center gap-3 p-3 rounded-xl" style={{ background: '#F8FAFC' }}>
          {patient ? (
            <>
              <div className="avatar avatar-sm">{initials(patient.name)}</div>
              <div>
                <p className="font-semibold text-[14px]" style={{ color: 'var(--text-primary)' }}>{patient.name}</p>
                <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
                  {patient.age} yrs · {patient.gender === 'M' ? 'Male' : patient.gender === 'F' ? 'Female' : 'Other'}
                  {patient.blood_group ? ` · ${patient.blood_group}` : ''}
                </p>
              </div>
            </>
          ) : (
            <p className="text-[13px]" style={{ color: 'var(--text-tertiary)' }}>No patient selected</p>
          )}
          <p className="text-[12px] ml-auto shrink-0" style={{ color: 'var(--text-tertiary)' }}>{today}</p>
        </div>

        {/* Allergies warning */}
        {patient?.allergies && patient.allergies.length > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-[12px]"
               style={{ background: 'var(--danger-light)', color: '#991B1B' }}>
            <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5" style={{ flexShrink: 0 }}>
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
            <span><strong>Allergies:</strong> {patient.allergies.join(', ')}</span>
          </div>
        )}

        {/* Diagnosis */}
        <div>
          <p className="rx-section-label">Diagnosis</p>
          <p className="text-[13.5px]" style={{ color: diagnosis ? 'var(--text-primary)' : 'var(--text-tertiary)' }}>
            {diagnosis || 'Not specified'}
          </p>
        </div>

        {/* Medicines */}
        <div>
          <p className="rx-section-label">Prescribed Medicines ({items.length})</p>
          {items.length === 0 ? (
            <p className="text-[13px]" style={{ color: 'var(--text-tertiary)' }}>No medicines added yet</p>
          ) : (
            <div>
              {items.map((item, i) => (
                <div key={item.id} className="rx-item">
                  <div className="flex items-start gap-2">
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5"
                      style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}
                    >
                      {i + 1}
                    </span>
                    <div>
                      <p className="font-semibold text-[13.5px]" style={{ color: 'var(--text-primary)' }}>
                        {item.medicine.name}
                      </p>
                      <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.dosage} · {item.frequency} · {item.duration}
                      </p>
                      {item.notes && <p className="text-[11.5px] mt-0.5 italic" style={{ color: 'var(--text-tertiary)' }}>{item.notes}</p>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Notes */}
        {notes && (
          <div>
            <p className="rx-section-label">Doctor's Notes</p>
            <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>{notes}</p>
          </div>
        )}

        {/* Valid until */}
        {isFinalized && prescription.valid_until && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-[12.5px]"
               style={{ background: 'var(--success-light)', color: '#065F46' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            Valid until <strong>{prescription.valid_until}</strong>
          </div>
        )}

        {/* Signature */}
        <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
          {doctorProfile?.signature ? (
            <img
              src={doctorProfile.signature}
              alt="Doctor signature"
              style={{ height: 48, maxWidth: 160, objectFit: 'contain', marginBottom: 4 }}
            />
          ) : (
            <div style={{
              width: 140, height: 48, borderBottom: '1.5px solid var(--text-primary)',
              marginBottom: 4,
            }} />
          )}
          <p style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {doctorProfile ? `Dr. ${doctorProfile.user?.username || doctorName}` : 'Authorised Signatory'}
          </p>
          {doctorProfile?.mci_number && (
            <p style={{ fontSize: 10.5, color: 'var(--text-tertiary)' }}>MCI: {doctorProfile.mci_number}</p>
          )}
        </div>

        {/* Share actions – finalized only */}
        {isFinalized && (
          <div className="flex gap-2 pt-2 no-print">
            {prescription.pdf_file && (
              <a
                href={prescription.pdf_file.startsWith('http') ? prescription.pdf_file : `${API_ORIGIN}${prescription.pdf_file}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary btn-sm flex-1"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                PDF
              </a>
            )}
            <button onClick={onPrint} className="btn btn-secondary btn-sm flex-1">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              Print
            </button>
            <button onClick={onWhatsApp} className="btn btn-success btn-sm flex-1">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"/></svg>
              WA
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ─── Builder Page ────────────────────────────────────────────────────────── */
const PrescriptionBuilder = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, doctorProfile: rawDoctorProfile } = useAuthStore();
  const doctorProfile = rawDoctorProfile as DoctorProfile | null;

  /* State */
  const [prescription, setPrescription]       = useState<Prescription | null>(null);
  const [patients, setPatients]               = useState<Patient[]>([]);
  const [templates, setTemplates]             = useState<PrescriptionTemplate[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState<number | ''>('');
  const [diagnosis, setDiagnosis]             = useState('');
  const [notes, setNotes]                     = useState('');
  const [items, setItems]                     = useState<PrescriptionItem[]>([]);

  const [medQuery, setMedQuery]               = useState('');
  const [medResults, setMedResults]           = useState<Medicine[]>([]);
  const [medHighlight, setMedHighlight]       = useState(0);
  const [newItem, setNewItem] = useState<{
    medicine: Medicine | null; dosage: string; frequency: string; duration: string; notes: string;
  }>({ medicine: null, dosage: '', frequency: '', duration: '', notes: '' });

  const [alerts, setAlerts]                   = useState<InteractionAlert[]>([]);
  const [checking, setChecking]               = useState(false);
  const [error, setError]                     = useState('');
  const [h1Alert, setH1Alert]                 = useState<{ medicines: string[] } | null>(null);
  const [savedAt, setSavedAt]                 = useState<Date | null>(null);
  const [saving, setSaving]                   = useState(false);
  const [mobileStep, setMobileStep]           = useState<'builder' | 'preview'>('builder');
  const [templateSearch, setTemplateSearch]   = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<PrescriptionTemplate | null>(null);
  const [editTemplate, setEditTemplate]       = useState<PrescriptionTemplate | null | undefined>(undefined);
  const [saveAsModalOpen, setSaveAsModalOpen] = useState(false);
  const [saveAsName, setSaveAsName]           = useState('');
  const [pendingTemplateId, setPendingTemplateId] = useState<number | null>(null);

  const debounceRef     = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autosaveRef     = useRef<ReturnType<typeof setTimeout> | null>(null);
  const durationRef     = useRef<HTMLInputElement>(null);
  const medSearchRef    = useRef<HTMLInputElement>(null);
  const dropdownRef     = useRef<HTMLDivElement>(null);

  const isFinalized = !!(prescription && !prescription.is_draft);
  const hasCritical = alerts.some(a => a.severity === 'CRITICAL');
  const selectedPatient = patients.find(p => p.id === selectedPatientId);

  /* Initial data load */
  useEffect(() => {
    api.get('/patients/').then(r => {
      const list = r.data.results ?? r.data;
      setPatients(list);
      /* Pre-select patient from query param */
      const preId = searchParams.get('patient');
      if (preId) setSelectedPatientId(Number(preId));
    });
    api.get('/prescriptions/templates/').then(r => setTemplates(r.data.results ?? r.data));
    /* Capture template param for auto-apply after patient selection */
    const tplId = searchParams.get('template');
    if (tplId && !id) setPendingTemplateId(Number(tplId));
  }, [searchParams, id]);

  /* Auto-apply template once patient is selected */
  useEffect(() => {
    if (!pendingTemplateId || !selectedPatientId || prescription) return;
    void handleApplyTemplate(pendingTemplateId).then(() => setPendingTemplateId(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingTemplateId, selectedPatientId]);

  /* Load existing prescription when editing */
  useEffect(() => {
    if (!id) return;
    api.get(`/prescriptions/${id}/`).then(r => {
      setPrescription(r.data);
      setSelectedPatientId(r.data.patient.id);
      setDiagnosis(r.data.diagnosis || '');
      setNotes(r.data.notes || '');
      setItems(r.data.items || []);
    });
  }, [id]);

  /* ── Action functions (declared before effects that reference them) ──────── */
  const ensureDraft = async (): Promise<Prescription> => {
    if (prescription) return prescription;
    if (!selectedPatientId) throw new Error('Select a patient first.');
    const r = await api.post('/prescriptions/', { patient_id: selectedPatientId, diagnosis, notes });
    setPrescription(r.data);
    navigate(`/prescriptions/${r.data.id}`, { replace: true });
    return r.data;
  };

  const handleSaveDraft = async (silent = false) => {
    if (!silent) setError('');
    setSaving(true);
    try {
      const cur = await ensureDraft();
      await api.patch(`/prescriptions/${cur.id}/`, { diagnosis, notes });
      setSavedAt(new Date());
      if (!silent) toast.success('Draft saved');
    } catch (err) {
      if (!silent) setError(extractErrorMessage(err, 'Failed to save draft.'));
    } finally {
      setSaving(false);
    }
  };

  const handleWhatsApp = () => {
    if (!prescription || !isFinalized) return;
    const url = `${window.location.origin}/verify/${prescription.prescription_number}`;
    const msg = `Prescription ${prescription.prescription_number}\nDoctor: ${doctorName}\nValid until: ${prescription.valid_until}\nVerify: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleDeleteTemplate = async (id: number) => {
    if (!confirm('Delete this template?')) return;
    try {
      await api.delete(`/prescriptions/templates/${id}/`);
      setTemplates(prev => prev.filter(t => t.id !== id));
      toast.success('Template deleted');
    } catch {
      toast.error('Failed to delete template');
    }
  };

  /* ── Effects ─────────────────────────────────────────────────────────────── */
  /* Medicine search – clear results in callback, not synchronously */
  useEffect(() => {
    const t = setTimeout(() => {
      if (!medQuery || newItem.medicine) {
        setMedResults([]);
        return;
      }
      api.get(`/medicines/?search=${encodeURIComponent(medQuery)}`)
        .then(r => { setMedResults(r.data.results ?? r.data); setMedHighlight(0); });
    }, 220);
    return () => clearTimeout(t);
  }, [medQuery, newItem.medicine]);

  /* DDI check – clear alerts inside the async callback */
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      if (items.length === 0) { setAlerts([]); return; }
      setChecking(true);
      try {
        const r = await api.post('/medicines/check-interactions/', {
          medicine_ids: items.map(i => i.medicine.id),
          patient_id: selectedPatientId || undefined,
        });
        setAlerts(r.data.alerts);
      } catch { /* non-fatal */ }
      finally { setChecking(false); }
    }, 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [items, selectedPatientId]);

  /* Auto-save */
  useEffect(() => {
    if (isFinalized || !selectedPatientId) return;
    if (autosaveRef.current) clearTimeout(autosaveRef.current);
    autosaveRef.current = setTimeout(() => { void handleSaveDraft(true); }, 10_000);
    return () => { if (autosaveRef.current) clearTimeout(autosaveRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diagnosis, notes]);

  /* Keyboard shortcuts */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); void handleSaveDraft(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'p') { e.preventDefault(); if (isFinalized) window.print(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'w') { if (isFinalized) { e.preventDefault(); handleWhatsApp(); } }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prescription, diagnosis, notes, isFinalized]);

  /* ── Remaining actions ──────────────────────────────────────────────────── */
  const handleAddItem = async () => {
    if (!newItem.medicine || !newItem.dosage || !newItem.frequency || !newItem.duration) {
      setError('Medicine, dosage, frequency and duration are required.');
      return;
    }
    setError('');
    try {
      const cur = await ensureDraft();
      const r = await api.post('/prescriptions/items/', {
        prescription: cur.id,
        medicine_id: newItem.medicine.id,
        dosage: newItem.dosage,
        frequency: newItem.frequency,
        duration: newItem.duration,
        notes: newItem.notes,
      });
      setItems(prev => [...prev, r.data]);
      setNewItem({ medicine: null, dosage: '', frequency: '', duration: '', notes: '' });
      setMedQuery('');
      setMedResults([]);
      medSearchRef.current?.focus();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to add medicine.'));
    }
  };

  const handleRemoveItem = async (itemId: number) => {
    try {
      await api.delete(`/prescriptions/items/${itemId}/`);
      setItems(prev => prev.filter(i => i.id !== itemId));
    } catch { setError('Failed to remove item.'); }
  };

  const handleFinalize = async (acknowledge = false, h1Acknowledged = false) => {
    setError('');
    try {
      const cur = await ensureDraft();
      if (items.length === 0) { setError('Add at least one medicine before finalizing.'); return; }
      const r = await api.patch(`/prescriptions/${cur.id}/`, {
        is_draft: false, ddi_override_acknowledged: acknowledge, h1_acknowledged: h1Acknowledged,
      });
      setPrescription(r.data);
      toast.success('Prescription finalized');
    } catch (err) {
      const axErr = err as { response?: { status: number; data?: { error?: { code?: string; details?: { alerts: InteractionAlert[]; h1_medicines?: string[] } } } } };
      if (axErr.response?.status === 409 && axErr.response.data?.error?.code === 'DDI_ACKNOWLEDGEMENT_REQUIRED') {
        setAlerts(axErr.response.data!.error!.details!.alerts);
        setError('Critical drug interaction alerts must be acknowledged before finalizing.');
      } else if (axErr.response?.status === 409 && axErr.response.data?.error?.code === 'H1_ACKNOWLEDGEMENT_REQUIRED') {
        const h1Meds: string[] = (axErr.response?.data as { error?: { details?: { h1_medicines?: string[] } } })?.error?.details?.h1_medicines ?? [];
        setH1Alert({ medicines: h1Meds });
      } else {
        setError(extractErrorMessage(err, 'Failed to finalize.'));
      }
    }
  };

  const handleApplyTemplate = async (templateId: number) => {
    if (!selectedPatientId) { setError('Select a patient before applying a template.'); return; }
    if (prescription)       { setError('Templates can only be applied to a new prescription.'); return; }
    try {
      const r = await api.post(`/prescriptions/templates/${templateId}/apply/`, { patient_id: selectedPatientId });
      setPrescription(r.data);
      setDiagnosis(r.data.diagnosis || '');
      setItems(r.data.items || []);
      (r.data.warnings as string[] || []).forEach((w) => toast(w));
      navigate(`/prescriptions/${r.data.id}`, { replace: true });
      toast.success('Template applied');
    } catch (err) { setError(extractErrorMessage(err, 'Failed to apply template.')); }
  };

  const handleSaveAsTemplate = async () => {
    if (!prescription || !saveAsName.trim()) return;
    try {
      await api.post(`/prescriptions/${prescription.id}/save-as-template/`, { name: saveAsName.trim() });
      toast.success('Saved as template');
      setSaveAsModalOpen(false);
      setSaveAsName('');
      const r = await api.get('/prescriptions/templates/');
      setTemplates(r.data.results ?? r.data);
    } catch (err) { toast.error(extractErrorMessage(err, 'Failed to save template.')); }
  };

  const selectMedicine = (m: Medicine) => {
    setNewItem(prev => ({
      ...prev,
      medicine: m,
      dosage:    prev.dosage,
      frequency: prev.frequency,
      duration:  prev.duration,
    }));
    setMedResults([]);
    setMedQuery('');
    setTimeout(() => durationRef.current?.focus(), 80);
  };

  const handleMedKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (medResults.length === 0) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setMedHighlight(h => Math.min(h + 1, medResults.length - 1)); }
    if (e.key === 'ArrowUp')   { e.preventDefault(); setMedHighlight(h => Math.max(h - 1, 0)); }
    if (e.key === 'Enter')     { e.preventDefault(); if (medResults[medHighlight]) selectMedicine(medResults[medHighlight]); }
    if (e.key === 'Escape')    { setMedResults([]); }
  };

  /* ── Render ─────────────────────────────────────────────────────────────── */
  const doctorName = user?.username ?? 'Doctor';

  return (
    <div className="animate-fadeIn space-y-4">
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-bold text-[22px]" style={{ color: 'var(--text-primary)' }}>
            {isFinalized ? `Rx ${prescription!.prescription_number}` : id ? 'Edit Prescription' : 'New Prescription'}
          </h1>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {isFinalized
              ? `Finalized · Valid until ${prescription!.valid_until}`
              : savedAt
                ? `Draft · Auto-saved ${savedAt.toLocaleTimeString()}`
                : 'Draft · Unsaved'}
          </p>
        </div>

        {/* Keyboard hint */}
        <div className="hidden md:flex items-center gap-3 text-[12px]" style={{ color: 'var(--text-tertiary)' }}>
          <span><kbd className="font-mono">⌘S</kbd> Save</span>
          {isFinalized && <><span><kbd className="font-mono">⌘P</kbd> Print</span><span><kbd className="font-mono">⌘W</kbd> WhatsApp</span></>}
        </div>
      </div>

      {/* Mobile tab switcher */}
      <div className="flex lg:hidden gap-2 no-print">
        {(['builder', 'preview'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setMobileStep(tab)}
            className="btn flex-1 capitalize"
            style={{
              background: mobileStep === tab ? 'var(--primary)' : '#fff',
              color: mobileStep === tab ? '#fff' : 'var(--text-secondary)',
              border: `1.5px solid ${mobileStep === tab ? 'var(--primary)' : 'var(--border)'}`,
            }}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* 3-panel layout */}
      <div className="flex gap-5 items-start">

        {/* ── LEFT PANEL: Patient + Templates ─────────────────────────────── */}
        <div
          className={`w-72 shrink-0 space-y-4 no-print ${mobileStep === 'builder' ? 'block' : 'hidden'} lg:block`}
        >
          {/* Patient selector */}
          <div className="card p-4 space-y-3">
            <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Patient</p>
            <select
              value={selectedPatientId}
              onChange={e => setSelectedPatientId(Number(e.target.value))}
              disabled={!!prescription}
              className="input-field select-field text-[13px]"
            >
              <option value="">Select a patient…</option>
              {patients.map(p => (
                <option key={p.id} value={p.id}>{p.name} · {p.age}y · {p.gender}</option>
              ))}
            </select>

            {/* Patient mini-card */}
            <AnimatePresence>
              {selectedPatient && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 8 }}
                  className="p-3 rounded-xl space-y-2"
                  style={{ background: 'var(--info-light)' }}
                >
                  <div className="flex items-center gap-2">
                    <div className="avatar avatar-xs">{initials(selectedPatient.name)}</div>
                    <div>
                      <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>{selectedPatient.name}</p>
                      <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {selectedPatient.age} yrs · {selectedPatient.gender === 'M' ? '♂' : '♀'}
                        {selectedPatient.blood_group && ` · ${selectedPatient.blood_group}`}
                      </p>
                    </div>
                  </div>
                  {selectedPatient.allergies?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {selectedPatient.allergies.map(a => (
                        <span key={a} className="badge badge-danger text-[10px]">⚠ {a}</span>
                      ))}
                    </div>
                  )}
                  {selectedPatient.chronic_conditions?.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {selectedPatient.chronic_conditions.map(c => (
                        <span key={c} className="badge badge-warning text-[10px]">{c}</span>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Templates */}
          {templates.length > 0 && (
            <div className="card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Templates</p>
              </div>
              {/* Sidebar search */}
              {templates.length > 3 && (
                <input
                  value={templateSearch}
                  onChange={e => setTemplateSearch(e.target.value)}
                  placeholder="Filter templates…"
                  className="input-field text-[12px]"
                  style={{ padding: '5px 10px' }}
                />
              )}
              <div className="space-y-1">
                {templates
                  .filter(t => !templateSearch || t.name.toLowerCase().includes(templateSearch.toLowerCase()))
                  .map(t => (
                    <div key={t.id} className="flex items-center gap-1">
                      <button
                        onClick={() => setPreviewTemplate(t)}
                        className="flex-1 text-left px-3 py-2 rounded-xl text-[13px] transition-colors hover:bg-gray-50"
                        style={{ color: 'var(--text-primary)' }}
                        title={`Preview "${t.name}"`}
                      >
                        <span className="font-medium">{t.name}</span>
                        <span className="text-[11px] ml-1" style={{ color: 'var(--text-tertiary)' }}>
                          {t.items.length}med · {t.usage_count}×
                        </span>
                      </button>
                      <button
                        onClick={() => handleDeleteTemplate(t.id)}
                        style={{ color: 'var(--danger)', padding: 4, background: 'none', border: 'none', cursor: 'pointer' }}
                        title="Delete template"
                      >
                        <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <polyline points="3 6 5 6 21 6"/>
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                          <path d="M10 11v6m4-6v6"/>
                          <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                        </svg>
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>

        {/* ── CENTER PANEL: Builder ────────────────────────────────────────── */}
        <div
          className={`flex-1 min-w-0 space-y-4 no-print ${mobileStep === 'builder' ? 'block' : 'hidden'} lg:block`}
        >
          {/* Error banner */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-[13px]"
                     style={{ background: 'var(--danger-light)', color: '#991B1B' }}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0">
                    <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  {error}
                  <button onClick={() => setError('')} className="ml-auto shrink-0" style={{ color: '#991B1B' }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* H1 Schedule acknowledgement banner */}
          {h1Alert && (
            <div className="alert alert-critical" style={{ marginBottom: 16 }}>
              <div className="flex items-start gap-3">
                <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" style={{ flexShrink: 0, marginTop: 1 }}>
                  <path d="M12 9v4m0 4h.01"/>
                  <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                </svg>
                <div className="flex-1">
                  <p style={{ fontSize: 13.5, fontWeight: 700, marginBottom: 4 }}>
                    Schedule H1 Controlled Substances
                  </p>
                  <p style={{ fontSize: 12.5, marginBottom: 8 }}>
                    This prescription contains Schedule H1 medicines that require prescriber acknowledgement: {h1Alert.medicines.join(', ')}.
                    By clicking "Acknowledge and Finalize" you confirm compliance with the Drugs and Cosmetics Act.
                  </p>
                  <div className="flex gap-2">
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={() => {
                        setH1Alert(null);
                        void handleFinalize(false, true);
                      }}
                    >
                      Acknowledge and Finalize
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setH1Alert(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Diagnosis */}
          <div className="card p-5 space-y-3">
            <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Diagnosis</p>
            <textarea
              value={diagnosis}
              onChange={e => setDiagnosis(e.target.value)}
              onBlur={() => !isFinalized && handleSaveDraft(true)}
              disabled={isFinalized}
              placeholder="e.g. Acute upper respiratory tract infection"
              className="input-field"
              rows={2}
            />
            <div>
              <p className="text-[12px] font-semibold uppercase tracking-widest mb-2" style={{ color: 'var(--text-tertiary)' }}>
                Doctor's Notes
              </p>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                onBlur={() => !isFinalized && handleSaveDraft(true)}
                disabled={isFinalized}
                placeholder="Additional instructions, follow-up schedule…"
                className="input-field"
                rows={2}
              />
            </div>
          </div>

          {/* Medicine Search + Add */}
          {!isFinalized && (
            <div className="card p-5 space-y-4">
              <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Add Medicine</p>

              {/* Search field */}
              <div className="relative">
                {newItem.medicine ? (
                  <div
                    className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border"
                    style={{ background: 'var(--info-light)', borderColor: 'var(--primary)', boxShadow: 'var(--shadow-glow)' }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/></svg>
                    <span className="text-[13.5px] font-semibold flex-1" style={{ color: 'var(--primary)' }}>
                      {newItem.medicine.name}
                    </span>
                    <button
                      onClick={() => { setNewItem(p => ({ ...p, medicine: null })); setMedQuery(''); setTimeout(() => medSearchRef.current?.focus(), 50); }}
                      style={{ color: 'var(--primary)' }}
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                  </div>
                ) : (
                  <div className="search-bar" style={{ background: '#F9FAFB' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>
                      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                    </svg>
                    <input
                      ref={medSearchRef}
                      value={medQuery}
                      onChange={e => setMedQuery(e.target.value)}
                      onKeyDown={handleMedKeyDown}
                      placeholder="Search medicines… (type to find)"
                    />
                    {medQuery && (
                      <button onClick={() => setMedQuery('')} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }}>
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    )}
                  </div>
                )}

                {/* Dropdown */}
                <AnimatePresence>
                  {medResults.length > 0 && !newItem.medicine && (
                    <motion.div
                      ref={dropdownRef}
                      key="dropdown"
                      initial={{ opacity: 0, y: -4, scale: .98 }}
                      animate={{ opacity: 1, y: 0,  scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: .98 }}
                      transition={{ duration: .13 }}
                      className="med-dropdown"
                    >
                      <div className="px-3 py-2 border-b flex items-center gap-2 text-[11.5px]"
                           style={{ color: 'var(--text-tertiary)', borderColor: 'var(--border)' }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="18 15 12 9 6 15"/></svg>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
                        navigate · Enter to select
                      </div>
                      {medResults.map((m, i) => (
                        <div
                          key={m.id}
                          className={`med-item ${i === medHighlight ? 'highlighted' : ''}`}
                          onMouseEnter={() => setMedHighlight(i)}
                          onClick={() => selectMedicine(m)}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-[13.5px] font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                              {m.name}
                            </p>
                            {(m.manufacturer_name || m.type) && (
                              <p className="text-[11.5px] mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>
                                {[m.type, m.manufacturer_name].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {m.is_discontinued && <span className="badge badge-gray text-[10px]">Discontinued</span>}
                          </div>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Dosage fields */}
              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    { label: 'Dosage',    key: 'dosage'    as const, placeholder: '500mg',  ref: null },
                    { label: 'Frequency', key: 'frequency' as const, placeholder: 'TDS',    ref: null },
                    { label: 'Duration',  key: 'duration'  as const, placeholder: '5 days', ref: durationRef },
                  ] as Array<{ label: string; key: 'dosage' | 'frequency' | 'duration'; placeholder: string; ref: React.RefObject<HTMLInputElement | null> | null }>
                ).map(f => (
                  <div key={f.key}>
                    <label className="block text-[12px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>{f.label}</label>
                    <input
                      ref={f.ref}
                      value={newItem[f.key]}
                      onChange={e => setNewItem(p => ({ ...p, [f.key]: e.target.value }))}
                      onKeyDown={f.key === 'duration' ? e => e.key === 'Enter' && (e.preventDefault(), handleAddItem()) : undefined}
                      placeholder={f.placeholder}
                      className="input-field text-[13px]"
                    />
                  </div>
                ))}
              </div>

              <button onClick={handleAddItem} className="btn btn-primary w-full">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Add Medicine
                <span className="text-[11px] opacity-70 ml-1">Enter ↵</span>
              </button>
            </div>
          )}

          {/* Medicine list */}
          <div className="card overflow-hidden">
            <div className="px-5 py-3.5 border-b flex items-center justify-between" style={{ borderColor: 'var(--border)' }}>
              <p className="text-[13.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                Medicines <span className="badge badge-info ml-2">{items.length}</span>
              </p>
            </div>
            {items.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <p className="text-[13px]" style={{ color: 'var(--text-tertiary)' }}>No medicines added yet</p>
              </div>
            ) : (
              <div className="divide-y">
                <AnimatePresence>
                  {items.map((item, i) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 8, height: 0 }}
                      transition={{ duration: .18 }}
                      className="flex items-start gap-3 px-5 py-3.5 group"
                    >
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5"
                        style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}
                      >
                        {i + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-[14px] font-medium" style={{ color: 'var(--text-primary)' }}>
                          {item.medicine.name}
                        </p>
                        <p className="text-[12.5px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {item.dosage} · {item.frequency} · {item.duration}
                        </p>
                      </div>
                      {!isFinalized && (
                        <button
                          onClick={() => handleRemoveItem(item.id)}
                          className="btn btn-ghost btn-icon btn-sm opacity-0 group-hover:opacity-100 transition-opacity"
                          style={{ color: 'var(--danger)' }}
                          title="Remove (Del)"
                        >
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                          </svg>
                        </button>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          {/* DDI Alerts */}
          <AnimatePresence>
            {(alerts.length > 0 || checking) && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="card p-4 space-y-2"
              >
                <div className="flex items-center gap-2 mb-2">
                  <p className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>Safety Alerts</p>
                  {checking && <Spinner />}
                  {hasCritical && <span className="badge badge-danger text-[11px]">Critical</span>}
                </div>
                {alerts.map((a, i) => <AlertCard key={i} alert={a} />)}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Action buttons */}
          {!isFinalized ? (
            <div className="flex flex-wrap gap-3 pb-4">
              <button
                onClick={() => handleSaveDraft()}
                disabled={saving}
                className="btn btn-secondary"
              >
                {saving ? <><Spinner /> Saving…</> : (
                  <><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg> Save Draft</>
                )}
              </button>
              <button onClick={() => handleFinalize(false)} className="btn btn-primary">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                Finalize Prescription
              </button>
              {hasCritical && (
                <button onClick={() => handleFinalize(true)} className="btn btn-danger">
                  Override & Finalize Anyway
                </button>
              )}
              {prescription && (
                <button onClick={() => { setSaveAsName(''); setSaveAsModalOpen(true); }} className="btn btn-ghost">
                  Save as Template
                </button>
              )}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="card p-5"
              style={{ border: '1.5px solid rgba(16,185,129,.25)', background: 'var(--success-light)' }}
            >
              <div className="flex items-center gap-2 mb-3">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#065F46" strokeWidth="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                <p className="font-bold text-[15px]" style={{ color: '#065F46' }}>
                  Finalized · {prescription.prescription_number}
                </p>
              </div>
              <p className="text-[13px] mb-3" style={{ color: '#047857' }}>
                Valid until {prescription.valid_until}
              </p>
              <div className="flex gap-2 flex-wrap">
                {prescription.pdf_file && (
                  <a
                    href={prescription.pdf_file.startsWith('http') ? prescription.pdf_file : `${API_ORIGIN}${prescription.pdf_file}`}
                    target="_blank" rel="noreferrer"
                    className="btn btn-primary btn-sm"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                    Download PDF
                  </a>
                )}
                <button onClick={() => window.print()} className="btn btn-secondary btn-sm">
                  Print <span className="text-[11px] opacity-60 ml-1">⌘P</span>
                </button>
                <button onClick={handleWhatsApp} className="btn btn-success btn-sm">
                  WhatsApp <span className="text-[11px] opacity-60 ml-1">⌘W</span>
                </button>
                {prescription && (
                  <button onClick={handleSaveAsTemplate} className="btn btn-ghost btn-sm">
                    Save as Template
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </div>

        {/* ── RIGHT PANEL: Live Preview ────────────────────────────────────── */}
        <div
          className={`w-80 shrink-0 lg:sticky lg:top-20 ${mobileStep === 'preview' ? 'block' : 'hidden'} lg:block print:block print:w-full`}
        >
          <div className="mb-3 flex items-center gap-2 no-print">
            <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
            <p className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>Live Preview</p>
          </div>
          <RxPreview
            patient={selectedPatient}
            diagnosis={diagnosis}
            notes={notes}
            items={items}
            prescription={prescription}
            doctorName={doctorName}
            clinicName={doctorProfile?.clinic?.name ?? 'Clinic'}
            onPrint={() => window.print()}
            onWhatsApp={handleWhatsApp}
            doctorProfile={doctorProfile}
          />
        </div>
      </div>

      {/* Template preview modal */}
      {previewTemplate && (
        <TemplatePreviewModal
          template={previewTemplate}
          onClose={() => setPreviewTemplate(null)}
          onEdit={t => { setPreviewTemplate(null); setEditTemplate(t); }}
        />
      )}

      {/* Template edit modal (from sidebar edit shortcut) */}
      {editTemplate !== undefined && (
        <TemplateEditModal
          template={editTemplate}
          onClose={() => setEditTemplate(undefined)}
          onSaved={saved => {
            setTemplates(prev => {
              const idx = prev.findIndex(t => t.id === saved.id);
              if (idx >= 0) { const next = [...prev]; next[idx] = saved; return next; }
              return [saved, ...prev];
            });
            setEditTemplate(undefined);
          }}
        />
      )}

      {/* Save-as-template modal */}
      {saveAsModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.5)' }}
          onClick={() => setSaveAsModalOpen(false)}
        >
          <div
            className="card p-5 w-full max-w-sm space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <h2 className="font-bold text-[16px]" style={{ color: 'var(--text-primary)' }}>Save as Template</h2>
            <input
              value={saveAsName}
              onChange={e => setSaveAsName(e.target.value)}
              placeholder="Template name…"
              className="input-field"
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter') void handleSaveAsTemplate(); if (e.key === 'Escape') setSaveAsModalOpen(false); }}
            />
            <div className="flex gap-2 justify-end">
              <button onClick={() => setSaveAsModalOpen(false)} className="btn btn-ghost">Cancel</button>
              <button onClick={() => void handleSaveAsTemplate()} className="btn btn-primary" disabled={!saveAsName.trim()}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


export default PrescriptionBuilder;
