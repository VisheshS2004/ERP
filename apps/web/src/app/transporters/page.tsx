'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  Truck,
  Plus,
  ArrowUpRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  AlertCircle,
  X,
  CreditCard,
  Receipt,
  Search,
  Maximize2,
  Minimize2,
  Printer,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { notifyTransactionSaved } from '../../components/ui/TransactionNotification';
import { handleEnterAsTab, focusElement, useErpShortcuts } from '../../lib/keyboardNav';

export default function TransportersPage() {
  const { companyName, isAdmin, isReadOnlyAdmin, canAccessAdmin, loading: authLoading } = useAuth();
  const router = useRouter();

  const [transporters, setTransporters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);

  // Forms
  const [newTransporterName, setNewTransporterName] = useState('');
  const [paymentData, setPaymentData] = useState({
    transporterId: '',
    amount: '',
    notes: '',
    date: new Date().toISOString().slice(0, 10),
  });

  // Selected Transporter Ledger
  const [selectedTransporter, setSelectedTransporter] = useState<any | null>(null);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Keyboard navigation & ERP shortcuts
  useErpShortcuts({
    onSave: () => {
      if (showAddModal) {
        const btn = document.getElementById('save-transporter-btn');
        if (btn) btn.click();
      } else if (showPaymentModal) {
        const btn = document.getElementById('confirm-transporter-payout-btn');
        if (btn) btn.click();
      }
    },
    onNew: () => {
      if (!isReadOnlyAdmin) {
        setShowAddModal(true);
        setTimeout(() => focusElement('add-transporter-name'), 80);
      }
    },
    customKeys: {
      p: () => {
        if (!isReadOnlyAdmin) {
          setShowPaymentModal(true);
          setTimeout(() => focusElement('transporter-payout-select'), 80);
        }
      },
    },
    onSearch: () => {
      focusElement('transporter-search-input');
    },
    onCancel: () => {
      if (showAddModal) setShowAddModal(false);
      else if (showPaymentModal) setShowPaymentModal(false);
      else if (showLedgerModal) {
        setShowLedgerModal(false);
        setIsFullScreen(false);
      }
    },
  });

  useEffect(() => {
    if (!authLoading && !canAccessAdmin) {
      router.push('/');
      return;
    }
    if (canAccessAdmin) {
      loadTransporters();
    }
  }, [authLoading, canAccessAdmin]);

  async function loadTransporters() {
    try {
      setLoading(true);
      const data = await api.transporters.getTransporters();
      setTransporters(data);
    } catch (err) {
      console.error('Failed to load transporters:', err);
    } finally {
      setLoading(false);
    }
  }

  const handleCreateTransporter = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await api.transporters.createTransporter(newTransporterName);
      notifyTransactionSaved('Transporter Created', `Transporter "${newTransporterName}" saved in database`);
      setShowAddModal(false);
      setNewTransporterName('');
      loadTransporters();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create transporter');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await api.transporters.recordPayment({
        transporterId: paymentData.transporterId,
        amount: Number(paymentData.amount),
        notes: paymentData.notes,
        date: paymentData.date,
      });

      notifyTransactionSaved('Payment Recorded', `Payout of ₹${Number(paymentData.amount).toLocaleString('en-IN')} saved in database`);
      setSuccessMsg('Payment to transporter recorded successfully!');
      setTimeout(() => {
        setShowPaymentModal(false);
        setSuccessMsg(null);
        loadTransporters();
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to record payment');
    }
  };

  const openTransporterLedger = async (t: any) => {
    setSelectedTransporter(t);
    setShowLedgerModal(true);
    fetchLedger(t.id, startDate, endDate);
  };

  const fetchLedger = async (transId: string, start?: string, end?: string) => {
    try {
      const res = await api.transporters.getLedger(transId, {
        startDate: start || undefined,
        endDate: end || undefined,
      });
      setLedgerEntries(res.entries || []);
      if (res.transporter) {
        setSelectedTransporter(res.transporter);
      }
    } catch (err) {
      console.error('Failed to fetch transporter ledger:', err);
    }
  };

  const filtered = transporters.filter((t) =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (!canAccessAdmin) {
    return null;
  }

  return (
    <>
    <div className="space-y-6 no-print">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
            <Truck className="w-5 h-5 text-sky-600" />
            <span>Transporter Ledger & Logistics</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Automatic freight accruals from stock arrivals, payout vouchers, and running balance statements.
          </p>
        </div>

        {!isReadOnlyAdmin ? (
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                setShowPaymentModal(true);
                setTimeout(() => focusElement('transporter-payout-select'), 80);
              }}
              className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-sm"
              title="Record Payout (Alt+P)"
            >
              <CreditCard className="w-4 h-4" />
              <span>Record Payout (5k/10k)</span>
              <kbd className="text-[10px] bg-emerald-800/60 px-1 py-0.5 rounded text-emerald-200 ml-1">Alt+P</kbd>
            </button>

            <button
              onClick={() => {
                setShowAddModal(true);
                setTimeout(() => focusElement('add-transporter-name'), 80);
              }}
              className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-sm"
              title="Add Transporter (Alt+N)"
            >
              <Plus className="w-4 h-4" />
              <span>Add Transporter</span>
              <kbd className="text-[10px] bg-sky-800/60 px-1 py-0.5 rounded text-sky-200 ml-1">Alt+N</kbd>
            </button>
          </div>
        ) : (
          <div className="px-3 py-1.5 rounded-lg bg-purple-50 border border-purple-200 text-xs text-purple-700 font-medium">
            Read-Only Admin: Payouts and modifications are disabled
          </div>
        )}
      </div>

      {/* Transporters List */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        {/* Search */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="relative w-full max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              id="transporter-search-input"
              type="text"
              placeholder="Search transporter by name... (Press / to focus)"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 border border-slate-300 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <span className="text-xs text-slate-500 font-medium">{filtered.length} Transporters Registered</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading transporters...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No transporters found. Add your first transporter!</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Transporter Name</th>
                  <th className="py-3 px-4 font-semibold text-right">Kacha Balance</th>
                  <th className="py-3 px-4 font-semibold text-right">Pakka Balance</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Balance (₹)</th>
                  <th className="py-3 px-4 font-semibold text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => {
                  const total = Number(t.currentBalance || 0);
                  const kacha = Number(t.kachaBalance || 0);
                  const pakka = Number(t.pakkaBalance || 0);

                  return (
                    <tr key={t.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-bold text-slate-900">{t.name}</td>
                      <td className="py-3 px-4 text-right font-medium text-slate-700">
                        <span className="px-2 py-0.5 bg-amber-50 text-amber-800 rounded font-semibold border border-amber-200 text-xs">
                          {kacha.toLocaleString('en-IN')} units
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-medium text-slate-700">
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-800 rounded font-semibold border border-blue-200 text-xs">
                          {pakka.toLocaleString('en-IN')} units
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div
                          className={`font-mono font-bold text-base ${
                            total > 0
                              ? 'text-rose-600'
                              : total < 0
                              ? 'text-emerald-600'
                              : 'text-slate-700'
                          }`}
                        >
                          {total < 0 ? `-₹${Math.abs(total).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : `₹${total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {total > 0 ? 'Payable' : total < 0 ? 'Advance Paid' : 'Settled'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center space-x-1.5">
                          <button
                            onClick={() => openTransporterLedger(t)}
                            className="text-xs font-semibold text-sky-600 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 px-2.5 py-1.5 rounded-lg border border-sky-200 flex items-center space-x-1 transition"
                            title="View statement & transactions"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Statement</span>
                          </button>
                          <button
                            onClick={async () => {
                              setSelectedTransporter(t);
                              await fetchLedger(t.id);
                              setTimeout(() => window.print(), 100);
                            }}
                            className="text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1.5 rounded-lg border border-slate-300 flex items-center space-x-1 transition"
                            title="Print all transactions for this transporter"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>Print</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: Add Transporter */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-lg">Add Transporter</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateTransporter} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Transporter / Logistics Name *
                </label>
                <input
                  id="add-transporter-name"
                  type="text"
                  autoFocus
                  required
                  placeholder="e.g., Sharma Freight Carriers / Agarwal Transport"
                  value={newTransporterName}
                  onChange={(e) => setNewTransporterName(e.target.value)}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'save-transporter-btn' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  id="save-transporter-btn"
                  type="submit"
                  className="flex items-center space-x-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm"
                >
                  <span>Save Transporter</span>
                  <kbd className="text-[10px] bg-sky-800/60 px-1 py-0.5 rounded text-sky-200 ml-1">Alt+S</kbd>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Record Payout (e.g., 5000, 10000) */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-lg">Record Transporter Payout</h3>
              <button onClick={() => setShowPaymentModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs rounded-lg">
                {successMsg}
              </div>
            )}

            <form onSubmit={handleRecordPayment} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Select Transporter *
                </label>
                <select
                  id="transporter-payout-select"
                  autoFocus
                  required
                  value={paymentData.transporterId}
                  onChange={(e) => setPaymentData({ ...paymentData, transporterId: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'transporter-payout-amount' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">-- Choose Transporter --</option>
                  {transporters.map((t) => {
                    const b = Number(t.currentBalance || 0);
                    return (
                      <option key={t.id} value={t.id}>
                        {t.name} ({b > 0 ? `Payable: ₹${b.toLocaleString('en-IN')}` : b < 0 ? `Advance: ₹${Math.abs(b).toLocaleString('en-IN')}` : 'Settled (₹0)'})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Payout Amount (₹) *
                </label>
                <input
                  id="transporter-payout-amount"
                  type="number"
                  step="0.01"
                  required
                  min="1"
                  placeholder="e.g., 5000 or 10000"
                  value={paymentData.amount}
                  onChange={(e) => setPaymentData({ ...paymentData, amount: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'transporter-payout-date' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Payment Date *
                </label>
                <input
                  id="transporter-payout-date"
                  type="date"
                  required
                  value={paymentData.date}
                  onChange={(e) => setPaymentData({ ...paymentData, date: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'transporter-payout-notes' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Payment Notes / Mode
                </label>
                <input
                  id="transporter-payout-notes"
                  type="text"
                  placeholder="e.g., Paid ₹5,000 via Cash / Driver Payout"
                  value={paymentData.notes}
                  onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'confirm-transporter-payout-btn' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  id="confirm-transporter-payout-btn"
                  type="submit"
                  className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm"
                >
                  <span>Deduct from Transporter Balance</span>
                  <kbd className="text-[10px] bg-emerald-800/60 px-1 py-0.5 rounded text-emerald-200 ml-1">Alt+S</kbd>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Transporter Ledger Statement with Date Range Filter */}
      {showLedgerModal && selectedTransporter && (
        <div className={`fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center no-print ${isFullScreen ? 'p-0' : 'p-4'}`}>
          <div className={`bg-white shadow-2xl flex flex-col transition-all duration-150 ${
            isFullScreen
              ? 'w-screen h-screen rounded-none p-6 overflow-hidden'
              : 'max-w-3xl w-full p-6 max-h-[90vh] rounded-xl overflow-y-auto'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
              <div>
                <h3 className="font-bold text-slate-900 text-lg">Transporter Account Statement</h3>
                <p className="text-xs text-slate-500">
                  {selectedTransporter.name} • Net Financial Balance:{' '}
                  <span className={`font-bold ${Number(selectedTransporter.currentBalance || 0) > 0 ? 'text-rose-600' : Number(selectedTransporter.currentBalance || 0) < 0 ? 'text-emerald-600' : 'text-slate-900'}`}>
                    {Number(selectedTransporter.currentBalance || 0) < 0
                      ? `-₹${Math.abs(Number(selectedTransporter.currentBalance || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })} (Advance)`
                      : `₹${Number(selectedTransporter.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} ${Number(selectedTransporter.currentBalance || 0) > 0 ? '(Payable)' : '(Settled)'}`}
                  </span>
                  {' '}• Package Volume: (Kacha: <span className="font-semibold text-amber-700">{Number(selectedTransporter.kachaBalance || 0).toLocaleString('en-IN')} units</span>, Pakka: <span className="font-semibold text-blue-700">{Number(selectedTransporter.pakkaBalance || 0).toLocaleString('en-IN')} units</span>)
                </p>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold transition shadow-xs"
                  title="Print all transactions for this transporter"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Transactions</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullScreen((prev) => !prev)}
                  title={isFullScreen ? 'Exit Full Screen' : 'Full Screen'}
                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                >
                  {isFullScreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>
                <button
                  onClick={() => {
                    setShowLedgerModal(false);
                    setIsFullScreen(false);
                  }}
                  className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition"
                  title="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Date Range Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 my-4 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-slate-600 flex items-center">
                  <Calendar className="w-3.5 h-3.5 mr-1" />
                  Filter Dates:
                </span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2 py-1 border border-slate-300 rounded bg-white"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2 py-1 border border-slate-300 rounded bg-white"
                />
                <button
                  type="button"
                  onClick={() => fetchLedger(selectedTransporter.id, startDate, endDate)}
                  className="bg-sky-600 text-white px-2.5 py-1 rounded font-semibold"
                >
                  Apply
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStartDate('');
                  setEndDate('');
                  fetchLedger(selectedTransporter.id);
                }}
                className="text-slate-500 hover:text-slate-800 underline"
              >
                Reset Dates
              </button>
            </div>

            {/* Statement Table */}
            <div className={`border border-slate-200 rounded-lg ${isFullScreen ? 'flex-1 overflow-auto' : 'overflow-hidden'}`}>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold uppercase border-b border-slate-200">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Reference / Notes</th>
                    <th className="py-2.5 px-3 text-right">Kacha</th>
                    <th className="py-2.5 px-3 text-right">Pakka</th>
                    <th className="py-2.5 px-3 text-right">Freight Credited (+)</th>
                    <th className="py-2.5 px-3 text-right">Payout Paid (-)</th>
                    <th className="py-2.5 px-3 text-right">Balance (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerEntries.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-400">
                        No transactions recorded in this period.
                      </td>
                    </tr>
                  ) : (
                    ledgerEntries.map((ent) => (
                      <tr key={ent.id} className="hover:bg-slate-50/50">
                        <td className="py-2 px-3 font-mono text-slate-500">
                          {new Date(ent.date).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-2 px-3">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold ${
                              ent.entryType === 'FREIGHT_ACCRUAL'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {ent.entryType === 'FREIGHT_ACCRUAL' ? 'Stock Inward' : 'Payout Made'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-800">{ent.notes || '-'}</td>
                        <td className="py-2 px-3 text-right font-medium text-amber-800">
                          {Number(ent.kachaQty) > 0 ? Number(ent.kachaQty).toLocaleString('en-IN') : '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-medium text-blue-800">
                          {Number(ent.pakkaQty) > 0 ? Number(ent.pakkaQty).toLocaleString('en-IN') : '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-emerald-700 font-mono">
                          {ent.entryType === 'FREIGHT_ACCRUAL' ? (
                            Number(ent.amount) > 0 ? `₹${Number(ent.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '₹0.00'
                          ) : '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-rose-700 font-mono">
                          {ent.entryType === 'PAYMENT_MADE' ? `₹${Number(ent.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-bold font-mono">
                          <span className={Number(ent.runningBalance) > 0 ? 'text-rose-600' : Number(ent.runningBalance) < 0 ? 'text-emerald-600' : 'text-slate-900'}>
                            {Number(ent.runningBalance) < 0
                              ? `-₹${Math.abs(Number(ent.runningBalance)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                              : `₹${Number(ent.runningBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>

    {/* DEDICATED PRINT CONTAINER FOR TRANSPORTER STATEMENT */}
    {selectedTransporter && (
      <div className="print-only p-6 bg-white text-slate-900 text-xs font-sans space-y-4">
        <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
          <div>
            <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
              {companyName || 'Enterprise ERP Suite'}
            </h2>
            <p className="text-sm font-bold text-slate-800 mt-0.5">
              Transporter Account Statement — All Transactions
            </p>
            <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-2">
              <span>Transporter: <strong>{selectedTransporter.name}</strong></span>
              <span>•</span>
              <span>Period: <strong>{startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Present'}` : 'Complete History'}</strong></span>
              <span>•</span>
              <span>Kacha Volume: <strong>{Number(selectedTransporter.kachaBalance || 0).toLocaleString('en-IN')} units</strong></span>
              <span>•</span>
              <span>Pakka Volume: <strong>{Number(selectedTransporter.pakkaBalance || 0).toLocaleString('en-IN')} units</strong></span>
            </div>
          </div>
          <div className="text-right text-xs text-slate-600">
            <p>Print Date: <strong>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></p>
            <p>Print Time: <strong>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong></p>
            <div className="mt-2 text-sm font-black font-mono">
              Net Balance:{' '}
              <span className={Number(selectedTransporter.currentBalance || 0) > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                {Number(selectedTransporter.currentBalance || 0) < 0
                  ? `-₹${Math.abs(Number(selectedTransporter.currentBalance || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })} (Advance)`
                  : `₹${Number(selectedTransporter.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} ${Number(selectedTransporter.currentBalance || 0) > 0 ? '(Payable)' : '(Settled)'}`}
              </span>
            </div>
          </div>
        </div>

        <table className="w-full text-left border-collapse text-xs mt-4">
          <thead>
            <tr className="border-b-2 border-slate-900 bg-slate-100 text-slate-900 uppercase font-bold text-[11px]">
              <th className="py-2 px-2 w-10 text-center">#</th>
              <th className="py-2 px-3">Date</th>
              <th className="py-2 px-3">Type</th>
              <th className="py-2 px-3">Reference / Notes</th>
              <th className="py-2 px-3 text-right">Kacha</th>
              <th className="py-2 px-3 text-right">Pakka</th>
              <th className="py-2 px-3 text-right">Freight Credited (+)</th>
              <th className="py-2 px-3 text-right">Payout Paid (-)</th>
              <th className="py-2 px-3 text-right">Running Balance (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-300">
            {ledgerEntries.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-6 text-center text-slate-500 italic">
                  No transactions recorded for this transporter.
                </td>
              </tr>
            ) : (
              ledgerEntries.map((ent, idx) => (
                <tr key={ent.id || idx} className="border-b border-slate-200">
                  <td className="py-2 px-2 text-center text-slate-500 font-mono">{idx + 1}</td>
                  <td className="py-2 px-3 font-mono">{new Date(ent.date).toLocaleDateString('en-IN')}</td>
                  <td className="py-2 px-3 font-semibold">
                    {ent.entryType === 'FREIGHT_ACCRUAL' ? 'Stock Inward' : 'Payout Made'}
                  </td>
                  <td className="py-2 px-3 text-slate-700">{ent.notes || '-'}</td>
                  <td className="py-2 px-3 text-right font-mono">
                    {Number(ent.kachaQty) > 0 ? Number(ent.kachaQty).toLocaleString('en-IN') : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono">
                    {Number(ent.pakkaQty) > 0 ? Number(ent.pakkaQty).toLocaleString('en-IN') : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono">
                    {ent.entryType === 'FREIGHT_ACCRUAL' && Number(ent.amount) > 0
                      ? `₹${Number(ent.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                      : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono">
                    {ent.entryType === 'PAYMENT_MADE' && Number(ent.amount) > 0
                      ? `₹${Number(ent.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                      : '-'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-bold">
                    ₹{Number(ent.runningBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-slate-900 bg-slate-100 font-bold text-xs">
              <td colSpan={4} className="py-2.5 px-3 text-right uppercase">
                Total ({ledgerEntries.length} Transactions):
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                {ledgerEntries.reduce((sum, e) => sum + (Number(e.kachaQty) || 0), 0).toLocaleString('en-IN')}
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                {ledgerEntries.reduce((sum, e) => sum + (Number(e.pakkaQty) || 0), 0).toLocaleString('en-IN')}
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                ₹{ledgerEntries.filter(e => e.entryType === 'FREIGHT_ACCRUAL').reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </td>
              <td className="py-2.5 px-3 text-right font-mono">
                ₹{ledgerEntries.filter(e => e.entryType === 'PAYMENT_MADE').reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </td>
              <td className="py-2.5 px-3 text-right font-mono text-sm font-black">
                ₹{Number(selectedTransporter.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    )}
    </>
  );
}
