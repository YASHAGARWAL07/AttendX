import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

export interface ToastAction {
  label: string;
  onClick: () => void | Promise<void>;
}

type Notify = (message: string, kind?: 'success' | 'error', action?: ToastAction) => void;

const ToastContext = createContext<Notify>(() => {});
export const useToast = () => useContext(ToastContext);

interface ToastItem {
  id: number;
  message: string;
  kind: string;
  action?: ToastAction;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback<Notify>((message, kind = 'success', action) => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list.slice(-2), { id, message, kind, action }]);
    setTimeout(() => dismiss(id), action ? 6500 : 4000);
  }, [dismiss]);

  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>
            <span>{t.message}</span>
            {t.action && (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  dismiss(t.id);
                  void t.action!.onClick();
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
