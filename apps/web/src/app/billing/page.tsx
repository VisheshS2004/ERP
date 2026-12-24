'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  Receipt,
  Plus,
  Trash2,
  Printer,
  Calendar,
  CheckCircle2,
  AlertCircle,
  X,
  CreditCard,
  Banknote,
  Search,
  Edit2,
} from 'lucide-react';
import SearchableCustomerSelect from '../../components/ui/SearchableCustomerSelect';
import SearchableProductInput from '../../components/ui/SearchableProductInput';
import { notifyTransactionSaved } from '../../components/ui/TransactionNotification';
import { handleEnterAsTab, focusElement, useErpShortcuts } from '../../lib/keyboardNav';

interface InvoiceLineItem {
  itemId: string;
  enteredQty: number;
  enteredUnitId: string;
  saleRate: number; // Dynamic rate entered at sale time
}

export default function BillingPage() {
  const { user, companyName } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'create' | 'history'>('create');
  const [loading, setLoading] = useState(true);

  // Filter state for history
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [historySearch, setHistorySearch] = useState('');

  // Invoice Form State
  const createInitialLineItems = (count = 2): InvoiceLineItem[] =>
    Array.from({ length: count }, () => ({
      itemId: '',
      enteredQty: 1,
      enteredUnitId: '',
      saleRate: 0,
    }));

  const [customerId, setCustomerId] = useState('');
  const [paymentType, setPaymentType] = useState<'CASH' | 'ON_ACCOUNT'>('ON_ACCOUNT');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [lineItems, setLineItems] = useState<InvoiceLineItem[]>(createInitialLineItems(2));

  // Status & Modal
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [printInvoice, setPrintInvoice] = useState<any | null>(null);

  // Edit Invoice Modal State
  const [editingInvoice, setEditingInvoice] = useState<any | null>(null);
  const [editCustomerId, setEditCustomerId] = useState('');
  const [editPaymentType, setEditPaymentType] = useState<'CASH' | 'ON_ACCOUNT'>('ON_ACCOUNT');
  const [editInvoiceDate, setEditInvoiceDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editLineItems, setEditLineItems] = useState<InvoiceLineItem[]>([]);
  const [editLoading, setEditLoading] = useState(false);
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editSuccess, setEditSuccess] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useErpShortcuts({
    tabs: [
      { key: 'create', name: 'Create Bill' },
      { key: 'history', name: 'Billed Invoices' },
    ],
    activeTab,
    setActiveTab,
    onSave: () => {
      if (activeTab === 'create') {
        formRef.current?.requestSubmit();
      }
    },
    onNew: () => {
      setActiveTab('create');
      setTimeout(() => focusElement('billing-paymode-account'), 50);
    },
    onCancel: () => {
      if (editingInvoice) setEditingInvoice(null);
      if (printInvoice) setPrintInvoice(null);
    },
  });

  // Automatically focus the first input on Billing page (On Account button)
  useEffect(() => {
    if (activeTab === 'create') {
      const timer = setTimeout(() => {
        focusElement('billing-paymode-account');
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [activeTab]);

  useEffect(() => {
    loadData();
  }, [startDate, endDate]);

  async function loadData() {
    try {
      setLoading(true);
      const [itemsData, unitsData, customersData, invoicesData] = await Promise.all([
        api.inventory.getItems(),
        api.inventory.getUnits(),
        api.billing.getCustomers(),
        api.billing.getInvoices({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
      ]);
      setItems(itemsData);
      setUnits(unitsData);
      setCustomers(customersData);
      setInvoices(invoicesData);
    } catch (err) {
      console.error('Failed to load billing data:', err);
    } finally {
      setLoading(false);
    }
  }

  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      { itemId: '', enteredQty: 1, enteredUnitId: '', saleRate: 0 },
    ]);
  };

  const updateLineItem = (index: number, field: keyof InvoiceLineItem, value: any) => {
    setLineItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };

      // If user selected an item and unit isn't set, set to default base unit
      if (field === 'itemId') {
        const item = items.find((i) => i.id === value);
        if (item) {
          updated[index].enteredUnitId = item.baseUnitId;
        }
      }

      return updated;
    });
  };

  const removeLineItem = (index: number) => {
    setLineItems((prev) => {
      if (prev.length <= 1) {
        return [{ itemId: '', enteredQty: 1, enteredUnitId: '', saleRate: 0 }];
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const calculateSubtotal = () => {
    return lineItems.reduce((acc, item) => {
      return acc + (Number(item.enteredQty) || 0) * (Number(item.saleRate) || 0);
    }, 0);
  };

  const openEditModal = async (invoiceId: string) => {
    try {
      setEditLoading(true);
      setEditError(null);
      setEditSuccess(null);
      const invoice = await api.billing.getInvoice(invoiceId);
      if (!invoice) {
        alert('Invoice not found');
        return;
      }
      setEditingInvoice(invoice);
      setEditCustomerId(invoice.customerId || '');
      setEditPaymentType(invoice.paymentType);
      setEditInvoiceDate(new Date(invoice.date).toISOString().slice(0, 10));
      setEditNotes(invoice.notes || '');
      setEditLineItems(
        invoice.items && invoice.items.length > 0
          ? invoice.items.map((it: any) => ({
              itemId: it.itemId,
              enteredQty: Number(it.enteredQty),
              enteredUnitId: it.unitId,
              saleRate: Number(it.saleRate),
            }))
          : [{ itemId: '', enteredQty: 1, enteredUnitId: '', saleRate: 0 }]
      );
    } catch (err: any) {
      alert(err.message || 'Failed to load invoice details for editing');
    } finally {
      setEditLoading(false);
    }
  };

  const addEditLineItem = () => {
    setEditLineItems((prev) => [
      ...prev,
      { itemId: '', enteredQty: 1, enteredUnitId: '', saleRate: 0 },
    ]);
  };

  const updateEditLineItem = (index: number, field: keyof InvoiceLineItem, value: any) => {
    setEditLineItems((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      if (field === 'itemId') {
        const item = items.find((i) => i.id === value);
        if (item) {
          updated[index].enteredUnitId = item.baseUnitId;
        }
      }
      return updated;
    });
  };

  const removeEditLineItem = (index: number) => {
    setEditLineItems((prev) => {
      if (prev.length <= 1) {
        return [{ itemId: '', enteredQty: 1, enteredUnitId: '', saleRate: 0 }];
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const calculateEditSubtotal = () => {
    return editLineItems.reduce((acc, item) => {
      if (!item.itemId) return acc;
      return acc + (Number(item.enteredQty) || 0) * (Number(item.saleRate) || 0);
    }, 0);
  };

  const handleUpdateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingInvoice) return;
    setEditError(null);
    setEditSuccess(null);

    if (editPaymentType === 'ON_ACCOUNT' && !editCustomerId) {
      setEditError('Please select a Customer for On-Account credit sales.');
      return;
    }

    const validItems = editLineItems.filter((i) => i.itemId && Number(i.enteredQty) > 0 && Number(i.saleRate) >= 0);
    if (validItems.length === 0) {
      setEditError('Please add at least one item with valid quantity and sale rate.');
      return;
    }

    try {
      setEditSubmitting(true);
      await api.billing.updateInvoice(editingInvoice.id, {
        customerId: editPaymentType === 'ON_ACCOUNT' ? editCustomerId : null,
        paymentType: editPaymentType,
        date: editInvoiceDate,
        notes: editNotes,
        items: validItems.map((i) => ({
          itemId: i.itemId,
          enteredQty: Number(i.enteredQty),
          enteredUnitId: i.enteredUnitId,
          saleRate: Number(i.saleRate),
        })),
      });

      notifyTransactionSaved('Invoice Updated', `Invoice #${editingInvoice.invoiceNumber} saved in database with stock & audit updates`);
      setEditSuccess('Invoice updated successfully! Stock, balances, and audit records updated.');
      await loadData();
      setTimeout(() => {
        setEditingInvoice(null);
        setEditSuccess(null);
      }, 1200);
    } catch (err: any) {
      setEditError(err.message || 'Failed to update invoice');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleGenerateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    // Validate
    if (paymentType === 'ON_ACCOUNT' && !customerId) {
      setFormError('Please select a Customer for On-Account credit sales.');
      return;
    }

    const validItems = lineItems.filter((i) => i.itemId && i.enteredQty > 0 && i.saleRate > 0);
    if (validItems.length === 0) {
      setFormError('Please add at least one item with valid quantity and sale rate.');
      return;
    }

    try {
      const invoice = await api.billing.createInvoice({
        customerId: customerId || undefined,
        paymentType,
        date: invoiceDate,
        notes,
        items: validItems.map((i) => ({
          itemId: i.itemId,
          enteredQty: Number(i.enteredQty),
          enteredUnitId: i.enteredUnitId,
          saleRate: Number(i.saleRate),
        })),
      });

      notifyTransactionSaved('Invoice Saved', `Invoice #${invoice.invoiceNumber} (₹${Number(invoice.totalAmount).toLocaleString('en-IN')}) saved in database`);
      setFormSuccess(`Invoice #${invoice.invoiceNumber} created successfully!`);
      setPrintInvoice(invoice);

      // Reset form
      setCustomerId('');
      setPaymentType('ON_ACCOUNT');
      setNotes('');
      setLineItems(createInitialLineItems(2));
      loadData();
    } catch (err: any) {
      setFormError(err.message || 'Failed to generate invoice');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const filteredInvoices = invoices.filter((inv) => {
    const q = historySearch.toLowerCase().trim();
    if (!q) return true;
    const invNo = (inv.invoiceNumber || '').toLowerCase();
    const custName = (inv.customerName || '').toLowerCase();
    const custPlace = (inv.customerPlace || '').toLowerCase();
    const paymentMode = (inv.paymentType === 'CASH' ? 'cash' : 'on account').toLowerCase();
    return invNo.includes(q) || custName.includes(q) || custPlace.includes(q) || paymentMode.includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between no-print">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
            <Receipt className="w-5 h-5 text-sky-600" />
            <span>Billing & Invoice Counter</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Dynamic rate entry POS billing, Cash or Customer Account ledgers, and thermal receipt printing.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setActiveTab('create')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center space-x-1.5 ${
              activeTab === 'create'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>Create Bill</span>
            <kbd className={`px-1 py-0.2 rounded text-[10px] font-mono ${activeTab === 'create' ? 'bg-sky-700/80 text-white' : 'bg-slate-100 text-slate-500'}`}>Alt+1</kbd>
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setActiveTab('history')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center space-x-1.5 ${
              activeTab === 'history'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span>Billed Invoices</span>
            <kbd className={`px-1 py-0.2 rounded text-[10px] font-mono ${activeTab === 'history' ? 'bg-sky-700/80 text-white' : 'bg-slate-100 text-slate-500'}`}>Alt+2</kbd>
          </button>
        </div>
      </div>

      {/* CREATE BILL TAB */}
      {activeTab === 'create' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm no-print">
          {formError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
          {formSuccess && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{formSuccess}</span>
            </div>
          )}

          <form ref={formRef} onSubmit={handleGenerateInvoice} className="space-y-6">
            {/* Top Bar: Payment Mode & Customer & Date in a Single Line */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col md:flex-row items-stretch md:items-end gap-4">
              {/* Payment Mode (Cash vs On Account) */}
              <div className="shrink-0">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Payment Mode *
                </label>
                <div className="flex items-center space-x-1.5 h-[38px] bg-white p-1 rounded-lg border border-slate-300 shadow-2xs">
                  <button
                    type="button"
                    id="billing-paymode-account"
                    onClick={() => {
                      setPaymentType('ON_ACCOUNT');
                      setTimeout(() => focusElement('billing-customer'), 30);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab' && !e.shiftKey) {
                        e.preventDefault();
                        focusElement('billing-paymode-cash');
                      } else if (e.key === 'Tab' && e.shiftKey) {
                        e.preventDefault();
                        focusElement('generate-bill-button');
                      } else if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPaymentType('ON_ACCOUNT');
                        setTimeout(() => focusElement('billing-customer'), 30);
                      } else if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        focusElement('billing-paymode-cash');
                      }
                    }}
                    className={`flex items-center space-x-1.5 h-full px-3.5 rounded-md text-xs font-bold transition focus:ring-2 focus:ring-sky-500 focus:outline-none ${
                      paymentType === 'ON_ACCOUNT'
                        ? 'bg-amber-600 text-white shadow-sm ring-2 ring-amber-500/50'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>On Account</span>
                  </button>

                  <button
                    type="button"
                    id="billing-paymode-cash"
                    onClick={() => {
                      setPaymentType('CASH');
                      setCustomerId('');
                      setTimeout(() => focusElement('billing-date'), 30);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Tab' && !e.shiftKey) {
                        e.preventDefault();
                        if (paymentType === 'ON_ACCOUNT') {
                          focusElement('billing-customer');
                        } else {
                          focusElement('billing-date');
                        }
                      } else if (e.key === 'Tab' && e.shiftKey || e.key === 'ArrowLeft') {
                        e.preventDefault();
                        focusElement('billing-paymode-account');
                      } else if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPaymentType('CASH');
                        setCustomerId('');
                        setTimeout(() => focusElement('billing-date'), 30);
                      }
                    }}
                    className={`flex items-center space-x-1.5 h-full px-3.5 rounded-md text-xs font-bold transition focus:ring-2 focus:ring-sky-500 focus:outline-none ${
                      paymentType === 'CASH'
                        ? 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-500/50'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>Cash Bill</span>
                  </button>
                </div>
              </div>

              {/* Searchable Customer Selector (ONLY if On Account) */}
              {paymentType === 'ON_ACCOUNT' && (
                <div className="flex-1 min-w-[240px]">
                  <SearchableCustomerSelect
                    id="billing-customer"
                    customers={customers}
                    selectedId={customerId}
                    onSelect={(id) => setCustomerId(id)}
                    label="Customer / Account *"
                    placeholder="Type to search customer name or place..."
                    hideWalkin={true}
                    required={true}
                    onAdvanceFocus={() => focusElement('billing-date')}
                  />
                </div>
              )}

              {/* Date */}
              <div className="w-full md:w-44 shrink-0">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Billing Date *
                </label>
                <input
                  id="billing-date"
                  type="date"
                  required
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
                      e.preventDefault();
                      focusElement('row-0-product');
                    } else if (e.key === 'Tab' && e.shiftKey) {
                      e.preventDefault();
                      if (paymentType === 'ON_ACCOUNT') {
                        focusElement('billing-customer');
                      } else {
                        focusElement('billing-paymode-cash');
                      }
                    }
                  }}
                  className="w-full h-[38px] px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Line Items Table */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">Bill Items</h3>
                <span className="text-[11px] text-slate-400">
                  Navigate seamlessly with <kbd className="font-mono bg-slate-100 border px-1 rounded">Enter</kbd> or <kbd className="font-mono bg-slate-100 border px-1 rounded">Tab</kbd>
                </span>
              </div>

              <div className="overflow-x-auto overflow-y-hidden border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-slate-700 text-xs uppercase tracking-wider">
                      <th className="py-2.5 px-3 font-semibold w-12 text-center">#</th>
                      <th className="py-2.5 px-3 font-semibold">Product Name (Type to search)</th>
                      <th className="py-2.5 px-3 font-semibold w-32">Unit</th>
                      <th className="py-2.5 px-3 font-semibold w-28">Quantity</th>
                      <th className="py-2.5 px-3 font-semibold w-32">Sale Rate (₹)</th>
                      <th className="py-2.5 px-3 font-semibold text-right w-36">Total (₹)</th>
                      <th className="py-2.5 px-3 font-semibold text-center w-12"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lineItems.map((line, idx) => {
                      const lineTotal = (Number(line.enteredQty) || 0) * (Number(line.saleRate) || 0);

                      return (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 text-xs font-bold text-slate-400 text-center">{idx + 1}</td>
                          <td className="py-2.5 px-3 min-w-[220px]">
                            <SearchableProductInput
                              id={`row-${idx}-product`}
                              items={items}
                              selectedItemId={line.itemId}
                              onSelect={(itemId) => updateLineItem(idx, 'itemId', itemId)}
                              placeholder="Type product name or SKU..."
                              onAdvanceFocus={() => focusElement(`row-${idx}-unit`)}
                              onEmptyEnter={() => focusElement('billing-notes')}
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <select
                              id={`row-${idx}-unit`}
                              required={Boolean(line.itemId)}
                              value={line.enteredUnitId}
                              onChange={(e) => updateLineItem(idx, 'enteredUnitId', e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
                                  e.preventDefault();
                                  focusElement(`row-${idx}-qty`);
                                } else if (e.key === 'Tab' && e.shiftKey) {
                                  e.preventDefault();
                                  focusElement(`row-${idx}-product`);
                                }
                              }}
                              className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm bg-white focus:ring-2 focus:ring-sky-500 focus:outline-none"
                            >
                              <option value="">-- Unit --</option>
                              {units.map((u) => (
                                <option key={u.id} value={u.id}>
                                  {u.name}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              id={`row-${idx}-qty`}
                              type="number"
                              step="0.01"
                              min="0.01"
                              required={Boolean(line.itemId)}
                              value={line.enteredQty || ''}
                              onChange={(e) => updateLineItem(idx, 'enteredQty', Number(e.target.value))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
                                  e.preventDefault();
                                  focusElement(`row-${idx}-rate`);
                                } else if (e.key === 'Tab' && e.shiftKey) {
                                  e.preventDefault();
                                  focusElement(`row-${idx}-unit`);
                                }
                              }}
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-3">
                            <input
                              id={`row-${idx}-rate`}
                              type="number"
                              step="0.01"
                              min="0"
                              required={Boolean(line.itemId)}
                              placeholder="Rate ₹"
                              value={line.saleRate || ''}
                              onChange={(e) => updateLineItem(idx, 'saleRate', Number(e.target.value))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
                                  e.preventDefault();
                                  if (idx === lineItems.length - 1) {
                                    addLineItem();
                                    setTimeout(() => focusElement(`row-${idx + 1}-product`), 60);
                                  } else {
                                    focusElement(`row-${idx + 1}-product`);
                                  }
                                } else if (e.key === 'Tab' && e.shiftKey) {
                                  e.preventDefault();
                                  focusElement(`row-${idx}-qty`);
                                }
                              }}
                              className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm font-semibold focus:ring-2 focus:ring-sky-500 focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                            ₹ {lineTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              tabIndex={-1}
                              onClick={() => removeLineItem(idx)}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded focus:ring-2 focus:ring-rose-500 focus:outline-none"
                              title="Clear / Remove Row"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Add Line Item Button at the end after the lines */}
              <div className="mt-3 flex items-center justify-between">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={addLineItem}
                  className="text-xs font-semibold text-sky-700 hover:text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-4 py-2 rounded-lg flex items-center space-x-1.5 transition shadow-2xs focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Line Item</span>
                </button>
                <span className="text-[11px] text-slate-400">
                  Tip: Extra unfilled rows are automatically excluded from the final invoice.
                </span>
              </div>
            </div>

            {/* Bottom: Notes & Grand Total & Submit */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-4 border-t border-slate-200">
              <div className="w-full md:max-w-md">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Invoice Notes / Terms
                </label>
                <textarea
                  id="billing-notes"
                  rows={2}
                  placeholder="e.g., Goods once sold will not be taken back."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' && !e.shiftKey) || (e.key === 'Tab' && !e.shiftKey)) {
                      e.preventDefault();
                      focusElement('generate-bill-button');
                    } else if (e.key === 'Tab' && e.shiftKey) {
                      e.preventDefault();
                      const lastIdx = lineItems.length - 1;
                      focusElement(`row-${lastIdx}-rate`);
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex flex-col items-end space-y-3">
                <div className="bg-slate-100 p-4 rounded-xl border border-slate-200 text-right min-w-[240px]">
                  <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold block">
                    Grand Total Amount
                  </span>
                  <span className="text-3xl font-extrabold text-slate-900 block mt-1">
                    ₹ {calculateSubtotal().toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                </div>

                <button
                  type="submit"
                  id="generate-bill-button"
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && !e.shiftKey) {
                      e.preventDefault();
                      focusElement('billing-paymode-account');
                    } else if (e.key === 'Tab' && e.shiftKey) {
                      e.preventDefault();
                      focusElement('billing-notes');
                    }
                  }}
                  className="w-full md:w-auto bg-sky-600 hover:bg-sky-700 text-white font-bold py-2.5 px-6 rounded-lg shadow-sm transition text-sm flex items-center justify-center space-x-2 focus:ring-2 focus:ring-sky-500 focus:ring-offset-2 focus:outline-none"
                >
                  <Printer className="w-4 h-4" />
                  <span>Generate & Print Bill</span>
                  <kbd className="ml-1.5 px-1.5 py-0.5 bg-sky-700 border border-sky-500 rounded text-[10px] font-mono">Alt+S</kbd>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* INVOICE HISTORY TAB */}
      {activeTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden space-y-4 no-print">
          {/* Search as you go & Date Filter Bar */}
          <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-50/50">
            {/* Search as you go input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Search as you go by customer name, place, or invoice #..."
                className="w-full pl-9 pr-8 py-2 text-xs border border-slate-300 rounded-lg bg-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition shadow-2xs font-medium"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => setHistorySearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
                  title="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Date Filter & Count */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-slate-600 flex items-center">
                  <Calendar className="w-3.5 h-3.5 mr-1 text-slate-500" />
                  Date:
                </span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-800 bg-white"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-800 bg-white"
                />
                {(startDate || endDate) && (
                  <button
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                    }}
                    className="text-sky-600 hover:text-sky-800 text-xs underline font-medium"
                  >
                    Clear Dates
                  </button>
                )}
              </div>

              <div className="bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-slate-600 font-semibold shadow-2xs whitespace-nowrap">
                {filteredInvoices.length} of {invoices.length} {invoices.length === 1 ? 'Invoice' : 'Invoices'}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Invoice #</th>
                  <th className="py-3 px-4 font-semibold">Customer</th>
                  <th className="py-3 px-4 font-semibold">Mode</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Amount</th>
                  <th className="py-3 px-4 font-semibold text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4 font-medium text-sky-600 font-mono">{inv.invoiceNumber}</td>
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {inv.customerName ? `${inv.customerName} (${inv.customerPlace})` : 'Walk-in Cash Customer'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                          inv.paymentType === 'CASH'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {inv.paymentType === 'CASH' ? 'Cash' : 'On Account'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">
                      {new Date(inv.date).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900">
                      ₹ {Number(inv.totalAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center space-x-1.5">
                        <button
                          onClick={async () => {
                            const full = await api.billing.getInvoice(inv.id);
                            setPrintInvoice(full);
                          }}
                          className="text-xs font-semibold text-sky-600 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-200 transition"
                        >
                          View / Print
                        </button>
                        <button
                          onClick={() => openEditModal(inv.id)}
                          disabled={editLoading}
                          className="text-xs font-semibold text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200 transition flex items-center space-x-1"
                        >
                          <Edit2 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {filteredInvoices.length === 0 && (
              <div className="py-12 px-4 text-center">
                <Search className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-700 text-sm">
                  {historySearch ? `No invoices found matching "${historySearch}"` : 'No invoices recorded yet for this filter.'}
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {historySearch
                    ? 'Try searching with a different customer name, place, or invoice number.'
                    : 'Generated invoices will show up here.'}
                </p>
                {historySearch && (
                  <button
                    type="button"
                    onClick={() => setHistorySearch('')}
                    className="mt-3 text-xs font-semibold text-sky-600 hover:text-sky-800 underline"
                  >
                    Clear search filter
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* INVOICE PRINT MODAL / VIEW (Supports standard A4 and 80mm thermal receipt) */}
      {printInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full p-6 max-h-[95vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 no-print">
              <h3 className="font-bold text-slate-900 text-lg">Invoice Preview & Print</h3>
              <div className="flex items-center space-x-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Now</span>
                </button>
                <button
                  onClick={() => setPrintInvoice(null)}
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Document Container */}
            <div className="p-6 text-slate-900 print-content">
              {/* Header */}
              <div className="text-center pb-4 border-b border-slate-300">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight">{companyName || 'Enterprise ERP'}</h2>
                <p className="text-xs text-slate-500 mt-0.5">Wholesale Distribution & Trading</p>
                <p className="text-sm font-semibold uppercase tracking-widest text-sky-700 mt-2">Tax Invoice / Bill</p>
              </div>

              {/* Invoice Meta */}
              <div className="grid grid-cols-2 gap-4 py-4 text-xs border-b border-slate-200">
                <div>
                  <p className="text-slate-500 font-medium">Billed To:</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">
                    {printInvoice.customerName || 'Walk-in Cash Customer'}
                  </p>
                  {printInvoice.customerPlace && (
                    <p className="text-slate-600 mt-0.5">{printInvoice.customerPlace}</p>
                  )}
                </div>

                <div className="text-right">
                  <p className="text-slate-500">Invoice No: <span className="font-mono font-bold text-slate-900">{printInvoice.invoiceNumber}</span></p>
                  <p className="text-slate-500 mt-1">
                    Date: <span className="font-semibold text-slate-900">{new Date(printInvoice.date).toLocaleDateString('en-IN')}</span>
                  </p>
                  <p className="text-slate-500 mt-1">
                    Payment Mode: <span className="font-bold uppercase text-slate-900">{printInvoice.paymentType === 'CASH' ? 'Cash' : 'On Account'}</span>
                  </p>
                </div>
              </div>

              {/* Line Items Table */}
              <table className="w-full text-left text-xs my-4 border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-800 text-slate-800 uppercase font-bold">
                    <th className="py-2">Item Description</th>
                    <th className="py-2 text-center">Unit</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Rate (₹)</th>
                    <th className="py-2 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {printInvoice.items?.map((it: any, i: number) => (
                    <tr key={i}>
                      <td className="py-2 font-medium">{it.itemName}</td>
                      <td className="py-2 text-center text-slate-600">{it.unitName}</td>
                      <td className="py-2 text-right font-semibold">{Number(it.enteredQty)}</td>
                      <td className="py-2 text-right">{Number(it.saleRate).toLocaleString('en-IN')}</td>
                      <td className="py-2 text-right font-bold">
                        {Number(it.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Total Summary */}
              <div className="border-t-2 border-slate-800 pt-3 text-right">
                <div className="inline-block text-left">
                  <div className="flex justify-between space-x-8 text-sm font-extrabold text-slate-900">
                    <span>Total Amount:</span>
                    <span>₹ {Number(printInvoice.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                </div>
              </div>

              {printInvoice.notes && (
                <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-500">
                  <span className="font-semibold">Notes: </span>{printInvoice.notes}
                </div>
              )}

              <div className="mt-8 pt-4 border-t border-slate-200 text-center text-[10px] text-slate-400">
                Printed by: {printInvoice.createdBy} • Thank you for your business!
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT INVOICE MODAL */}
      {editingInvoice && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-bold text-slate-900 text-lg">
                    Edit Invoice #{editingInvoice.invoiceNumber}
                  </h3>
                  <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-amber-100 text-amber-800 border border-amber-300">
                    Editing Mode
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Update items, quantities, rates, customer, or payment type. Sales, profit, inventory, and audit report will update automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingInvoice(null);
                  setEditError(null);
                  setEditSuccess(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateInvoice} className="space-y-5 pt-4">
              {editError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{editError}</span>
                </div>
              )}

              {editSuccess && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-xs flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{editSuccess}</span>
                </div>
              )}

              {/* Invoice Meta Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                {/* Payment Mode */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Payment Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditPaymentType('ON_ACCOUNT')}
                      className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-xs font-bold border transition ${
                        editPaymentType === 'ON_ACCOUNT'
                          ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>On Account</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditPaymentType('CASH')}
                      className={`flex items-center justify-center space-x-1.5 py-2 px-3 rounded-lg text-xs font-bold border transition ${
                        editPaymentType === 'CASH'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <Banknote className="w-3.5 h-3.5" />
                      <span>Cash</span>
                    </button>
                  </div>
                </div>

                {/* Customer Account */}
                <div>
                  {editPaymentType === 'ON_ACCOUNT' ? (
                    <SearchableCustomerSelect
                      customers={customers}
                      selectedId={editCustomerId}
                      onSelect={(id) => setEditCustomerId(id)}
                      label="Customer Account *"
                      required={true}
                      placeholder="Search customer name or place..."
                    />
                  ) : (
                    <SearchableCustomerSelect
                      customers={customers}
                      selectedId={editCustomerId}
                      onSelect={(id) => setEditCustomerId(id)}
                      label="Customer (Optional for Cash)"
                      required={false}
                      placeholder="Optional customer reference..."
                    />
                  )}
                </div>

                {/* Invoice Date */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                    Invoice Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editInvoiceDate}
                    onChange={(e) => setEditInvoiceDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-medium"
                  />
                </div>
              </div>

              {/* Items List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Invoice Line Items
                  </h4>
                  <button
                    type="button"
                    onClick={addEditLineItem}
                    className="text-xs font-semibold text-sky-700 hover:text-sky-900 bg-sky-50 hover:bg-sky-100 border border-sky-200 px-3 py-1.5 rounded-lg flex items-center space-x-1 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-100 text-slate-700 text-xs uppercase tracking-wider">
                        <th className="py-2.5 px-3 font-semibold w-10 text-center">#</th>
                        <th className="py-2.5 px-3 font-semibold">Product Name</th>
                        <th className="py-2.5 px-3 font-semibold w-28">Unit</th>
                        <th className="py-2.5 px-3 font-semibold w-24">Qty</th>
                        <th className="py-2.5 px-3 font-semibold w-28">Rate (₹)</th>
                        <th className="py-2.5 px-3 font-semibold text-right w-32">Total (₹)</th>
                        <th className="py-2.5 px-3 font-semibold text-center w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {editLineItems.map((line, idx) => {
                        const lineTotal = (Number(line.enteredQty) || 0) * (Number(line.saleRate) || 0);
                        return (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="py-2.5 px-3 text-xs font-bold text-slate-400 text-center">
                              {idx + 1}
                            </td>
                            <td className="py-2.5 px-3 min-w-[200px]">
                              <SearchableProductInput
                                items={items}
                                selectedItemId={line.itemId}
                                onSelect={(itemId) => updateEditLineItem(idx, 'itemId', itemId)}
                                placeholder="Type product name or SKU..."
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <select
                                required={Boolean(line.itemId)}
                                value={line.enteredUnitId}
                                onChange={(e) => updateEditLineItem(idx, 'enteredUnitId', e.target.value)}
                                className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm bg-white"
                              >
                                <option value="">-- Unit --</option>
                                {units.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                required={Boolean(line.itemId)}
                                value={line.enteredQty || ''}
                                onChange={(e) => updateEditLineItem(idx, 'enteredQty', Number(e.target.value))}
                                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm"
                              />
                            </td>
                            <td className="py-2.5 px-3">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                required={Boolean(line.itemId)}
                                placeholder="Rate ₹"
                                value={line.saleRate || ''}
                                onChange={(e) => updateEditLineItem(idx, 'saleRate', Number(e.target.value))}
                                className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm font-semibold"
                              />
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                              ₹ {lineTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => removeEditLineItem(idx)}
                                className="text-slate-400 hover:text-rose-600 p-1"
                                title="Remove row"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Notes & Grand Total & Submit Buttons */}
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-3 border-t border-slate-200">
                <div className="w-full md:max-w-md">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Invoice Notes / Terms
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g., Goods once sold will not be taken back."
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>

                <div className="flex flex-col items-end space-y-3">
                  <div className="bg-slate-100 p-3.5 rounded-xl border border-slate-200 text-right min-w-[220px]">
                    <span className="text-xs uppercase tracking-wider text-slate-500 font-semibold block">
                      Updated Grand Total
                    </span>
                    <span className="text-2xl font-black text-slate-900 block mt-0.5">
                      ₹ {calculateEditSubtotal().toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => setEditingInvoice(null)}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-2 px-4 rounded-lg text-sm transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editSubmitting}
                      className="bg-sky-600 hover:bg-sky-700 disabled:bg-sky-300 text-white font-bold py-2 px-5 rounded-lg shadow-sm transition text-sm flex items-center space-x-1.5"
                    >
                      {editSubmitting ? (
                        <span>Saving...</span>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Save Invoice Changes</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
