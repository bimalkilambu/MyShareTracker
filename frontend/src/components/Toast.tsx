import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

export type ToastType = 'success' | 'error';

interface ToastProps {
  message: string;
  type: ToastType;
  onClose: () => void;
  durationMs?: number;
}

const Toast: React.FC<ToastProps> = ({
  message,
  type,
  onClose,
  durationMs = 10_000,
}) => {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const id = window.setTimeout(() => onCloseRef.current(), durationMs);
    return () => window.clearTimeout(id);
  }, [message, type, durationMs]);

  return (
    <div
      className="fixed bottom-4 left-4 z-[100] max-w-sm w-full px-4"
      role="status"
      aria-live="polite"
    >
      <div
        className={`rounded-lg shadow-lg border px-4 py-3 text-sm flex items-start gap-3 ${
          type === 'success'
            ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
            : 'bg-red-50 text-red-900 border-red-200'
        }`}
      >
        <p className="flex-1 min-w-0">{message}</p>
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 p-0.5 rounded hover:bg-black/5 text-current opacity-70 hover:opacity-100"
          title="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default Toast;
