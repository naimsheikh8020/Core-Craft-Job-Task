"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

interface ConfirmOptions { title: string; message: string }
interface ConfirmContextValue { confirm: (opts: ConfirmOptions) => Promise<boolean> }

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<{ opts: ConfirmOptions; resolve: (v: boolean) => void } | null>(null);

  const confirm = useCallback((opts: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => setPending({ opts, resolve }));
  }, []);

  const value = useMemo(() => ({ confirm }), [confirm]);

  return (
    <ConfirmContext.Provider value={value}>
      {children}
      {pending && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal">
            <h3>{pending.opts.title}</h3>
            <p>{pending.opts.message}</p>
            <div className="modal-actions">
              <button className="button quiet" onClick={() => { pending.resolve(false); setPending(null); }}>Cancel</button>
              <button className="button primary" onClick={() => { pending.resolve(true); setPending(null); }}>Confirm</button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used within ConfirmProvider");
  return ctx.confirm;
}