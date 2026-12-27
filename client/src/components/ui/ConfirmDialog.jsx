import { AlertTriangle, Loader2 } from 'lucide-react';
import Modal from './Modal';

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Confirm action',
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
}) {
  const confirmClass =
    tone === 'danger'
      ? 'bg-rose-600 hover:bg-rose-700 text-white'
      : 'bg-brand-600 hover:bg-brand-700 text-white';

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="flex items-start gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border ${
            tone === 'danger'
              ? 'border-rose-200 bg-rose-50 text-rose-600'
              : 'border-brand-200 bg-brand-50 text-brand-600'
          }`}
        >
          <AlertTriangle className="h-4 w-4" />
        </div>
        <p className="pt-0.5 text-xs leading-relaxed text-slate-600">{description}</p>
      </div>
      <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          className="rounded-[10px] border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-medium transition-colors disabled:opacity-60 ${confirmClass}`}
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{confirmLabel}</span>
        </button>
      </div>
    </Modal>
  );
}

