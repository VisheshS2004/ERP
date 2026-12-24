'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, Package, Check } from 'lucide-react';

interface ProductItem {
  id: string;
  name: string;
  sku?: string;
  baseUnitId?: string;
  baseUnitName?: string;
  units?: any[];
  stockQty?: number;
  formattedStock?: string;
}

interface SearchableProductInputProps {
  items: ProductItem[];
  selectedItemId: string;
  onSelect: (itemId: string) => void;
  placeholder?: string;
  onAdvanceFocus?: () => void;
  onEmptyEnter?: () => void;
  autoFocus?: boolean;
  tabIndex?: number;
  id?: string;
  inputRefForward?: React.RefObject<HTMLInputElement>;
}

export default function SearchableProductInput({
  items,
  selectedItemId,
  onSelect,
  placeholder = 'Type item / product name...',
  onAdvanceFocus,
  onEmptyEnter,
  autoFocus = false,
  tabIndex,
  id,
  inputRefForward,
}: SearchableProductInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    openUpwards: boolean;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const selectedItem = items.find((i) => i.id === selectedItemId);

  const formatItemDisplay = (it?: ProductItem) => {
    if (!it) return '';
    return it.sku ? `${it.name} (${it.sku})` : it.name;
  };

  // Synchronize query when selectedItem changes
  useEffect(() => {
    if (selectedItem) {
      setQuery(formatItemDisplay(selectedItem));
    } else if (!isOpen) {
      setQuery('');
    }
  }, [selectedItemId, selectedItem, isOpen]);

  // Filter products by search query (matching name or SKU)
  const filtered = items.filter((it) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    const nameMatch = it.name.toLowerCase().includes(q);
    const skuMatch = (it.sku || '').toLowerCase().includes(q);
    const combinedMatch = `${it.name} ${it.sku || ''}`.toLowerCase().includes(q);
    return nameMatch || skuMatch || combinedMatch;
  });

  // Calculate dropdown viewport coordinates for portal rendering
  const updateCoords = useCallback(() => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUpwards = spaceBelow < 260 && rect.top > 260;

      const width = Math.max(rect.width, 320);
      let left = rect.left;
      if (left + width > window.innerWidth - 16) {
        left = Math.max(16, window.innerWidth - width - 16);
      }

      setCoords({
        top: openUpwards ? undefined : rect.bottom + 4,
        bottom: openUpwards ? window.innerHeight - rect.top + 4 : undefined,
        left,
        width,
        openUpwards,
      });
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      updateCoords();
      const handleScrollOrResize = () => {
        updateCoords();
      };
      window.addEventListener('scroll', handleScrollOrResize, true);
      window.addEventListener('resize', handleScrollOrResize);
      return () => {
        window.removeEventListener('scroll', handleScrollOrResize, true);
        window.removeEventListener('resize', handleScrollOrResize);
      };
    }
  }, [isOpen, updateCoords]);

  // Keep highlighted item visible in dropdown view
  useEffect(() => {
    if (isOpen && itemRefs.current[highlightedIndex]) {
      itemRefs.current[highlightedIndex]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    }
  }, [highlightedIndex, isOpen]);

  // Handle outside click (aware of portal dropdown)
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!dropdownRef.current || !dropdownRef.current.contains(target))
      ) {
        setIsOpen(false);
        if (selectedItem) {
          setQuery(formatItemDisplay(selectedItem));
        } else {
          setQuery('');
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [selectedItem]);

  const handleSelect = (itemId: string) => {
    onSelect(itemId);
    const chosen = items.find((i) => i.id === itemId);
    setQuery(formatItemDisplay(chosen));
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
    setHighlightedIndex(0);
    setTimeout(() => (inputRefForward?.current || inputRef.current)?.focus(), 50);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const PAGE_STEP = 5;
    const totalItems = filtered.length || 1;

    if (!isOpen && (e.key === 'ArrowDown' || e.key === 'PageDown')) {
      setIsOpen(true);
      updateCoords();
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev - 1 + totalItems) % totalItems);
    } else if (e.key === 'PageDown') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.min(totalItems - 1, prev + PAGE_STEP));
    } else if (e.key === 'PageUp') {
      e.preventDefault();
      setHighlightedIndex((prev) => Math.max(0, prev - PAGE_STEP));
    } else if (e.key === 'Home' && e.ctrlKey) {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === 'End' && e.ctrlKey) {
      e.preventDefault();
      setHighlightedIndex(totalItems - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && filtered[highlightedIndex]) {
        handleSelect(filtered[highlightedIndex].id);
      } else if (!query.trim()) {
        if (onEmptyEnter) onEmptyEnter();
        else if (onAdvanceFocus) onAdvanceFocus();
      } else if (filtered[0]) {
        handleSelect(filtered[0].id);
      } else if (onAdvanceFocus) {
        onAdvanceFocus();
      }
    } else if (e.key === 'Tab') {
      if (isOpen && filtered.length > 0 && query.trim() && !selectedItem) {
        handleSelect(filtered[highlightedIndex || 0].id);
      }
      setIsOpen(false);
      if (!e.shiftKey) {
        if (!query.trim() && onEmptyEnter) {
          e.preventDefault();
          onEmptyEnter();
        } else if (onAdvanceFocus) {
          e.preventDefault();
          onAdvanceFocus();
        }
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <div className="relative flex items-center">
        <input
          ref={inputRef}
          type="text"
          value={query}
          id={id}
          tabIndex={tabIndex}
          autoFocus={autoFocus}
          placeholder={placeholder}
          onFocus={() => {
            setIsOpen(true);
            setHighlightedIndex(0);
            updateCoords();
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setHighlightedIndex(0);
            updateCoords();
            if (!e.target.value) {
              onSelect('');
            }
          }}
          onKeyDown={handleKeyDown}
          className={`w-full px-2.5 py-1.5 pr-8 border rounded text-sm bg-white transition focus:outline-none focus:ring-2 focus:ring-sky-500 ${
            selectedItem ? 'border-sky-500 font-semibold text-slate-900 bg-sky-50/20' : 'border-slate-300'
          }`}
        />

        {query ? (
          <button
            type="button"
            onClick={handleClear}
            className="absolute right-2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-100"
            title="Clear item"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 pointer-events-none" />
        )}
      </div>

      {/* Suggestion Dropdown rendered via Portal to prevent table clipping & right scrollbars */}
      {mounted &&
        isOpen &&
        coords &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              left: `${coords.left}px`,
              width: `${coords.width}px`,
              zIndex: 99999,
              maxHeight: '280px',
              scrollbarWidth: 'thin',
              scrollbarColor: '#94a3b8 #f8fafc',
            }}
            className="bg-white border border-slate-200 rounded-xl shadow-2xl overflow-y-auto flex flex-col divide-y divide-slate-100 animate-in fade-in duration-100"
          >
            {filtered.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400">
                No matching products for "{query}".
              </div>
            ) : (
              <div className="divide-y divide-slate-100 overflow-y-auto max-h-56">
                {filtered.map((item, idx) => {
                  const isSelected = item.id === selectedItemId;
                  const isHighlighted = idx === highlightedIndex;

                  return (
                    <div
                      key={item.id}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelect(item.id);
                      }}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={`px-3 py-2 text-xs cursor-pointer flex items-center justify-between transition ${
                        isHighlighted ? 'bg-sky-50 text-sky-900' : isSelected ? 'bg-slate-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center space-x-2">
                        <div className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                          <Package className="w-3.5 h-3.5 text-sky-600" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-1.5">
                            <p className="font-bold text-slate-900 text-xs">{item.name}</p>
                            {item.sku && (
                              <span className="text-[11px] font-mono font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                                {item.sku}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            Unit: {item.baseUnitName || item.baseUnitId || 'Standard'}
                            {item.stockQty !== undefined ? ` • In Stock: ${item.stockQty}` : ''}
                          </p>
                        </div>
                      </div>

                      {isSelected && <Check className="w-4 h-4 text-sky-600 shrink-0" />}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Keyboard shortcut footer */}
            {filtered.length > 0 && (
              <div className="sticky bottom-0 bg-slate-50/95 backdrop-blur-xs border-t border-slate-200 px-3 py-1.5 text-[11px] text-slate-500 flex items-center justify-between font-sans shrink-0">
                <div className="flex items-center space-x-2">
                  <span>
                    <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px]">PgUp</kbd> / <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px]">PgDn</kbd> Navigate
                  </span>
                  <span>
                    <kbd className="px-1 py-0.5 bg-white border border-slate-300 rounded font-mono text-[10px]">↵ Enter</kbd> Select
                  </span>
                </div>
                <span className="font-semibold text-slate-600 font-mono text-[10px]">{filtered.length} items</span>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

