import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}) {
  const cancelBtnRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const prior = document.activeElement;
    cancelBtnRef.current?.focus();
    const dlg = document.querySelector('[role="dialog"]');
    const controls = () =>
      [...dlg.querySelectorAll('button:enabled,input,select')].filter(
        (el) => el.getClientRects().length,
      );
    if (!dlg.contains(prior)) controls()[0]?.focus();
    const handleKey = (e) => {
      if (e.key === 'Tab') {
        const list = controls();
        const next = list.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1);
        e.preventDefault();
        list[(next + list.length) % list.length]?.focus();
      }
      if (e.key === 'Escape') onCancel?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      prior?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-[#18211D]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-xl bg-white border border-[#E2E6E3] shadow-xl p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h3 id="confirm-dialog-title" className="text-base font-semibold text-[#222222]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="p-1 -m-1 text-[#68706C] hover:text-[#222222] rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-2.5 text-sm text-[#545C58] leading-relaxed">{message}</p>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[#363C39] bg-white border border-[#D5DBD7] rounded-lg hover:bg-[#F4F6F5] transition-colors cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-colors cursor-pointer ${
              destructive ? 'bg-[#B42318] hover:bg-[#912018]' : 'bg-[#183C30] hover:bg-[#112B22]'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
