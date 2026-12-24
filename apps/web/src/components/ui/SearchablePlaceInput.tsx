'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { MapPin, X, Check, Plus } from 'lucide-react';

interface SearchablePlaceInputProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  places: string[];
  placeholder?: string;
  required?: boolean;
  label?: string;
  counts?: Record<string, number>;
  className?: string;
  autoFocus?: boolean;
  onAdvanceFocus?: () => void;
}

export default function SearchablePlaceInput({
  id,
  value,
  onChange,
  places,
  placeholder = 'Type to search or enter place / city...',
  required = false,
  label,
  counts,
  className = '',
  autoFocus = false,
  onAdvanceFocus,
}: SearchablePlaceInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Filter places based on search query
  const filteredPlaces = useMemo(() => {
    const q = (value || '').toLowerCase().trim();
    if (!q) {
      return places.slice(0, 15);
    }
    return places.filter((p) => p.toLowerCase().includes(q));
  }, [places, value]);

  const exactMatchExists = useMemo(() => {
    const q = (value || '').trim().toLowerCase();
    if (!q) return false;
    return places.some((p) => p.trim().toLowerCase() === q);
  }, [places, value]);

  // Keep highlighted item visible on keyboard nav
  useEffect(() => {
    if (isOpen && itemRefs.current[highlightedIndex]) {
      itemRefs.current[highlightedIndex]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [highlightedIndex, isOpen]);

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (placeName: string) => {
    onChange(placeName);
    setIsOpen(false);
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setIsOpen(true);
    setHighlightedIndex(0);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const total = filteredPlaces.length + (!exactMatchExists && value.trim() ? 1 : 0);

    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      setIsOpen(true);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (total > 0) {
        setHighlightedIndex((prev) => (prev + 1) % total);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (total > 0) {
        setHighlightedIndex((prev) => (prev - 1 + total) % total);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && total > 0) {
        if (highlightedIndex < filteredPlaces.length) {
          handleSelect(filteredPlaces[highlightedIndex]);
        } else {
          setIsOpen(false);
        }
      } else {
        setIsOpen(false);
      }
      if (onAdvanceFocus) {
        setTimeout(() => onAdvanceFocus(), 30);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className={`relative w-full ${className}`} ref={containerRef}>
      {label && (
        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        <span className="absolute left-3 text-slate-400 pointer-events-none">
          <MapPin className="w-4 h-4" />
        </span>
        <input
          id={id}
          ref={inputRef}
          type="text"
          required={required}
          autoFocus={autoFocus}
          placeholder={placeholder}
          value={value}
          onFocus={() => {
            setIsOpen(true);
            setHighlightedIndex(0);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
            setHighlightedIndex(0);
          }}
          onKeyDown={handleKeyDown}
          className="w-full pl-9 pr-8 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition"
        />

        {value ? (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2.5 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-100"
            title="Clear place"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : null}
      </div>

      {isOpen && (
        <div
          ref={listRef}
          className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-50 max-h-56 overflow-y-auto divide-y divide-slate-100 animate-in fade-in duration-100"
        >
          {filteredPlaces.length === 0 && !value.trim() ? (
            <div className="px-3 py-3 text-center text-xs text-slate-400 italic">
              Type to search or enter a city / place
            </div>
          ) : (
            <>
              {filteredPlaces.map((p, idx) => {
                const isSelected = value.trim().toLowerCase() === p.trim().toLowerCase();
                const isHighlighted = idx === highlightedIndex;
                const count = counts?.[p];

                return (
                  <div
                    key={p}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    onClick={() => handleSelect(p)}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    className={`px-3 py-2 cursor-pointer flex items-center justify-between text-xs transition ${
                      isHighlighted
                        ? 'bg-sky-50 text-sky-900 font-medium'
                        : isSelected
                        ? 'bg-slate-50 font-semibold text-slate-900'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center space-x-2 truncate">
                      <MapPin className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-sky-600' : 'text-slate-400'}`} />
                      <span className="truncate">{p}</span>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      {count !== undefined && (
                        <span className="text-[10px] text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded-full font-mono">
                          {count} {count === 1 ? 'account' : 'accounts'}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-sky-600" />}
                    </div>
                  </div>
                );
              })}

              {!exactMatchExists && value.trim() && (
                <div
                  ref={(el) => {
                    itemRefs.current[filteredPlaces.length] = el;
                  }}
                  onClick={() => handleSelect(value.trim())}
                  onMouseEnter={() => setHighlightedIndex(filteredPlaces.length)}
                  className={`px-3 py-2 cursor-pointer flex items-center space-x-2 text-xs transition border-t border-dashed border-slate-200 ${
                    highlightedIndex === filteredPlaces.length
                      ? 'bg-sky-100 text-sky-900 font-semibold'
                      : 'bg-sky-50/50 text-sky-700 hover:bg-sky-50'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                  <span className="truncate">
                    Use <strong className="font-bold underline">&quot;{value.trim()}&quot;</strong> as new place
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
