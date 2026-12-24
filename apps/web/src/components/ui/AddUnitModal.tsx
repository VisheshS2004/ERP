'use client';

import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../lib/api';
import { Plus, X, Loader2, Ruler } from 'lucide-react';

export const ADD_NEW_UNIT_VALUE = '__ADD_NEW_UNIT__';

interface AddUnitModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (unit: { id: string; name: string }) => void;
}

export default function AddUnitModal({ isOpen, onClose, onCreated }: AddUnitModalProps) {
  const [unitName, setUnitName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setUnitName('');
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = unitName.trim().toLowerCase();
    if (!cleaned) {
      setError('Please enter a unit name (e.g., box, kg, dozen, carton).');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const created = await api.inventory.createUnit(cleaned);
      onCreated(created);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create unit');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl border border-slate-200 shadow-2xl w-full max-w-sm overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Ruler className="w-4 h-4 text-sky-600" />
            <h3 className="text-sm font-bold text-slate-900">Add New Unit</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Unit Name *
            </label>
            <input
              ref={inputRef}
              type="text"
              required
              placeholder="e.g., box, carton, kg, dozen, bundle"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 focus:ring-2 focus:ring-sky-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Saved in lowercase and immediately added to all unit dropdowns.
            </p>
          </div>

          <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center space-x-1.5 px-4 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-lg transition disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{loading ? 'Adding...' : 'Add Unit'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
