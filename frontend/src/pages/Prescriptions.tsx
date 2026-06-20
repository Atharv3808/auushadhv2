import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api, { API_ORIGIN, extractErrorMessage } from '../services/api';
import type { Prescription, Patient } from '../types';

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const validityBadge = (p: Prescription) => {
  if (p.is_draft || !p.valid_until) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(p.valid_until);
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / 86400000);
  if (diffDays < 0) return <span className="badge badge-danger text-[10px]">Expired</span>;
  if (diffDays <= 7) return <span className="badge badge-warning text-[10px]">Expiring Soon</span>;
  return null;
};

type StatusFilter = '' | 'draft' | 'finalized';

/* ─── Skeleton ────────────────────────────────────────────────────────────── */
const TableSkeleton = () => (
  <div className="animate-fadeIn space-y-5">
    <div className="flex items-center justify-between">
      <div className="skeleton h-7 w-44 rounded-lg" />
      <div className="skeleton h-9 w-40 rounded-xl" />
    </div>
    <div className="flex gap-3">
      <div className="skeleton h-10 flex-1 max-w-sm rounded-xl" />
      <div className="skeleton h-10 w-28 rounded-xl" />
    </div>
    <div className="card overflow-hidden">
      <div className="skeleton h-11 w-full rounded-none" />
      {[...Array(6)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="skeleton h-4 w-28 rounded" />
          <div className="skeleton h-4 w-32 rounded" />
          <div className="skeleton h-4 w-24 rounded" />
          <div className="skeleton h-6 w-20 rounded-full ml-auto" />
        </div>
      ))}
    </div>
  </div>
);

/* ─── Empty State ─────────────────────────────────────────────────────────── */
const EmptyState = ({ filtered, onClear, onNew }: { filtered: boolean; onClear: () => void; onNew: () => void }) => (
  <div className="flex flex-col items-center justify-center py-20 text-center">
    <div className="w-20 h-20 rounded-3xl flex items-center justify-center mb-5"
         style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}>
      {filtered ? (
        <svg width="36" height="36" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.4">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
      ) : (
        <svg width="36" height="36" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.4">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
          <polyline points="14 2 14 8 20 8"/>
          <line x1="16" y1="13" x2="8" y2="13"/>
        </svg>
      )}
    </div>
    <h3 className="font-bold text-[18px] mb-2" style={{ color: 'var(--text-primary)' }}>
      {filtered ? 'No results found' : 'No prescriptions yet'}
    </h3>
    <p className="text-[14px] max-w-xs" style={{ color: 'var(--text-secondary)' }}>
      {filtered
        ? "Try adjusting your search or filters."
        : 'Write your first prescription to get started.'}
    </p>
    {filtered ? (
      <button onClick={onClear} className="btn btn-secondary mt-5">Clear filters</button>
    ) : (
      <button onClick={onNew} className="btn btn-primary mt-5">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
        New Prescription
      </button>
    )}
  </div>
);

/* ─── Detail Modal ────────────────────────────────────────────────────────── */
const DetailModal = ({ p, onClose, onReuse }: { p: Prescription | null; onClose: () => void; onReuse: (id: number) => void }) => {
  if (!p) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.5)' }} onClick={onClose}>
      <motion.div
        initial={{ opacity: 0, scale: .96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: .96 }}
        transition={{ duration: .18 }}
        className="card w-full max-w-lg overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <div>
            <p className="font-bold text-[16px]" style={{ color: 'var(--text-primary)' }}>
              {p.prescription_number ?? 'Draft Prescription'}
            </p>
            <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
              {p.patient?.name} · {formatDate(p.created_at)}
            </p>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4 max-h-[60vh] overflow-y-auto">
          {p.diagnosis && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest mb-1" style={{ color: 'var(--text-tertiary)' }}>Diagnosis</p>
              <p className="text-[13px]" style={{ color: 'var(--text-primary)' }}>{p.diagnosis}</p>
            </div>
          )}

          {/* Medicines */}
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest mb-2" style={{ color: 'var(--text-tertiary)' }}>Medicines ({p.items?.length ?? 0})</p>
            <div className="space-y-1.5">
              {(p.items ?? []).map(item => (
                <div key={item.id} className="flex items-start gap-2 p-2.5 rounded-xl text-[13px]" style={{ background: 'var(--bg)', border: '1px solid var(--border)' }}>
                  <div className="flex-1">
                    <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>{item.medicine?.name ?? 'Unknown'}</p>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      {[item.dosage, item.frequency, item.duration].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
              ))}
              {(!p.items || p.items.length === 0) && (
                <p className="text-[13px]" style={{ color: 'var(--text-tertiary)' }}>No medicines added.</p>
              )}
            </div>
          </div>

          {/* DDI alerts */}
          {p.ddi_alerts?.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest mb-2" style={{ color: 'var(--text-tertiary)' }}>Drug Interactions</p>
              <div className="space-y-1.5">
                {p.ddi_alerts.map((a, i) => (
                  <div key={i} className="flex items-start gap-2 p-2.5 rounded-xl text-[12px]"
                    style={{ background: a.severity === 'CRITICAL' ? 'var(--danger-light)' : 'var(--warning-light)', color: a.severity === 'CRITICAL' ? '#991B1B' : '#92400E' }}>
                    ⚠ {a.mechanism ?? `${a.drug_a}${a.drug_b ? ` + ${a.drug_b}` : ''}`}
                  </div>
                ))}
              </div>
            </div>
          )}

          {p.valid_until && (
            <p className="text-[12px]" style={{ color: 'var(--text-secondary)' }}>
              Valid until: {formatDate(p.valid_until)}
              {' '}{validityBadge(p)}
            </p>
          )}

          {p.notes && (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest mb-1" style={{ color: 'var(--text-tertiary)' }}>Notes</p>
              <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>{p.notes}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t flex items-center gap-2 justify-end" style={{ borderColor: 'var(--border)' }}>
          {p.pdf_file && (
            <a
              href={p.pdf_file.startsWith('http') ? p.pdf_file : `${API_ORIGIN}${p.pdf_file}`}
              target="_blank" rel="noreferrer"
              className="btn btn-ghost btn-sm flex items-center gap-1.5"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              Download PDF
            </a>
          )}
          {!p.is_draft && (
            <button onClick={() => { onReuse(p.id); onClose(); }} className="btn btn-primary btn-sm flex items-center gap-1.5">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.87"/>
              </svg>
              Reuse
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};

/* ─── Page ────────────────────────────────────────────────────────────────── */
const Prescriptions = () => {
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('');
  const [dateFrom, setDateFrom]   = useState('');
  const [dateTo, setDateTo]       = useState('');
  const [patientId, setPatientId] = useState('');
  const [patients, setPatients]   = useState<Patient[]>([]);
  const [nextUrl, setNextUrl]     = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [detailRx, setDetailRx]   = useState<Prescription | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/patients/').then(r => setPatients(r.data.results ?? r.data)).catch(() => {});
  }, []);

  const buildParams = useCallback(() => {
    const params: Record<string, string> = {};
    if (search)       params.search    = search;
    if (statusFilter) params.is_draft  = statusFilter === 'draft' ? 'true' : 'false';
    if (dateFrom)     params.date_from = dateFrom;
    if (dateTo)       params.date_to   = dateTo;
    if (patientId)    params.patient_id = patientId;
    return params;
  }, [search, statusFilter, dateFrom, dateTo, patientId]);

  const fetchPrescriptions = useCallback(async () => {
    try {
      const res = await api.get('/prescriptions/', { params: buildParams() });
      setPrescriptions(res.data.results ?? res.data);
      setNextUrl(res.data.next ?? null);
    } catch {
      toast.error('Failed to load prescriptions');
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    const t = setTimeout(() => { void fetchPrescriptions(); }, 240);
    return () => clearTimeout(t);
  }, [fetchPrescriptions]);

  const handleLoadMore = async () => {
    if (!nextUrl) return;
    setLoadingMore(true);
    try {
      const res = await api.get(nextUrl);
      setPrescriptions(prev => [...prev, ...(res.data.results ?? res.data)]);
      setNextUrl(res.data.next ?? null);
    } catch {
      toast.error('Failed to load more');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleReuse = async (id: number) => {
    try {
      const res = await api.post(`/prescriptions/${id}/reuse/`);
      (res.data.warnings || []).forEach((w: string) => toast(w));
      toast.success('New draft created from this prescription');
      navigate(`/prescriptions/${res.data.id}`);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to reuse prescription.'));
    }
  };

  const clearFilters = () => { setSearch(''); setStatusFilter(''); setDateFrom(''); setDateTo(''); setPatientId(''); };
  const isFiltered = !!(search || statusFilter || dateFrom || dateTo || patientId);

  if (loading) return <TableSkeleton />;

  const draftCount  = prescriptions.filter(p => p.is_draft).length;
  const finalCount  = prescriptions.filter(p => !p.is_draft).length;

  return (
    <div className="space-y-5 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-bold text-[22px]" style={{ color: 'var(--text-primary)' }}>Prescriptions</h1>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {finalCount} finalized · {draftCount} draft{draftCount !== 1 ? 's' : ''}
          </p>
        </div>
        <button onClick={() => navigate('/prescriptions/new')} className="btn btn-primary">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          New Prescription
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-end">
        {/* Search */}
        <div className="flex-1 min-w-[200px]">
          <label className="text-[11px] font-semibold uppercase tracking-widest block mb-1" style={{ color: 'var(--text-tertiary)' }}>Search</label>
          <div className="search-bar">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                 style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Patient, Rx number…" />
          </div>
        </div>

        {/* Status chips */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest block mb-1" style={{ color: 'var(--text-tertiary)' }}>Status</label>
          <div className="flex items-center gap-1.5">
            {([['', 'All'], ['finalized', 'Finalized'], ['draft', 'Drafts']] as [StatusFilter, string][]).map(([val, label]) => (
              <button key={val} onClick={() => setStatusFilter(val)} className="btn btn-sm"
                style={{
                  background: statusFilter === val ? 'var(--primary)' : '#fff',
                  color: statusFilter === val ? '#fff' : 'var(--text-secondary)',
                  border: `1.5px solid ${statusFilter === val ? 'var(--primary)' : 'var(--border)'}`,
                }}>
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Patient */}
        <div style={{ minWidth: 160 }}>
          <label className="text-[11px] font-semibold uppercase tracking-widest block mb-1" style={{ color: 'var(--text-tertiary)' }}>Patient</label>
          <select value={patientId} onChange={e => setPatientId(e.target.value)} className="input-field select-field text-[13px]">
            <option value="">All patients</option>
            {patients.map(p => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
          </select>
        </div>

        {/* Date range */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest block mb-1" style={{ color: 'var(--text-tertiary)' }}>From</label>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="input-field text-[13px]" style={{ width: 140 }} />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest block mb-1" style={{ color: 'var(--text-tertiary)' }}>To</label>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="input-field text-[13px]" style={{ width: 140 }} />
        </div>

        {isFiltered && (
          <button onClick={clearFilters} className="btn btn-ghost btn-sm self-end">Clear</button>
        )}
      </div>

      {/* Table card */}
      <motion.div layout className="card overflow-hidden">
        {prescriptions.length === 0 ? (
          <EmptyState filtered={isFiltered} onClear={clearFilters} onNew={() => navigate('/prescriptions/new')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Rx Number</th>
                  <th>Patient</th>
                  <th>Date</th>
                  <th>Medicines</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence>
                  {prescriptions.map((p, i) => (
                    <motion.tr
                      key={p.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, transition: { delay: i * 0.03 } }}
                      exit={{ opacity: 0 }}
                      className="cursor-pointer"
                      onClick={() => p.is_draft ? navigate(`/prescriptions/${p.id}`) : setDetailRx(p)}
                    >
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                            style={{ background: p.is_draft ? 'var(--warning-light)' : 'var(--success-light)' }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"
                                 stroke={p.is_draft ? '#B45309' : '#065F46'} strokeWidth="2">
                              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                              <polyline points="14 2 14 8 20 8"/>
                              <line x1="16" y1="13" x2="8" y2="13"/>
                            </svg>
                          </div>
                          <span className="font-semibold text-[13.5px]" style={{ color: 'var(--text-primary)' }}>
                            {p.prescription_number ?? (
                              <span className="italic font-normal" style={{ color: 'var(--text-tertiary)' }}>Draft</span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td><span style={{ color: 'var(--text-primary)' }}>{p.patient?.name ?? '—'}</span></td>
                      <td><span style={{ color: 'var(--text-secondary)' }}>{formatDate(p.created_at)}</span></td>
                      <td>
                        <span className="badge badge-info">
                          {p.items?.length ?? 0} drug{(p.items?.length ?? 0) !== 1 ? 's' : ''}
                        </span>
                      </td>
                      <td>
                        <div className="flex items-center gap-1.5">
                          <span className={`badge ${p.is_draft ? 'badge-warning' : 'badge-success'}`}>
                            {p.is_draft ? 'Draft' : 'Finalized'}
                          </span>
                          {validityBadge(p)}
                        </div>
                      </td>
                      <td onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-2">
                          {p.pdf_file && (
                            <a href={p.pdf_file.startsWith('http') ? p.pdf_file : `${API_ORIGIN}${p.pdf_file}`}
                              target="_blank" rel="noreferrer"
                              className="btn btn-ghost btn-sm flex items-center gap-1.5">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                              </svg>
                              PDF
                            </a>
                          )}
                          {!p.is_draft && (
                            <button onClick={() => handleReuse(p.id)} className="btn btn-ghost btn-sm flex items-center gap-1.5">
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.87"/>
                              </svg>
                              Reuse
                            </button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {nextUrl && (
        <div className="flex justify-center py-4">
          <button className="btn btn-secondary" onClick={handleLoadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading...' : 'Load more prescriptions'}
          </button>
        </div>
      )}

      {/* Detail modal */}
      <AnimatePresence>
        {detailRx && <DetailModal p={detailRx} onClose={() => setDetailRx(null)} onReuse={handleReuse} />}
      </AnimatePresence>
    </div>
  );
};

export default Prescriptions;
