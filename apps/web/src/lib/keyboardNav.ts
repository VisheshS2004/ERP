'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Focuses an element by ID safely with optional text selection
 */
export function focusElement(id: string, select = true) {
  if (typeof document === 'undefined') return;
  const el = document.getElementById(id);
  if (el) {
    el.focus();
    if (select && (el as any).select && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) {
      (el as any).select();
    }
  }
}

/**
 * Moves focus to the next logical form control on Enter keypress
 */
export function handleEnterAsTab(
  e: React.KeyboardEvent<HTMLElement>,
  options?: {
    nextElementId?: string;
    onEnterAction?: () => void;
    allowTextareaEnter?: boolean;
  }
) {
  if (e.key !== 'Enter') return;

  // Don't intercept Enter in multiline textarea unless explicit
  const target = e.target as HTMLElement;
  if (target.tagName === 'TEXTAREA' && !options?.allowTextareaEnter && !e.ctrlKey) {
    return;
  }

  // Ctrl+Enter or Cmd+Enter usually means submit
  if (e.ctrlKey || e.metaKey) {
    return;
  }

  e.preventDefault();

  if (options?.onEnterAction) {
    options.onEnterAction();
    return;
  }

  if (options?.nextElementId) {
    const nextEl = document.getElementById(options.nextElementId);
    if (nextEl) {
      (nextEl as HTMLElement).focus();
      if ((nextEl as any).select) (nextEl as any).select();
      return;
    }
  }

  // Default: find next focusable element in same form or container
  focusNextElement(target);
}

/**
 * Finds and focuses the next focusable element in DOM
 */
export function focusNextElement(currentElement: HTMLElement) {
  const focusableSelector =
    'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])';
  
  const form = currentElement.closest('form') || document.body;
  const focusables = Array.from(form.querySelectorAll<HTMLElement>(focusableSelector)).filter(
    (el) => el.offsetParent !== null && !el.hasAttribute('aria-hidden')
  );

  const index = focusables.indexOf(currentElement);
  if (index > -1 && index + 1 < focusables.length) {
    const next = focusables[index + 1];
    next.focus();
    if ((next as any).select && next.tagName === 'INPUT') {
      (next as any).select();
    }
  }
}

/**
 * Hook to support Alt+1, Alt+2, Alt+3 tab switching and global ERP shortcuts
 */
export function useErpShortcuts(options: {
  tabs?: { key: string; name: string }[];
  activeTab?: string;
  setActiveTab?: (tab: any) => void;
  onSave?: () => void;
  onNew?: () => void;
  onCancel?: () => void;
  onSearch?: () => void;
  customKeys?: { [key: string]: () => void };
}) {
  const router = useRouter();

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // 1. Tab switching: Alt+1, Alt+2, Alt+3, Alt+4
      if (e.altKey && options.tabs && options.setActiveTab) {
        const num = parseInt(e.key, 10);
        if (!isNaN(num) && num >= 1 && num <= options.tabs.length) {
          e.preventDefault();
          options.setActiveTab(options.tabs[num - 1].key);
          return;
        }
      }

      // 2. Alt+S or Ctrl+S: Save / Submit
      if ((e.altKey && e.key.toLowerCase() === 's') || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's')) {
        if (options.onSave) {
          e.preventDefault();
          options.onSave();
          return;
        }
      }

      // 3. Alt+N: New Item / New Transaction / New Transporter
      if (e.altKey && e.key.toLowerCase() === 'n') {
        if (options.onNew) {
          e.preventDefault();
          options.onNew();
          return;
        }
      }

      // 4. Custom Alt+key triggers (e.g. Alt+P for payout)
      if (e.altKey && options.customKeys && options.customKeys[e.key.toLowerCase()]) {
        e.preventDefault();
        options.customKeys[e.key.toLowerCase()]();
        return;
      }

      // 5. Slash '/' or Alt+F for search (when not in an input/textarea)
      if (options.onSearch) {
        const target = e.target as HTMLElement;
        const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
        if ((e.key === '/' && !isInput) || (e.altKey && e.key.toLowerCase() === 'f')) {
          e.preventDefault();
          options.onSearch();
          return;
        }
      }

      // 6. Escape: Cancel / Close modal
      if (e.key === 'Escape') {
        if (options.onCancel) {
          options.onCancel();
        }
      }

      // 7. Global Navigation Hotkeys (Alt+B: Billing, Alt+I: Inventory, Alt+C: Customers, Alt+V: Vendors, Alt+T: Transporters, Alt+R: Reports, Alt+D: Dashboard)
      if (e.altKey && !e.ctrlKey && !e.shiftKey) {
        const k = e.key.toLowerCase();
        if (k === 'b') { e.preventDefault(); router.push('/billing'); }
        else if (k === 'i') { e.preventDefault(); router.push('/inventory'); }
        else if (k === 'c') { e.preventDefault(); router.push('/customers'); }
        else if (k === 'v') { e.preventDefault(); router.push('/vendors'); }
        else if (k === 't') { e.preventDefault(); router.push('/transporters'); }
        else if (k === 'r') { e.preventDefault(); router.push('/reports'); }
        else if (k === 'd') { e.preventDefault(); router.push('/'); }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [options, router]);
}
