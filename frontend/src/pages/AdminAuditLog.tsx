import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../services/api';

interface AuditEntry {
  id: number;
  action: string;
  user: string | null;
  ip_address: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

const ACTIONS = [
  'DOCTOR_REGISTERED', 'EMAIL_VERIFIED', 'PASSWORD_CHANGED', 'PASSWORD_RESET',
  'LOGIN', 'LOGOUT', 'VERIFICATION_EMAIL_RESENT',
  'PRESCRIPTION_CREATED', 'PRESCRIPTION_FINALIZED', 'PRESCRIPTION_REUSED',
  'TEMPLATE_CREATED', 'TEMPLATE_APPLIED', 'TEMPLATE_UPDATED', 'TEMPLATE_DELETED',
  'PATIENT_DATA_EXPORTED', 'PATIENT_ERASURE_REQUESTED', 'PATIENT_ANONYMIZED',
];

const fmtDate = (s: string) => new Date(s).toLocaleString('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});

const AdminAuditLog = () => {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);

  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [action, setAction] = useState('');

  const PAGE_SIZE = 50;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      if (dateFrom) params.set('date_from', dateFrom);
      if (dateTo) params.set('date_to', dateTo);
      if (action) params.set('action', action);

      const r = await api.get(`/audits/?${params}`);
      const data = r.data;
      if (data.results) {
        setEntries(data.results);
        setCount(data.count);
      } else {
        setEntries(data);
        setCount(data.length);
      }
    } catch {
      toast.error('Failed to load audit log');
    } finally {
      setLoading(false);
    }
  }, [page, dateFrom, dateTo, action]);

  useEffect(() => { void fetchLogs(); }, [fetchLogs]);

  const exportCsv = () => {
    const header = 'ID,Action,User,IP,Date\n';
    const rows = entries.map(e =>
      `${e.id},"${e.action}","${e.user ?? ''}","${e.ip_address ?? ''}","${e.created_at}"`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.ceil(count / PAGE_SIZE);

  return (
    <div className="animate-fadeIn space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-bold text-[22px]" style={{ color: 'var(--text-primary)' }}>Audit Log</h1>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Complete activity history for compliance and security review
          </p>
        </div>
        <button onClick={exportCsv} className="btn btn-ghost flex items-center gap-2" disabled={entries.length === 0}>
          <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-end">
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest block mb-1" style={{ color: 'var(--text-tertiary)' }}>From</label>
          <input type="date" value={dateFrom} onChange={e => { setDateFrom(e.target.value); setPage(1); }} className="input-field text-[13px]" style={{ width: 150 }} />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest block mb-1" style={{ color: 'var(--text-tertiary)' }}>To</label>
          <input type="date" value={dateTo} onChange={e => { setDateTo(e.target.value); setPage(1); }} className="input-field text-[13px]" style={{ width: 150 }} />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-widest block mb-1" style={{ color: 'var(--text-tertiary)' }}>Action</label>
          <select value={action} onChange={e => { setAction(e.target.value); setPage(1); }} className="input-field select-field text-[13px]" style={{ width: 220 }}>
            <option value="">All actions</option>
            {ACTIONS.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
        {(dateFrom || dateTo || action) && (
          <button onClick={() => { setDateFrom(''); setDateTo(''); setAction(''); setPage(1); }} className="btn btn-ghost btn-sm">
            Clear filters
          </button>
        )}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-[13px]" style={{ color: 'var(--text-tertiary)' }}>Loading…</div>
        ) : entries.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <svg className="mx-auto" width="36" height="36" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5" style={{ color: 'var(--text-tertiary)' }}>
              <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/>
              <rect x="9" y="3" width="6" height="4" rx="1"/>
            </svg>
            <p className="text-[14px] font-semibold" style={{ color: 'var(--text-primary)' }}>No audit entries found</p>
          </div>
        ) : (
          <table className="w-full text-[13px]">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', background: '#F8FAFC' }}>
                {['Action', 'User', 'IP Address', 'Date', 'Details'].map(h => (
                  <th key={h} className="text-left px-4 py-3 font-semibold" style={{ color: 'var(--text-secondary)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entries.map(e => (
                <>
                  <tr
                    key={e.id}
                    style={{ borderBottom: '1px solid var(--border)', cursor: 'pointer' }}
                    onMouseEnter={el => (el.currentTarget.style.background = '#F8FAFC')}
                    onMouseLeave={el => (el.currentTarget.style.background = '')}
                    onClick={() => setExpanded(expanded === e.id ? null : e.id)}
                  >
                    <td className="px-4 py-3">
                      <span className="badge badge-gray text-[11px]">{e.action}</span>
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-primary)' }}>{e.user ?? <span style={{ color: 'var(--text-tertiary)' }}>System</span>}</td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>{e.ip_address ?? '—'}</td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-secondary)' }}>{fmtDate(e.created_at)}</td>
                    <td className="px-4 py-3">
                      <button className="btn btn-ghost btn-sm text-[11px]">
                        {expanded === e.id ? 'Hide' : 'Show'}
                      </button>
                    </td>
                  </tr>
                  {expanded === e.id && (
                    <tr key={`${e.id}-meta`} style={{ background: '#F0F4FF', borderBottom: '1px solid var(--border)' }}>
                      <td colSpan={5} className="px-4 py-3">
                        <pre className="text-[11px] whitespace-pre-wrap" style={{ color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                          {JSON.stringify(e.metadata, null, 2)}
                        </pre>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-[13px]">
          <span style={{ color: 'var(--text-secondary)' }}>
            Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, count)} of {count}
          </span>
          <div className="flex gap-2">
            <button onClick={() => setPage(p => p - 1)} disabled={page === 1} className="btn btn-ghost btn-sm">← Prev</button>
            <span className="btn btn-ghost btn-sm">{page} / {totalPages}</span>
            <button onClick={() => setPage(p => p + 1)} disabled={page === totalPages} className="btn btn-ghost btn-sm">Next →</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminAuditLog;
