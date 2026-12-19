"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type ToastOptions = {
  title: string;
  description?: string;
  variant?: "success" | "error" | "info";
};

type Toast = ToastOptions & { id: number };
type ToastContextValue = { showToast: (toast: ToastOptions) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const dismissToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const showToast = useCallback((options: ToastOptions) => {
    const id = ++nextId.current;
    setToasts((current) => [...current, { ...options, id }]);
    window.setTimeout(() => dismissToast(id), 5000);
  }, [dismissToast]);

  return <ToastContext.Provider value={{ showToast }}>
    {children}
    <div className="toast-stack" aria-label="Notifications">
      {toasts.map((toast) => <div className={`toast toast-${toast.variant ?? "info"}`} key={toast.id} role={toast.variant === "error" ? "alert" : "status"}>
        <span className="toast-indicator" aria-hidden="true" />
        <div className="toast-copy"><strong>{toast.title}</strong>{toast.description && <p>{toast.description}</p>}</div>
        <button className="toast-dismiss" type="button" onClick={() => dismissToast(toast.id)} aria-label="Dismiss notification">×</button>
      </div>)}
    </div>
  </ToastContext.Provider>;
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
