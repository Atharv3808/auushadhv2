import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import toast from 'react-hot-toast';
import api, { extractErrorMessage } from '../services/api';
import type { Medicine } from '../types';

/* ─── Skeleton ────────────────────────────────────────────────────────────── */
const Skeleton = () => (
  <div className="space-y-5 animate-fadeIn">
    <div className="flex items-center justify-between">
      <div className="skeleton h-8 w-56 rounded-xl" />
      <div className="flex gap-3">
        <div className="skeleton h-9 w-28 rounded-xl" />
        <div className="skeleton h-9 w-28 rounded-xl" />
      </div>
    </div>
    <div className="card overflow-hidden">
      <div className="skeleton h-11 w-full rounded-none" />
      {[...Array(6)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-5 py-4 border-t" style={{ borderColor: 'var(--border)' }}>
          <div className="skeleton h-4 w-40 rounded" />
          <div className="skeleton h-4 w-28 rounded" />
          <div className="skeleton h-4 w-36 rounded" />
          <div className="skeleton h-6 w-12 rounded-full ml-auto" />
        </div>
      ))}
    </div>
  </div>
);

/* ─── Page ────────────────────────────────────────────────────────────────── */
const MedicineAdmin = () => {
  const [medicines, setMedicines]     = useState<Medicine[]>([]);
  const [loading, setLoading]         = useState(true);
  const [importing, setImporting]     = useState(false);
  const [search, setSearch]           = useState('');
  const [importResult, setImportResult] = useState<{
    created: number;
    errors: { row: number; error: string }[];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchMedicines = async () => {
    try {
      const res = await api.get('/medicines/');
      setMedicines(res.data.results ?? res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to load medicines.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { setTimeout(() => { void fetchMedicines(); }, 0); }, []);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('/medicines/csv-import/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setImportResult(res.data);
      toast.success(`Imported ${res.data.created} medicine${res.data.created !== 1 ? 's' : ''}`);
      void fetchMedicines();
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
      const a = Object.assign(document.createElement('a'), { href: url, download: 'medicines.csv' });
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch {
      toast.error('Export failed');
    }
  };

  if (loading) return <Skeleton />;

  const filtered = search.trim()
    ? medicines.filter(m =>
        m.generic_name.toLowerCase().includes(search.toLowerCase()) ||
        m.category?.toLowerCase().includes(search.toLowerCase()) ||
        (m.brand_names || []).some(b => b.toLowerCase().includes(search.toLowerCase()))
      )
    : medicines;

  return (
    <div className="space-y-5 animate-fadeIn">

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .28 }}
        className="flex items-center justify-between flex-wrap gap-3"
      >
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
            Medicine Database
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {medicines.length} medicine{medicines.length !== 1 ? 's' : ''} in the system
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="btn btn-secondary"
          >
            {importing ? (
              <>
                <svg className="animate-spin-slow" width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity=".25"/>
                  <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round"/>
                </svg>
                Importing…
              </>
            ) : (
              <>
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                Import CSV
              </>
            )}
          </button>
          <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleImport} />
          <button onClick={handleExport} className="btn btn-primary">
            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="7 10 12 15 17 10"/>
              <line x1="12" y1="15" x2="12" y2="3"/>
            </svg>
            Export CSV
          </button>
        </div>
      </motion.div>

      {/* ── Import result ─────────────────────────────────────────────────── */}
      <AnimatePresence>
        {importResult && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="card overflow-hidden"
            style={{ padding: '16px 20px' }}
          >
            <div className="flex items-start gap-3">
              <div style={{
                width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: 'var(--success-light)', color: '#059669',
              }}>
                <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                  <polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
              </div>
              <div className="flex-1">
                <p style={{ fontSize: 13.5, fontWeight: 600, color: '#065F46' }}>
                  {importResult.created} row{importResult.created !== 1 ? 's' : ''} imported successfully
                </p>
                {importResult.errors.length > 0 && (
                  <div style={{ marginTop: 8, padding: '10px 12px', borderRadius: 8, background: 'var(--danger-light)' }}>
                    <p style={{ fontSize: 12.5, fontWeight: 600, color: '#991B1B', marginBottom: 4 }}>
                      {importResult.errors.length} row{importResult.errors.length !== 1 ? 's' : ''} failed:
                    </p>
                    <ul style={{ fontSize: 12, color: '#B91C1C', paddingLeft: 16, margin: 0 }}>
                      {importResult.errors.map((e, i) => (
                        <li key={i}>Row {e.row}: {e.error}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <button
                onClick={() => setImportResult(null)}
                style={{ color: 'var(--text-tertiary)', padding: 4 }}
              >
                <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18"/>
                  <line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Search ────────────────────────────────────────────────────────── */}
      <div className="search-bar max-w-sm">
        <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"
             style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, category, brand…"
        />
        {search && (
          <button onClick={() => setSearch('')} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }}>
            <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        )}
      </div>

      {/* ── Table ─────────────────────────────────────────────────────────── */}
      <motion.div layout className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Generic Name</th>
                <th>Category</th>
                <th>Brand Names</th>
                <th>Schedule</th>
                <th>Default Dosage</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="flex flex-col items-center justify-center py-14 text-center">
                      <div style={{ color: 'var(--text-tertiary)', opacity: 0.4, marginBottom: 10 }}>
                        <svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.2">
                          <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/>
                          <path d="M8.5 8.5 16 16"/>
                        </svg>
                      </div>
                      <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
                        {search ? 'No medicines match your search' : 'No medicines in the database yet'}
                      </p>
                      {!search && (
                        <p style={{ fontSize: 13, color: 'var(--text-tertiary)', marginTop: 4 }}>
                          Import a CSV file to add medicines
                        </p>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                <AnimatePresence>
                  {filtered.map((m, i) => (
                    <motion.tr
                      key={m.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, transition: { delay: i * 0.02 } }}
                      exit={{ opacity: 0 }}
                    >
                      <td>
                        <div className="flex items-center gap-2.5">
                          <div style={{
                            width: 32, height: 32, borderRadius: 8, flexShrink: 0,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: '#F0FDF4', color: '#16A34A',
                          }}>
                            <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                              <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/>
                            </svg>
                          </div>
                          <span style={{ fontSize: 13.5, fontWeight: 500, color: 'var(--text-primary)' }}>
                            {m.generic_name}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          {m.category || '—'}
                        </span>
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          {(m.brand_names || []).length > 0
                            ? (m.brand_names || []).slice(0, 3).map(b => (
                                <span key={b} className="badge badge-gray" style={{ fontSize: 11 }}>{b}</span>
                              ))
                            : <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>—</span>
                          }
                          {(m.brand_names || []).length > 3 && (
                            <span className="badge badge-gray" style={{ fontSize: 11 }}>
                              +{(m.brand_names || []).length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        {m.schedule_h1 ? (
                          <span className="badge badge-danger" style={{ fontSize: 11 }}>H1</span>
                        ) : m.schedule_h ? (
                          <span className="badge badge-warning" style={{ fontSize: 11 }}>H</span>
                        ) : (
                          <span style={{ fontSize: 13, color: 'var(--text-tertiary)' }}>—</span>
                        )}
                      </td>
                      <td>
                        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                          {m.default_dosage || '—'}
                        </span>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              )}
            </tbody>
          </table>
        </div>

        {filtered.length > 0 && (
          <div
            className="flex items-center justify-between px-5 py-3 border-t"
            style={{ borderColor: 'var(--border)' }}
          >
            <p style={{ fontSize: 12.5, color: 'var(--text-tertiary)' }}>
              {filtered.length === medicines.length
                ? `${medicines.length} medicines`
                : `${filtered.length} of ${medicines.length} medicines`}
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default MedicineAdmin;
