'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, X, Volume2, Database } from 'lucide-react';
import { playTransactionSavedPing } from '../../lib/sound';

export interface TransactionToastData {
  id: string;
  title: string;
  message: string;
}

/**
 * Dispatch this helper anywhere in the frontend when an action or transaction
 * finishes saving to the database.
 */
export function notifyTransactionSaved(
  title: string = 'Transaction Saved',
  message: string = 'Recorded in database successfully'
) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent<Omit<TransactionToastData, 'id'>>('erp:transaction-saved', {
        detail: { title, message },
      })
    );
  }
}

export default function TransactionNotification() {
  const [toast, setToast] = useState<TransactionToastData | null>(null);

  const handleShowToast = useCallback((e: Event) => {
    const customEvent = e as CustomEvent<Omit<TransactionToastData, 'id'>>;
    const title = customEvent.detail?.title || 'Transaction Saved in Database';
    const message = customEvent.detail?.message || 'The transaction has been safely committed to the database.';

    // Play ping chime ONLY upon successful save
    playTransactionSavedPing();

    setToast({
      id: String(Date.now()),
      title,
      message,
    });
  }, []);

  useEffect(() => {
    window.addEventListener('erp:transaction-saved', handleShowToast);
    return () => {
      window.removeEventListener('erp:transaction-saved', handleShowToast);
    };
  }, [handleShowToast]);

  useEffect(() => {
    if (!toast) return;

    const timer = setTimeout(() => {
      setToast(null);
    }, 4000);

    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed top-5 right-5 z-[9999] pointer-events-auto transition-all duration-300 animate-in fade-in slide-in-from-top-4"
    >
      <div className="bg-white/95 backdrop-blur-md border-2 border-emerald-500 rounded-2xl p-4 shadow-2xl shadow-emerald-950/20 max-w-sm w-full flex items-start space-x-3.5 ring-4 ring-emerald-500/10">
        {/* Glowing Success Badge with Ping Ring */}
        <div className="relative shrink-0 mt-0.5">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-600/30">
            <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
          </div>
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
          </span>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 pr-1">
          <div className="flex items-center space-x-1.5 mb-0.5">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 tracking-wide uppercase">
              <Database className="w-3 h-3 mr-1" />
              Database Confirmed
            </span>
            <span className="inline-flex items-center text-[10px] font-semibold text-emerald-600">
              <Volume2 className="w-3 h-3 mr-0.5 animate-pulse" />
              Ping
            </span>
          </div>

          <h4 className="text-sm font-black text-slate-900 leading-tight truncate">
            {toast.title}
          </h4>

          <p className="text-xs text-slate-600 mt-0.5 leading-snug line-clamp-2">
            {toast.message}
          </p>
        </div>

        {/* Dismiss Button */}
        <button
          onClick={() => setToast(null)}
          className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition shrink-0"
          title="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
