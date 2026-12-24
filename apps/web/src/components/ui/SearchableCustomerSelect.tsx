'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Search, X, User, Check } from 'lucide-react';

interface Customer {
  id: string;
  name: string;
  place: string;
  currentBalance?: number;
}

interface SearchableCustomerSelectProps {
  customers: Customer[];
  selectedId: string;
  onSelect: (customerId: string) => void;
  label?: string;
  required?: boolean;
  placeholder?: string;
  hideWalkin?: boolean;
  onAdvanceFocus?: () => void;
  autoFocus?: boolean;
  tabIndex?: number;
  id?: string;
}

export default function SearchableCustomerSelect({
  customers,
  selectedId,
  onSelect,
  label = 'Customer / Account',
  required = false,
  placeholder = 'Type to search customer name or place...',
  hideWalkin = false,
  onAdvanceFocus,
  autoFocus = false,
  tabIndex,
  id,
}: SearchableCustomerSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedCustomer = customers.find((c) => c.id === selectedId);

  const formatCustomerDisplay = (c?: Customer) => {
    if (!c) return '';
    return c.place ? `${c.name} (${c.place})` : c.name;
  };

  // Synchronize input display with selected customer
  useEffect(() => {
    if (selectedCustomer) {
      setQuery(formatCustomerDisplay(selectedCustomer));
    } else if (!isOpen) {
      setQuery('');
    }
  }, [selectedId, selectedCustomer, isOpen]);

  // Filter customers by name or place
  const filteredCustomers = customers.filter((c) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (c.place && c.place.toLowerCase().includes(q)) ||
      `${c.name} ${c.place || ''}`.toLowerCase().includes(q)
    );
  });

  // Close on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        if (selectedCustomer) {
          setQuery(formatCustomerDisplay(selectedCustomer));
        } else {
          setQuery('');
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedCustomer]);

  const handleSelect = (id: string) => {
    onSelect(id);
    const chosen = customers.find((c) => c.id === id);
    setQuery(formatCustomerDisplay(chosen));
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

  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Keep highlighted customer in view
  useEffect(() => {
    if (isOpen && itemRefs.current[highlightedIndex]) {
      itemRefs.current[highlightedIndex]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [highlightedIndex, isOpen]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const PAGE_STEP = 5;
    const total = filteredCustomers.length || 1;

    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'PageDown')) {
      setIsOpen(true);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % total);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + total) % total);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(total - 1, prev + PAGE_STEP));
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(0, prev - PAGE_STEP));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && filteredCustomers[highlightedIndex]) {
        handleSelect(filteredCustomers[highlightedIndex].id);
      } else if (!query.trim() && onAdvanceFocus) {
        onAdvanceFocus();
      } else if (filteredCustomers[0]) {
        handleSelect(filteredCustomers[0].id);
      } else if (onAdvanceFocus) {
        onAdvanceFocus();
      }
    } else if (e.key === 'Tab') {
      if (isOpen && filteredCustomers.length > 0 && query.trim() && !selectedCustomer) {
        handleSelect(filteredCustomers[highlightedIndex || 0].id);
      }
      setIsOpen(false);
      if (!e.shiftKey && onAdvanceFocus) {
        e.preventDefault();
        onAdvanceFocus();
      }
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

      {/* Direct single input field - user types directly here */}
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
            selectedCustomer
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

      {/* Direct Suggestions Dropdown (NO nested input) */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-60 overflow-y-auto divide-y divide-slate-100 animate-in fade-in duration-100 min-w-[260px]">
          {/* Walk-in Cash Option */}
          {!hideWalkin && (
            <div
              onClick={() => handleSelect('')}
              className={`px-3 py-2.5 hover:bg-sky-50 cursor-pointer flex items-center justify-between text-xs transition ${
                !selectedId ? 'bg-sky-50 font-semibold text-sky-800' : 'text-slate-700'
              }`}
            >
              <div className="flex items-center space-x-2">
                <div className="w-6 h-6 rounded-md bg-slate-100 text-slate-500 flex items-center justify-center text-xs font-bold shrink-0">
                  ₹
                </div>
                <div>
                  <p className="font-bold text-slate-900 text-xs">-- Walk-in Cash Customer --</p>
                  <p className="text-[11px] text-slate-400">Direct cash invoice without ledger debt</p>
                </div>
              </div>
              {!selectedId && <Check className="w-4 h-4 text-sky-600 shrink-0" />}
            </div>
          )}

          {/* Filtered Customer List */}
          {filteredCustomers.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-400">
              No customer matching "{query}".
            </div>
          ) : (
            filteredCustomers.map((c, idx) => {
              const isSelected = c.id === selectedId;
              const isHighlighted = idx === highlightedIndex;

              return (
                <div
                  key={c.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  onClick={() => handleSelect(c.id)}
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
                      {c.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center space-x-1.5">
                        <p className="font-bold text-slate-900 text-xs">{c.name}</p>
                        {c.place && (
                          <span className="text-[10px] text-slate-500 bg-slate-100 px-1 py-0.2 rounded">
                            {c.place}
                          </span>
                        )}
                      </div>
                      {c.currentBalance !== undefined && Number(c.currentBalance) > 0 && (
                        <p className="text-[10px] text-amber-600 font-medium">
                          Due: ₹ {Number(c.currentBalance).toLocaleString('en-IN')}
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

