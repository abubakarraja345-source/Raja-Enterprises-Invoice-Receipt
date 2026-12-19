import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function ToastContainer({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div
      className="no-print fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 w-[min(360px,calc(100vw-2rem))]"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isInfo = toast.type === 'info';
        return (
          <div
            key={toast.id}
            className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 shadow-md bg-white text-sm ${
              isError
                ? 'border-[#F2C6C2] text-[#7A271A]'
                : isInfo
                ? 'border-[#D3DBD7] text-[#222222]'
                : 'border-[#BDD4CA] text-[#183C30]'
            }`}
            role={isError ? 'alert' : 'status'}
          >
            {isError ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B42318]" />
            ) : isInfo ? (
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#545C58]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#183C30]" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#6F7773] hover:text-[#222222] shrink-0 p-0.5 -m-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
