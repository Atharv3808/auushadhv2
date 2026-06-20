import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api, { extractErrorMessage } from '../services/api';
import type { Medicine, PaginatedResponse } from '../types';

/* ─── Types ───────────────────────────────────────────────────────────────── */

type SortField = 'name' | 'price' | 'manufacturer_name' | 'type' | 'created_at';
type SortDir   = 'asc' | 'desc';
type StatusFilter = '' | 'active' | 'discontinued';

interface Stats { total: number; active: number; discontinued: number }

const PAGE_SIZES = [25, 50, 100, 200] as const;

/* ─── useDebounce ─────────────────────────────────────────────────────────── */

function useDebounce<T>(value: T, delay: number): T {
  const [dv, setDv] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDv(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return dv;
}

/* ─── SortIcon ────────────────────────────────────────────────────────────── */

const SortIcon = ({ field, active, dir }: { field: string; active: string; dir: SortDir }) =>
  field !== active ? (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ opacity: .3 }}>
      <path d="M7 10l5-5 5 5M7 14l5 5 5-5"/>
    </svg>
  ) : dir === 'asc' ? (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M12 19V5M5 12l7-7 7 7"/>
    </svg>
  ) : (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M12 5v14M5 12l7 7 7-7"/>
    </svg>
  );

/* ─── SortTh ──────────────────────────────────────────────────────────────── */

const SortTh = ({ field, label, active, dir, onSort }: {
  field: SortField; label: string; active: SortField; dir: SortDir; onSort: (f: SortField) => void;
}) => (
  <th>
    <button
      onClick={() => onSort(field)}
      style={{ color: 'inherit', fontWeight: 'inherit', fontSize: 'inherit', letterSpacing: 'inherit', textTransform: 'inherit' as const }}
    >
      {label} <SortIcon field={field} active={active} dir={dir} />
    </button>
  </th>
);

/* ─── TableSkeleton ───────────────────────────────────────────────────────── */

const TableSkeleton = ({ rows }: { rows: number }) => (
  <>
    {Array.from({ length: Math.min(rows, 12) }).map((_, i) => (
      <tr key={i}>
        <td style={{ padding: '14px 12px', textAlign: 'center' }}><div className="skeleton h-3 w-5 rounded mx-auto" /></td>
        <td><div className="skeleton h-4 w-44 rounded" /></td>
        <td><div className="skeleton h-5 w-16 rounded-full" /></td>
        <td><div className="skeleton h-4 w-32 rounded" /></td>
        <td><div className="skeleton h-4 w-20 rounded" /></td>
        <td><div className="skeleton h-4 w-40 rounded" /></td>
        <td><div className="skeleton h-4 w-14 rounded" /></td>
        <td><div className="skeleton h-5 w-16 rounded-full" /></td>
        <td><div className="skeleton h-6 w-6 rounded mx-auto" /></td>
      </tr>
    ))}
  </>
);

/* ─── MedicineModal ───────────────────────────────────────────────────────── */

type ModalMode = 'view' | 'edit' | 'add';

const BLANK: Partial<Medicine> = {
  name: '', price: null, is_discontinued: false,
  manufacturer_name: '', type: '', pack_size_label: '',
  short_composition1: '', short_composition2: '',
};

const MedicineModal = ({
  medicine, mode, onClose, onSaved,
}: {
  medicine: Medicine | null;
  mode: ModalMode;
  onClose: () => void;
  onSaved: (m: Medicine) => void;
}) => {
  const [form, setForm] = useState<Partial<Medicine>>(medicine ?? BLANK);
  const [saving, setSaving] = useState(false);
  const ro = mode === 'view';

  const set = (k: keyof Medicine, v: unknown) =>
    setForm(p => ({ ...p, [k]: v }));

  const save = async () => {
    if (!form.name?.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    try {
      const payload = { ...form };
      if (payload.price === '' as unknown) payload.price = null;
      const res = mode === 'add'
        ? await api.post('/medicines/', payload)
        : await api.patch(`/medicines/${medicine!.id}/`, payload);
      toast.success(mode === 'add' ? 'Medicine added' : 'Medicine updated');
      onSaved(res.data as Medicine);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Save failed'));
    } finally {
      setSaving(false);
    }
  };

  const title = mode === 'add' ? 'Add Medicine' : mode === 'edit' ? 'Edit Medicine' : 'Medicine Details';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,.48)' }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ opacity: 0, scale: .95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: .95, y: 10 }}
        transition={{ duration: .2, ease: [.22,1,.36,1] }}
        className="bg-white rounded-2xl w-full max-w-[520px] overflow-hidden"
        style={{ boxShadow: '0 24px 80px rgba(0,0,0,.18)', border: '1px solid var(--border)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b" style={{ borderColor: 'var(--border)' }}>
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</h3>
            {medicine && <p style={{ fontSize: 12, color: 'var(--text-tertiary)', marginTop: 1 }}>ID #{medicine.id}</p>}
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
            style={{ color: 'var(--text-secondary)' }}
          >
            <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto" style={{ maxHeight: '62vh' }}>
          {/* Name */}
          <div>
            <label className="block text-[12px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'var(--text-tertiary)' }}>
              Name *
            </label>
            <input
              className="input-field"
              style={{ fontSize: 13.5 }}
              value={form.name ?? ''}
              onChange={e => set('name', e.target.value)}
              readOnly={ro}
              placeholder="Medicine name"
            />
          </div>

          {/* Type + Pack size */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'var(--text-tertiary)' }}>Type</label>
              <input
                className="input-field"
                style={{ fontSize: 13.5 }}
                value={form.type ?? ''}
                onChange={e => set('type', e.target.value)}
                readOnly={ro}
                placeholder="e.g. Tablet"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'var(--text-tertiary)' }}>Pack Size</label>
              <input
                className="input-field"
                style={{ fontSize: 13.5 }}
                value={form.pack_size_label ?? ''}
                onChange={e => set('pack_size_label', e.target.value)}
                readOnly={ro}
                placeholder="e.g. 10 Tablets"
              />
            </div>
          </div>

          {/* Manufacturer */}
          <div>
            <label className="block text-[12px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'var(--text-tertiary)' }}>Manufacturer</label>
            <input
              className="input-field"
              style={{ fontSize: 13.5 }}
              value={form.manufacturer_name ?? ''}
              onChange={e => set('manufacturer_name', e.target.value)}
              readOnly={ro}
              placeholder="Manufacturer name"
            />
          </div>

          {/* Price + Status */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'var(--text-tertiary)' }}>Price (₹)</label>
              <input
                className="input-field"
                style={{ fontSize: 13.5 }}
                type="number"
                min="0"
                step="0.01"
                value={form.price ?? ''}
                onChange={e => set('price', e.target.value || null)}
                readOnly={ro}
                placeholder="0.00"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'var(--text-tertiary)' }}>Status</label>
              {ro ? (
                <div className="flex items-center" style={{ height: 40 }}>
                  <StatusBadge discontinued={!!form.is_discontinued} />
                </div>
              ) : (
                <label className="flex items-center gap-2 cursor-pointer" style={{ height: 40 }}>
                  <input
                    type="checkbox"
                    checked={!!form.is_discontinued}
                    onChange={e => set('is_discontinued', e.target.checked)}
                    className="w-4 h-4 rounded"
                    style={{ accentColor: '#DC2626' }}
                  />
                  <span style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>Discontinued</span>
                </label>
              )}
            </div>
          </div>

          {/* Composition 1 */}
          <div>
            <label className="block text-[12px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'var(--text-tertiary)' }}>Short Composition 1</label>
            <input
              className="input-field"
              style={{ fontSize: 13.5 }}
              value={form.short_composition1 ?? ''}
              onChange={e => set('short_composition1', e.target.value)}
              readOnly={ro}
              placeholder="Active ingredient 1"
            />
          </div>

          {/* Composition 2 */}
          <div>
            <label className="block text-[12px] font-semibold mb-1.5 uppercase tracking-wide" style={{ color: 'var(--text-tertiary)' }}>Short Composition 2</label>
            <input
              className="input-field"
              style={{ fontSize: 13.5 }}
              value={form.short_composition2 ?? ''}
              onChange={e => set('short_composition2', e.target.value)}
              readOnly={ro}
              placeholder="Active ingredient 2 (optional)"
            />
          </div>
        </div>

        {/* Footer */}
        {!ro && (
          <div className="flex items-center justify-end gap-2 px-6 py-4 border-t" style={{ borderColor: 'var(--border)', background: '#F8FAFC' }}>
            <button onClick={onClose} className="btn btn-secondary btn-sm">Cancel</button>
            <button onClick={save} disabled={saving} className="btn btn-primary btn-sm">
              {saving ? 'Saving…' : mode === 'add' ? 'Add Medicine' : 'Save Changes'}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};

/* ─── StatusBadge ─────────────────────────────────────────────────────────── */

const StatusBadge = ({ discontinued }: { discontinued: boolean }) =>
  discontinued ? (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      fontSize: 11.5, fontWeight: 600, padding: '3px 9px', borderRadius: 20,
      background: '#FEF2F2', color: '#DC2626', border: '1px solid #FECACA',
    }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#DC2626', flexShrink: 0 }} />
      Discontinued
    </span>
  ) : (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      fontSize: 11.5, fontWeight: 600, padding: '3px 9px', borderRadius: 20,
      background: '#F0FDF4', color: '#16A34A', border: '1px solid #BBF7D0',
    }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#16A34A', flexShrink: 0 }} />
      Active
    </span>
  );

/* ─── TypeBadge ───────────────────────────────────────────────────────────── */

const TypeBadge = ({ type }: { type: string }) =>
  type ? (
    <span style={{
      display: 'inline-block', fontSize: 11.5, fontWeight: 500,
      padding: '2px 8px', borderRadius: 20,
      background: 'rgba(37,99,235,.07)', color: '#1D4ED8',
      border: '1px solid rgba(37,99,235,.14)',
      whiteSpace: 'nowrap',
    }}>
      {type}
    </span>
  ) : <span style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>—</span>;

/* ─── Main Page ───────────────────────────────────────────────────────────── */

const MedicineAdmin = () => {
  /* state */
  const [medicines, setMedicines]       = useState<Medicine[]>([]);
  const [stats, setStats]               = useState<Stats>({ total: 0, active: 0, discontinued: 0 });
  const [loading, setLoading]           = useState(true);
  const [totalCount, setTotalCount]     = useState(0);
  const [page, setPage]                 = useState(1);
  const [pageSize, setPageSize]         = useState<number>(50);
  const [search, setSearch]             = useState('');
  const debouncedSearch                 = useDebounce(search, 280);
  const [filterType, setFilterType]     = useState('');
  const [filterStatus, setFilterStatus] = useState<StatusFilter>('');
  const [sortField, setSortField]       = useState<SortField>('name');
  const [sortDir, setSortDir]           = useState<SortDir>('asc');
  const [typeOptions, setTypeOptions]   = useState<string[]>([]);
  const [importing, setImporting]       = useState(false);
  const [importResult, setImportResult] = useState<{ created: number; errors: { row: number; error: string }[] } | null>(null);
  const [actionMenuId, setActionMenuId] = useState<number | null>(null);
  const [modal, setModal]               = useState<{ medicine: Medicine | null; mode: ModalMode } | null>(null);
  const fileInputRef                    = useRef<HTMLInputElement>(null);

  /* ── Fetch list ───────────────────────────────────────────────────────── */
  const fetchMedicines = useCallback(async () => {
    setLoading(true);
    try {
      const ordering = `${sortDir === 'desc' ? '-' : ''}${sortField}`;
      const params = new URLSearchParams({ page: String(page), page_size: String(pageSize), ordering });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (filterType)      params.set('type', filterType);
      if (filterStatus === 'active')       params.set('is_discontinued', 'false');
      if (filterStatus === 'discontinued') params.set('is_discontinued', 'true');

      const res = await api.get<PaginatedResponse<Medicine>>(`/medicines/?${params}`);
      setMedicines(res.data.results);
      setTotalCount(res.data.count);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load medicines.'));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, filterType, filterStatus, sortField, sortDir]);

  /* ── Fetch stats + type options (once) ───────────────────────────────── */
  const fetchMeta = useCallback(async () => {
    try {
      const [allRes, discRes, typesRes] = await Promise.all([
        api.get<PaginatedResponse<Medicine>>('/medicines/?page_size=1'),
        api.get<PaginatedResponse<Medicine>>('/medicines/?page_size=1&is_discontinued=true'),
        api.get<string[]>('/medicines/types/'),
      ]);
      const total = allRes.data.count;
      const discontinued = discRes.data.count;
      setStats({ total, active: total - discontinued, discontinued });
      setTypeOptions(typesRes.data);
    } catch {
      /* non-critical */
    }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void fetchMedicines(); }, [fetchMedicines]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void fetchMeta(); }, [fetchMeta]);

  /* Reset to page 1 when any filter changes */
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setPage(1); }, [debouncedSearch, filterType, filterStatus, pageSize]);

  /* ── Sort ─────────────────────────────────────────────────────────────── */
  const handleSort = (field: SortField) => {
    if (field === sortField) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
    setPage(1);
  };

  /* ── Import / Export ──────────────────────────────────────────────────── */
  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await api.post('/medicines/csv-import/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setImportResult(res.data);
      toast.success(`Imported ${res.data.created} medicine${res.data.created !== 1 ? 's' : ''}`);
      void fetchMedicines();
      void fetchMeta();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Import failed'));
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExport = async () => {
    try {
      const res = await api.get('/medicines/csv-export/', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      Object.assign(document.createElement('a'), { href: url, download: 'medicines.csv' }).click();
      URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch { toast.error('Export failed'); }
  };

  /* ── Delete ───────────────────────────────────────────────────────────── */
  const handleDelete = async (m: Medicine) => {
    setActionMenuId(null);
    if (!confirm(`Delete "${m.name}"? This action cannot be undone.`)) return;
    try {
      await api.delete(`/medicines/${m.id}/`);
      toast.success('Medicine deleted');
      void fetchMedicines();
      void fetchMeta();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Delete failed'));
    }
  };

  /* ── Pagination helpers ───────────────────────────────────────────────── */
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startRow   = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endRow     = Math.min(page * pageSize, totalCount);

  const pageNumbers = (): (number | '…')[] => {
    if (totalPages <= 7) return Array.from({ length: totalPages }, (_, i) => i + 1);
    const pages: (number | '…')[] = [1];
    if (page > 3) pages.push('…');
    for (let p = Math.max(2, page - 1); p <= Math.min(totalPages - 1, page + 1); p++) pages.push(p);
    if (page < totalPages - 2) pages.push('…');
    pages.push(totalPages);
    return pages;
  };

  /* ── Render ───────────────────────────────────────────────────────────── */

  return (
    <div className="space-y-5 animate-fadeIn" onClick={() => setActionMenuId(null)}>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Medicine Catalog
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {totalCount > 0 ? `${totalCount.toLocaleString()} records · server-side paginated` : 'Enterprise medicine database'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setModal({ medicine: null, mode: 'add' })} className="btn btn-secondary">
            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            Add
          </button>
          <button onClick={() => fileInputRef.current?.click()} disabled={importing} className="btn btn-secondary">
            {importing ? (
              <><svg className="animate-spin-slow" width="14" height="14" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity=".25"/>
                <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
              </svg>Importing…</>
            ) : (
              <><svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
              </svg>Import CSV</>
            )}
          </button>
          <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleImport} />
          <button onClick={handleExport} className="btn btn-primary">
            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Export
          </button>
        </div>
      </div>

      {/* ── Stats ──────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-3">
        {([
          { label: 'Total Medicines', value: stats.total, color: 'var(--primary)', bg: 'rgba(37,99,235,.06)', border: 'rgba(37,99,235,.12)' },
          { label: 'Active',          value: stats.active, color: '#059669', bg: '#F0FDF4', border: '#BBF7D0' },
          { label: 'Discontinued',    value: stats.discontinued, color: '#DC2626', bg: '#FEF2F2', border: '#FECACA' },
        ] as const).map(s => (
          <div key={s.label} className="card" style={{ padding: '14px 20px', border: `1px solid ${s.border}`, background: s.bg }}>
            <p style={{ fontSize: 11, fontWeight: 700, color: s.color, textTransform: 'uppercase', letterSpacing: '.1em' }}>{s.label}</p>
            <p style={{ fontSize: 28, fontWeight: 700, color: s.color, lineHeight: 1.2, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
              {s.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      {/* ── Import result banner ────────────────────────────────────────── */}
      <AnimatePresence>
        {importResult && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
            className="card overflow-hidden" style={{ padding: '14px 18px' }}>
            <div className="flex items-start gap-3">
              <div style={{ width: 30, height: 30, borderRadius: 8, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#F0FDF4', color: '#059669' }}>
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
              </div>
              <div className="flex-1">
                <p style={{ fontSize: 13, fontWeight: 600, color: '#065F46' }}>
                  {importResult.created.toLocaleString()} record{importResult.created !== 1 ? 's' : ''} imported successfully
                </p>
                {importResult.errors.length > 0 && (
                  <div style={{ marginTop: 6, padding: '8px 10px', borderRadius: 6, background: '#FEF2F2' }}>
                    <p style={{ fontSize: 12, fontWeight: 600, color: '#991B1B', marginBottom: 3 }}>
                      {importResult.errors.length} row{importResult.errors.length !== 1 ? 's' : ''} failed
                    </p>
                    <ul style={{ fontSize: 11.5, color: '#B91C1C', paddingLeft: 14, margin: 0 }}>
                      {importResult.errors.slice(0, 5).map((e, i) => <li key={i}>Row {e.row}: {e.error}</li>)}
                      {importResult.errors.length > 5 && <li style={{ opacity: .7 }}>…and {importResult.errors.length - 5} more</li>}
                    </ul>
                  </div>
                )}
              </div>
              <button onClick={() => setImportResult(null)} style={{ color: 'var(--text-tertiary)', padding: 4 }}>
                <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Filters ────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center gap-2">
        {/* Search */}
        <div className="search-bar flex-1 min-w-[220px] max-w-sm">
          <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, manufacturer, composition…" />
          {search && (
            <button onClick={() => setSearch('')} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }}>
              <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          )}
        </div>

        {/* Type filter */}
        {typeOptions.length > 0 && (
          <select
            value={filterType} onChange={e => setFilterType(e.target.value)}
            className="input-field" style={{ width: 'auto', minWidth: 130, fontSize: 13, padding: '8px 12px' }}
          >
            <option value="">All Types</option>
            {typeOptions.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        )}

        {/* Status filter */}
        <select
          value={filterStatus} onChange={e => setFilterStatus(e.target.value as StatusFilter)}
          className="input-field" style={{ width: 'auto', minWidth: 130, fontSize: 13, padding: '8px 12px' }}
        >
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="discontinued">Discontinued</option>
        </select>

        {/* Clear */}
        {(search || filterType || filterStatus) && (
          <button
            onClick={() => { setSearch(''); setFilterType(''); setFilterStatus(''); }}
            className="btn btn-secondary btn-sm"
          >
            Clear filters
          </button>
        )}

        {/* Loading indicator */}
        {loading && (
          <div className="flex items-center gap-1.5 ml-1" style={{ color: 'var(--text-tertiary)', fontSize: 12.5 }}>
            <svg className="animate-spin-slow" width="13" height="13" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity=".25"/>
              <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
            </svg>
            Loading…
          </div>
        )}
      </div>

      {/* ── Table ──────────────────────────────────────────────────────── */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table" style={{ tableLayout: 'fixed', minWidth: 920 }}>
            <colgroup>
              <col style={{ width: 52 }} />
              <col style={{ width: '22%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: '16%' }} />
              <col style={{ width: '10%' }} />
              <col style={{ width: '22%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '11%' }} />
              <col style={{ width: 48 }} />
            </colgroup>
            <thead>
              <tr>
                <th style={{ textAlign: 'center', paddingLeft: 12, paddingRight: 0 }}>#</th>
                <SortTh field="name"             label="Name"         active={sortField} dir={sortDir} onSort={handleSort} />
                <SortTh field="type"             label="Type"         active={sortField} dir={sortDir} onSort={handleSort} />
                <SortTh field="manufacturer_name" label="Manufacturer" active={sortField} dir={sortDir} onSort={handleSort} />
                <th>Pack Size</th>
                <th>Composition</th>
                <SortTh field="price"            label="Price"        active={sortField} dir={sortDir} onSort={handleSort} />
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <TableSkeleton rows={pageSize} />
              ) : medicines.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <div style={{ color: 'var(--text-tertiary)', opacity: .35, marginBottom: 12 }}>
                        <svg width="44" height="44" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.2">
                          <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/>
                          <path d="M8.5 8.5 16 16"/>
                        </svg>
                      </div>
                      <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {search || filterType || filterStatus ? 'No medicines match your filters' : 'No medicines in the catalog'}
                      </p>
                      <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
                        {search || filterType || filterStatus ? 'Try adjusting your search or filters' : 'Import a CSV or add medicines manually'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                medicines.map((m, idx) => (
                  <tr key={m.id}>
                    {/* # */}
                    <td style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-tertiary)', paddingLeft: 12, paddingRight: 0 }}>
                      {startRow + idx}
                    </td>
                    {/* Name */}
                    <td>
                      <div
                        className="truncate"
                        style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--text-primary)', lineHeight: 1.3 }}
                        title={m.name}
                      >
                        {m.name}
                      </div>
                    </td>
                    {/* Type */}
                    <td><TypeBadge type={m.type} /></td>
                    {/* Manufacturer */}
                    <td>
                      <span className="block truncate" style={{ fontSize: 13, color: 'var(--text-secondary)' }} title={m.manufacturer_name}>
                        {m.manufacturer_name || '—'}
                      </span>
                    </td>
                    {/* Pack size */}
                    <td>
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {m.pack_size_label || '—'}
                      </span>
                    </td>
                    {/* Composition */}
                    <td>
                      {m.short_composition1 || m.short_composition2 ? (
                        <div style={{ lineHeight: 1.4 }}>
                          {m.short_composition1 && (
                            <div className="truncate" style={{ fontSize: 12, color: 'var(--text-secondary)' }} title={m.short_composition1}>
                              {m.short_composition1}
                            </div>
                          )}
                          {m.short_composition2 && (
                            <div className="truncate" style={{ fontSize: 11.5, color: 'var(--text-tertiary)' }} title={m.short_composition2}>
                              {m.short_composition2}
                            </div>
                          )}
                        </div>
                      ) : <span style={{ color: 'var(--text-tertiary)', fontSize: 13 }}>—</span>}
                    </td>
                    {/* Price */}
                    <td>
                      <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', fontVariantNumeric: 'tabular-nums' }}>
                        {m.price != null ? `₹${Number(m.price).toFixed(2)}` : '—'}
                      </span>
                    </td>
                    {/* Status */}
                    <td><StatusBadge discontinued={m.is_discontinued} /></td>
                    {/* Actions */}
                    <td style={{ position: 'relative', paddingLeft: 4, paddingRight: 8 }}>
                      <button
                        onClick={e => { e.stopPropagation(); setActionMenuId(actionMenuId === m.id ? null : m.id); }}
                        className="flex items-center justify-center w-7 h-7 rounded-lg transition-colors hover:bg-gray-100"
                        style={{ color: 'var(--text-tertiary)', marginLeft: 'auto' }}
                        title="Actions"
                      >
                        <svg width="14" height="14" fill="currentColor" viewBox="0 0 24 24">
                          <circle cx="12" cy="5" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="12" cy="19" r="1.5"/>
                        </svg>
                      </button>
                      <AnimatePresence>
                        {actionMenuId === m.id && (
                          <motion.div
                            initial={{ opacity: 0, scale: .93, y: -4 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: .93, y: -4 }}
                            transition={{ duration: .13 }}
                            style={{
                              position: 'absolute', right: 8, top: '100%', zIndex: 100,
                              background: 'white', borderRadius: 10, border: '1px solid var(--border)',
                              boxShadow: '0 8px 28px rgba(0,0,0,.12)', minWidth: 148, overflow: 'hidden',
                            }}
                            onClick={e => e.stopPropagation()}
                          >
                            {([
                              { label: 'View details', mode: 'view' as ModalMode, icon: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3', danger: false },
                              { label: 'Edit',         mode: 'edit' as ModalMode, icon: 'M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z', danger: false },
                            ] as const).map(item => (
                              <button
                                key={item.label}
                                onClick={() => { setModal({ medicine: m, mode: item.mode }); setActionMenuId(null); }}
                                className="flex items-center gap-2.5 w-full px-3.5 py-2.5 text-left hover:bg-gray-50 transition-colors"
                                style={{ fontSize: 13, color: 'var(--text-primary)' }}
                              >
                                <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                  <path d={item.icon} />
                                </svg>
                                {item.label}
                              </button>
                            ))}
                            <div style={{ height: 1, background: 'var(--border)', margin: '2px 0' }} />
                            <button
                              onClick={() => handleDelete(m)}
                              className="flex items-center gap-2.5 w-full px-3.5 py-2.5 text-left hover:bg-red-50 transition-colors"
                              style={{ fontSize: 13, color: '#DC2626' }}
                            >
                              <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                              </svg>
                              Delete
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination footer ───────────────────────────────────────── */}
        {!loading && totalCount > 0 && (
          <div
            className="flex items-center justify-between px-5 py-3 border-t flex-wrap gap-3"
            style={{ borderColor: 'var(--border)', background: '#FAFAFA' }}
          >
            {/* Left: record range + page-size selector */}
            <div className="flex items-center gap-4">
              <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)', whiteSpace: 'nowrap' }}>
                {startRow.toLocaleString()}–{endRow.toLocaleString()} of {totalCount.toLocaleString()}
              </p>
              <div className="flex items-center gap-1.5">
                <span style={{ fontSize: 12, color: 'var(--text-tertiary)', whiteSpace: 'nowrap' }}>Rows:</span>
                <select
                  value={pageSize}
                  onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }}
                  style={{
                    fontSize: 12.5, border: '1px solid var(--border)', borderRadius: 6,
                    padding: '3px 6px', color: 'var(--text-primary)', background: 'white', cursor: 'pointer',
                  }}
                >
                  {PAGE_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            {/* Right: page nav */}
            <div className="flex items-center gap-1">
              <button className="pagination-btn" onClick={() => setPage(1)} disabled={page === 1} title="First">
                <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="11 17 6 12 11 7"/><polyline points="18 17 13 12 18 7"/>
                </svg>
              </button>
              <button className="pagination-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} title="Prev">
                <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="15 18 9 12 15 6"/>
                </svg>
              </button>

              {pageNumbers().map((p, i) =>
                p === '…'
                  ? <span key={`ell-${i}`} style={{ padding: '0 3px', fontSize: 13, color: 'var(--text-tertiary)' }}>…</span>
                  : <button
                      key={p}
                      className="pagination-btn"
                      onClick={() => setPage(p as number)}
                      style={p === page ? { background: 'var(--primary)', color: 'white', borderColor: 'var(--primary)', fontWeight: 600 } : {}}
                    >
                      {p}
                    </button>
              )}

              <button className="pagination-btn" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} title="Next">
                <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </button>
              <button className="pagination-btn" onClick={() => setPage(totalPages)} disabled={page === totalPages} title="Last">
                <svg width="11" height="11" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="13 17 18 12 13 7"/><polyline points="6 17 11 12 6 7"/>
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Modal ──────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {modal && (
          <MedicineModal
            medicine={modal.medicine}
            mode={modal.mode}
            onClose={() => setModal(null)}
            onSaved={m => {
              setModal(null);
              if (modal.mode === 'add') {
                void fetchMedicines();
                void fetchMeta();
              } else {
                setMedicines(prev => prev.map(med => med.id === m.id ? m : med));
              }
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

export default MedicineAdmin;
