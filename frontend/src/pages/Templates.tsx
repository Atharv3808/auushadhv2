import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import api, { extractErrorMessage } from '../services/api';
import type { PrescriptionTemplate } from '../types';
import TemplatePreviewModal from '../components/TemplatePreviewModal';
import TemplateEditModal from '../components/TemplateEditModal';

/* ─── Icons ──────────────────────────────────────────────────────────────── */
const IcSearch = (
  <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
);
const IcPlus = (
  <svg width="15" height="15" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);
const IcEdit = (
  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
  </svg>
);
const IcEye = (
  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
    <circle cx="12" cy="12" r="3"/>
  </svg>
);
const IcTrash = (
  <svg width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
    <polyline points="3 6 5 6 21 6"/>
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
    <path d="M10 11v6m4-6v6"/>
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
  </svg>
);
const IcTemplate = (
  <svg width="40" height="40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
    <rect x="3" y="3" width="18" height="18" rx="2"/>
    <line x1="3" y1="9" x2="21" y2="9"/>
    <line x1="9" y1="21" x2="9" y2="9"/>
  </svg>
);

/* ─── Skeleton ──────────────────────────────────────────────────────────── */
const SkeletonCard = () => (
  <div className="card p-5 space-y-3 animate-pulse">
    <div className="h-4 w-2/3 rounded-lg" style={{ background: 'var(--border)' }} />
    <div className="h-3 w-1/3 rounded-lg" style={{ background: 'var(--border)' }} />
    <div className="flex gap-1.5 mt-2">
      <div className="h-5 w-16 rounded-full" style={{ background: 'var(--border)' }} />
      <div className="h-5 w-20 rounded-full" style={{ background: 'var(--border)' }} />
    </div>
  </div>
);

/* ─── Template Card ─────────────────────────────────────────────────────── */
interface CardProps {
  template: PrescriptionTemplate;
  onPreview: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

const TemplateCard = ({ template, onPreview, onEdit, onDelete }: CardProps) => {
  const visibleMedicines = template.items.slice(0, 3);
  const overflow = template.items.length - 3;

  return (
    <div className="card p-5 flex flex-col gap-3 hover:shadow-md transition-shadow">
      {/* Name + usage badge */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[15px] truncate" style={{ color: 'var(--text-primary)' }}>
            {template.name}
          </p>
          <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {template.items.length} medicine{template.items.length !== 1 ? 's' : ''}
          </p>
        </div>
        <span
          className="shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full"
          style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}
        >
          {template.usage_count}× used
        </span>
      </div>

      {/* Medicine pills */}
      {template.items.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {visibleMedicines.map(item => (
            <span
              key={item.id}
              className="text-[11px] px-2 py-0.5 rounded-full border truncate max-w-[140px]"
              style={{
                borderColor: item.medicine.is_discontinued ? 'var(--danger)' : 'var(--border)',
                color: item.medicine.is_discontinued ? '#991B1B' : 'var(--text-secondary)',
                background: item.medicine.is_discontinued ? 'var(--danger-light)' : '#F8FAFC',
              }}
              title={item.medicine.name}
            >
              {item.medicine.name}
            </span>
          ))}
          {overflow > 0 && (
            <span className="text-[11px] px-2 py-0.5 rounded-full" style={{ color: 'var(--text-tertiary)', background: '#F0F0F0' }}>
              +{overflow} more
            </span>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-1.5 mt-auto pt-1 border-t" style={{ borderColor: 'var(--border)' }}>
        <button
          onClick={onPreview}
          className="btn btn-ghost btn-sm flex items-center gap-1.5 flex-1 justify-center text-[12px]"
        >
          {IcEye} Preview
        </button>
        <button
          onClick={onEdit}
          className="btn btn-ghost btn-sm flex items-center gap-1.5 flex-1 justify-center text-[12px]"
        >
          {IcEdit} Edit
        </button>
        <button
          onClick={onDelete}
          className="btn btn-ghost btn-sm flex items-center gap-1.5 flex-1 justify-center text-[12px]"
          style={{ color: 'var(--danger)' }}
        >
          {IcTrash} Delete
        </button>
      </div>
    </div>
  );
};

/* ─── Page ───────────────────────────────────────────────────────────────── */
const Templates = () => {
  const [templates, setTemplates] = useState<PrescriptionTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [previewTemplate, setPreviewTemplate] = useState<PrescriptionTemplate | null>(null);
  const [editTemplate, setEditTemplate] = useState<PrescriptionTemplate | null | undefined>(undefined);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchTemplates = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const params = q ? `?search=${encodeURIComponent(q)}` : '';
      const r = await api.get(`/prescriptions/templates/${params}`);
      setTemplates(r.data.results ?? r.data);
    } catch {
      toast.error('Failed to load templates');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchTemplates(debouncedSearch);
  }, [debouncedSearch, fetchTemplates]);

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete template "${name}"?`)) return;
    try {
      await api.delete(`/prescriptions/templates/${id}/`);
      setTemplates(prev => prev.filter(t => t.id !== id));
      toast.success('Template deleted');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to delete template'));
    }
  };

  const handleSaved = (saved: PrescriptionTemplate) => {
    setTemplates(prev => {
      const idx = prev.findIndex(t => t.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev];
    });
  };

  return (
    <div className="animate-fadeIn space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-bold text-[22px]" style={{ color: 'var(--text-primary)' }}>Templates</h1>
          <p className="text-[13px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Reusable prescription templates for common conditions
          </p>
        </div>
        <button
          onClick={() => setEditTemplate(null)}
          className="btn btn-primary flex items-center gap-2"
        >
          {IcPlus}
          New Template
        </button>
      </div>

      {/* Search */}
      <div className="search-bar max-w-sm">
        <span style={{ color: 'var(--text-secondary)', flexShrink: 0 }}>{IcSearch}</span>
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search templates…"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            style={{ color: 'var(--text-tertiary)', flexShrink: 0 }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        )}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : templates.length === 0 ? (
        <div className="card py-16 text-center space-y-3">
          <div className="flex justify-center" style={{ color: 'var(--text-tertiary)' }}>
            {IcTemplate}
          </div>
          <p className="font-semibold text-[15px]" style={{ color: 'var(--text-primary)' }}>
            {search ? 'No templates found' : 'No templates yet'}
          </p>
          <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
            {search
              ? `No templates match "${search}"`
              : 'Create your first template to speed up prescription writing.'}
          </p>
          {!search && (
            <button
              onClick={() => setEditTemplate(null)}
              className="btn btn-primary mx-auto flex items-center gap-2"
            >
              {IcPlus}
              Create Template
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
            {templates.map(t => (
              <TemplateCard
                key={t.id}
                template={t}
                onPreview={() => setPreviewTemplate(t)}
                onEdit={() => setEditTemplate(t)}
                onDelete={() => void handleDelete(t.id, t.name)}
              />
            ))}
          </div>
          <p className="text-[12px]" style={{ color: 'var(--text-tertiary)' }}>
            {templates.length} template{templates.length !== 1 ? 's' : ''}
            {search && ` matching "${search}"`}
          </p>
        </>
      )}

      {/* Preview modal */}
      {previewTemplate && (
        <TemplatePreviewModal
          template={previewTemplate}
          onClose={() => setPreviewTemplate(null)}
          onEdit={t => {
            setPreviewTemplate(null);
            setEditTemplate(t);
          }}
        />
      )}

      {/* Edit / create modal (undefined = closed, null = create, object = edit) */}
      {editTemplate !== undefined && (
        <TemplateEditModal
          template={editTemplate}
          onClose={() => setEditTemplate(undefined)}
          onSaved={saved => {
            handleSaved(saved);
            setEditTemplate(undefined);
          }}
        />
      )}
    </div>
  );
};

export default Templates;
