'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, X, Check, Store } from 'lucide-react';

interface Vendor {
  id: string;
  name: string;
  place?: string;
  phone?: string;
  currentBalance?: number;
}

interface SearchableVendorSelectProps {
  vendors: Vendor[];
  selectedId: string;
  onSelect: (vendorId: string) => void;
  label?: string;
  required?: boolean;
  placeholder?: string;
  onAdvanceFocus?: () => void;
  autoFocus?: boolean;
  tabIndex?: number;
  id?: string;
}

export default function SearchableVendorSelect({
  vendors,
  selectedId,
  onSelect,
  label = 'Vendor / Supplier',
  required = false,
  placeholder = 'Type to search vendor name, phone, or place...',
  onAdvanceFocus,
  autoFocus = false,
  tabIndex,
  id,
}: SearchableVendorSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedVendor = vendors.find((v) => v.id === selectedId);

  const formatVendorDisplay = (v?: Vendor) => {
    if (!v) return '';
    return v.place ? `${v.name} (${v.place})` : v.name;
  };

  // Synchronize input display with selected vendor
  useEffect(() => {
    if (selectedVendor) {
      setQuery(formatVendorDisplay(selectedVendor));
    } else if (!isOpen) {
      setQuery('');
    }
  }, [selectedId, selectedVendor, isOpen]);

  // Filter vendors by name, place, or phone
  const filteredVendors = vendors.filter((v) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      v.name.toLowerCase().includes(q) ||
      (v.place && v.place.toLowerCase().includes(q)) ||
      (v.phone && v.phone.toLowerCase().includes(q)) ||
      `${v.name} ${v.place || ''} ${v.phone || ''}`.toLowerCase().includes(q)
    );
  });

  // Close on outside click without auto-selecting
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        if (selectedVendor) {
          setQuery(formatVendorDisplay(selectedVendor));
        } else {
          setQuery('');
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedVendor]);

  const handleSelect = (id: string) => {
    onSelect(id);
    const chosen = vendors.find((v) => v.id === id);
    setQuery(formatVendorDisplay(chosen));
    setIsOpen(false);
    if (onAdvanceFocus) {
      setTimeout(() => onAdvanceFocus(), 30);
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect('');
    setQuery('');
    setIsOpen(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      setIsOpen(true);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % (filteredVendors.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + (filteredVendors.length || 1)) % (filteredVendors.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && filteredVendors[highlightedIndex]) {
        handleSelect(filteredVendors[highlightedIndex].id);
      } else if (!query.trim() && onAdvanceFocus) {
        onAdvanceFocus();
      } else if (filteredVendors[0]) {
        handleSelect(filteredVendors[0].id);
      } else if (onAdvanceFocus) {
        onAdvanceFocus();
      }
    } else if (e.key === 'Tab') {
      if (isOpen && filteredVendors.length > 0 && query.trim() && !selectedVendor) {
        handleSelect(filteredVendors[highlightedIndex || 0].id);
      }
      setIsOpen(false);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      {label && (
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      {/* Direct single input field */}
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          id={id}
          tabIndex={tabIndex}
          autoFocus={autoFocus}
          value={query}
          placeholder={placeholder}
          onFocus={() => {
            setIsOpen(true);
            setHighlightedIndex(0);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setHighlightedIndex(0);
            if (!e.target.value) {
              onSelect('');
            }
          }}
          onKeyDown={handleKeyDown}
          className={`w-full h-[38px] pl-3 pr-8 border rounded-lg text-sm bg-white transition focus:outline-none focus:ring-2 focus:ring-sky-500 ${
            selectedVendor
              ? 'border-sky-500 font-semibold text-slate-900 bg-sky-50/20'
              : 'border-slate-300'
          }`}
        />

        {query ? (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-100"
            title="Clear selection"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
        )}
      </div>

      {/* Direct Suggestions Dropdown */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto divide-y divide-slate-100 animate-in fade-in duration-100 min-w-[260px]">
          {filteredVendors.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-400">
              No vendor matching "{query}".
            </div>
          ) : (
            filteredVendors.map((v, idx) => {
              const isSelected = v.id === selectedId;
              const isHighlighted = idx === highlightedIndex;

              return (
                <div
                  key={v.id}
                  onClick={() => handleSelect(v.id)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={`px-3 py-2 text-xs cursor-pointer flex items-center justify-between transition ${
                    isHighlighted ? 'bg-sky-50 text-sky-900' : isSelected ? 'bg-slate-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center space-x-2.5">
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 font-bold text-xs ${
                        isSelected ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {v.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <p className="font-bold text-slate-900 text-xs">{v.name}</p>
                        {v.place && (
                          <span className="text-[10px] text-slate-500 bg-slate-100 px-1 py-0.2 rounded">
                            {v.place}
                          </span>
                        )}
                        {v.phone && (
                          <span className="text-[10px] text-slate-400">
                            {v.phone}
                          </span>
                        )}
                      </div>
                      {v.currentBalance !== undefined && (
                        <p
                          className={`text-[10px] font-medium ${
                            Number(v.currentBalance) > 0 ? 'text-rose-600' : 'text-slate-500'
                          }`}
                        >
                          Payable: ₹ {Number(v.currentBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </p>
                      )}
                    </div>
                  </div>

                  {isSelected && <Check className="w-4 h-4 text-sky-600 shrink-0" />}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
