import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import api, { extractErrorMessage } from '../services/api';
import type { Medicine, PrescriptionTemplate } from '../types';

/* ─── Medicine search sub-component ─────────────────────────────────────── */
interface MedicineSearchProps {
  value: Medicine | null;
  onChange: (m: Medicine | null) => void;
}

const MedicineSearchInput = ({ value, onChange }: MedicineSearchProps) => {
  const [query, setQuery] = useState(value?.name ?? '');
  const [results, setResults] = useState<Medicine[]>([]);

  useEffect(() => {
    const t = setTimeout(async () => {
      if (!query || query === value?.name) { setResults([]); return; }
      try {
        const r = await api.get(`/medicines/?search=${encodeURIComponent(query)}`);
        setResults(r.data.results ?? r.data);
      } catch { setResults([]); }
    }, 220);
    return () => clearTimeout(t);
  }, [query, value?.name]);

  return (
    <div className="relative">
      <input
        value={query}
        onChange={e => { setQuery(e.target.value); onChange(null); }}
        placeholder="Search medicine…"
        className="input-field text-[13px]"
      />
      {results.length > 0 && (
        <div
          className="absolute top-full left-0 right-0 z-50 mt-1 rounded-xl border shadow-lg overflow-y-auto"
          style={{ background: '#fff', borderColor: 'var(--border)', maxHeight: 160 }}
        >
          {results.map(m => (
            <button
              key={m.id}
              type="button"
              onClick={() => { onChange(m); setQuery(m.name); setResults([]); }}
              className="w-full text-left px-3 py-2 text-[13px] flex items-center gap-2"
              style={{ color: 'var(--text-primary)' }}
              onMouseEnter={e => (e.currentTarget.style.background = '#F8FAFC')}
              onMouseLeave={e => (e.currentTarget.style.background = '')}
            >
              <span className="flex-1 min-w-0 truncate">{m.name}</span>
              {m.is_discontinued && (
                <span className="badge badge-danger text-[10px] shrink-0">discontinued</span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/* ─── Types ──────────────────────────────────────────────────────────────── */
interface EditItem {
  tempId: string;
  id?: number;
  medicine: Medicine | null;
  dosage: string;
  frequency: string;
  duration: string;
  notes: string;
}

interface Props {
  template?: PrescriptionTemplate | null;
  onClose: () => void;
  onSaved: (t: PrescriptionTemplate) => void;
}

let _counter = 0;
const newTempId = () => `tmp-${++_counter}`;

/* ─── Modal ──────────────────────────────────────────────────────────────── */
const TemplateEditModal = ({ template, onClose, onSaved }: Props) => {
  const isEdit = !!template;

  const [name, setName] = useState(template?.name ?? '');
  const [items, setItems] = useState<EditItem[]>(
    () => template?.items.map(i => ({
      tempId: newTempId(),
      id: i.id,
      medicine: i.medicine,
      dosage: i.dosage,
      frequency: i.frequency,
      duration: i.duration,
      notes: i.notes ?? '',
    })) ?? []
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const addRow = () =>
    setItems(prev => [...prev, { tempId: newTempId(), medicine: null, dosage: '', frequency: '', duration: '', notes: '' }]);

  const removeRow = (tempId: string) =>
    setItems(prev => prev.filter(i => i.tempId !== tempId));

  const updateItem = (tempId: string, field: keyof Omit<EditItem, 'tempId' | 'id'>, value: string | Medicine | null) =>
    setItems(prev => prev.map(i => i.tempId === tempId ? { ...i, [field]: value } : i));

  const handleSave = async () => {
    if (!name.trim()) { setError('Template name is required.'); return; }
    const validItems = items.filter(i => i.medicine);
    setError('');
    setSaving(true);
    try {
      if (!isEdit) {
        const r = await api.post('/prescriptions/templates/', { name: name.trim() });
        const tpl = r.data as PrescriptionTemplate;
        for (const item of validItems) {
          await api.post('/prescriptions/templates/items/', {
            template: tpl.id,
            medicine_id: item.medicine!.id,
            dosage: item.dosage || '—',
            frequency: item.frequency || '—',
            duration: item.duration || '—',
            notes: item.notes,
          });
        }
        const updated = await api.get(`/prescriptions/templates/${tpl.id}/`);
        onSaved(updated.data);
        toast.success('Template created');
      } else {
        await api.patch(`/prescriptions/templates/${template!.id}/`, { name: name.trim() });

        const origIds = new Set(template!.items.map(i => i.id));
        const keptIds = new Set(items.filter(i => i.id).map(i => i.id!));

        // Delete removed items
        for (const origId of origIds) {
          if (!keptIds.has(origId)) {
            await api.delete(`/prescriptions/templates/items/${origId}/`);
          }
        }

        // Patch changed existing items, create new ones
        for (const item of items) {
          if (!item.medicine) continue;
          if (item.id) {
            await api.patch(`/prescriptions/templates/items/${item.id}/`, {
              medicine_id: item.medicine.id,
              dosage: item.dosage || '—',
              frequency: item.frequency || '—',
              duration: item.duration || '—',
              notes: item.notes,
            });
          } else {
            await api.post('/prescriptions/templates/items/', {
              template: template!.id,
              medicine_id: item.medicine.id,
              dosage: item.dosage || '—',
              frequency: item.frequency || '—',
              duration: item.duration || '—',
              notes: item.notes,
            });
          }
        }

        const updated = await api.get(`/prescriptions/templates/${template!.id}/`);
        onSaved(updated.data);
        toast.success('Template updated');
      }
      onClose();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to save template.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.5)' }}
      onClick={onClose}
    >
      <div
        className="card w-full max-w-2xl flex flex-col"
        style={{ maxHeight: '90vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b shrink-0" style={{ borderColor: 'var(--border)' }}>
          <h2 className="font-bold text-[17px]" style={{ color: 'var(--text-primary)' }}>
            {isEdit ? 'Edit Template' : 'New Template'}
          </h2>
          <button onClick={onClose} className="btn btn-ghost btn-icon">
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div className="px-3 py-2 rounded-xl text-[13px]" style={{ background: 'var(--danger-light)', color: '#991B1B' }}>
              {error}
            </div>
          )}

          {/* Name */}
          <div>
            <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>
              Template Name
            </label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Fever Protocol"
              className="input-field mt-1.5"
              autoFocus
              onKeyDown={e => { if (e.key === 'Enter') void handleSave(); }}
            />
          </div>

          {/* Items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[12px] font-semibold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>
                Medicines
              </label>
              <button type="button" onClick={addRow} className="btn btn-ghost btn-sm flex items-center gap-1" style={{ fontSize: 12 }}>
                <svg width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                </svg>
                Add Medicine
              </button>
            </div>

            {items.length === 0 ? (
              <div
                className="py-8 text-center rounded-xl border-2 border-dashed cursor-pointer text-[13px]"
                style={{ borderColor: 'var(--border)', color: 'var(--text-tertiary)' }}
                onClick={addRow}
              >
                Click to add medicines
              </div>
            ) : (
              <div className="space-y-2">
                {items.map(item => (
                  <div
                    key={item.tempId}
                    className="p-3 rounded-xl border"
                    style={{ borderColor: 'var(--border)', background: '#FAFAFA' }}
                  >
                    {/* Medicine search + remove */}
                    <div className="flex gap-2 items-start">
                      <div className="flex-1 min-w-0">
                        <MedicineSearchInput
                          value={item.medicine}
                          onChange={m => updateItem(item.tempId, 'medicine', m)}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeRow(item.tempId)}
                        className="btn btn-ghost btn-icon btn-sm shrink-0 mt-1"
                        style={{ color: 'var(--danger)' }}
                        title="Remove medicine"
                      >
                        <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                          <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                      </button>
                    </div>
                    {/* Dosage / Frequency / Duration */}
                    <div className="grid gap-2 mt-2" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
                      <input
                        value={item.dosage}
                        onChange={e => updateItem(item.tempId, 'dosage', e.target.value)}
                        placeholder="Dosage"
                        className="input-field text-[12px]"
                      />
                      <input
                        value={item.frequency}
                        onChange={e => updateItem(item.tempId, 'frequency', e.target.value)}
                        placeholder="Frequency"
                        className="input-field text-[12px]"
                      />
                      <input
                        value={item.duration}
                        onChange={e => updateItem(item.tempId, 'duration', e.target.value)}
                        placeholder="Duration"
                        className="input-field text-[12px]"
                      />
                    </div>
                    <input
                      value={item.notes}
                      onChange={e => updateItem(item.tempId, 'notes', e.target.value)}
                      placeholder="Notes (optional)"
                      className="input-field text-[12px] mt-2"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-4 border-t shrink-0" style={{ borderColor: 'var(--border)' }}>
          <button onClick={onClose} className="btn btn-ghost" disabled={saving}>
            Cancel
          </button>
          <button onClick={() => void handleSave()} className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Template'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TemplateEditModal;
