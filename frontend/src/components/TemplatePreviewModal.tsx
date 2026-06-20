import { useNavigate } from 'react-router-dom';
import type { PrescriptionTemplate } from '../types';

interface Props {
  template: PrescriptionTemplate;
  onClose: () => void;
  onEdit: (t: PrescriptionTemplate) => void;
}

const TemplatePreviewModal = ({ template, onClose, onEdit }: Props) => {
  const navigate = useNavigate();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.5)' }}
      onClick={onClose}
    >
      <div
        className="card w-full max-w-lg flex flex-col"
        style={{ maxHeight: '80vh' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b shrink-0" style={{ borderColor: 'var(--border)' }}>
          <div>
            <h2 className="font-bold text-[17px]" style={{ color: 'var(--text-primary)' }}>{template.name}</h2>
            <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {template.items.length} medicine{template.items.length !== 1 ? 's' : ''} · Used {template.usage_count}×
            </p>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-icon">
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* Medicine list */}
        <div className="flex-1 overflow-y-auto p-5">
          {template.items.length === 0 ? (
            <p className="text-[13px] text-center py-8" style={{ color: 'var(--text-tertiary)' }}>
              No medicines in this template
            </p>
          ) : (
            <div className="space-y-2">
              {template.items.map((item, i) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl border"
                  style={{ borderColor: 'var(--border)', background: '#FAFAFA' }}
                >
                  <div className="flex items-start gap-2">
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5"
                      style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}
                    >
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-[13.5px]" style={{ color: 'var(--text-primary)' }}>
                          {item.medicine.name}
                        </p>
                        {item.medicine.is_discontinued && (
                          <span className="badge badge-danger text-[10px]">Discontinued</span>
                        )}
                      </div>
                      <p className="text-[12px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.dosage} · {item.frequency} · {item.duration}
                        {item.notes && ` · ${item.notes}`}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {template.items.some(i => i.medicine.is_discontinued) && (
            <div
              className="mt-3 px-3 py-2 rounded-xl text-[12px]"
              style={{ background: 'var(--danger-light)', color: '#991B1B' }}
            >
              Some medicines are discontinued. Review before applying.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 p-4 border-t shrink-0" style={{ borderColor: 'var(--border)' }}>
          <button
            className="btn btn-primary flex-1"
            onClick={() => {
              navigate(`/prescriptions/new?template=${template.id}`);
              onClose();
            }}
          >
            Apply to Patient
          </button>
          <button
            className="btn btn-ghost"
            onClick={() => { onEdit(template); onClose(); }}
          >
            Edit
          </button>
          <button className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default TemplatePreviewModal;
