'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  User,
  Users,
  Plus,
  ArrowDownLeft,
  Calendar,
  Search,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  X,
  Building,
  DollarSign,
  Printer,
  Filter,
  MapPin,
  Check,
  RotateCcw,
  Edit2,
  ArrowUpRight,
  Sparkles,
  RefreshCw,
  Maximize2,
  Minimize2,
  Clock,
  ArrowLeft,
} from 'lucide-react';
import SearchableCustomerSelect from '../../components/ui/SearchableCustomerSelect';
import SearchablePlaceInput from '../../components/ui/SearchablePlaceInput';
import { notifyTransactionSaved } from '../../components/ui/TransactionNotification';
import { handleEnterAsTab, focusElement, useErpShortcuts } from '../../lib/keyboardNav';

export default function CustomersPage() {
  const { user, companyName, isAdmin } = useAuth();
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Filters: Due balance only & Place
  const [filterDueOnly, setFilterDueOnly] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState('');

  // Modals
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [isLedgerFullScreen, setIsLedgerFullScreen] = useState(false);
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printMode, setPrintMode] = useState<'outstanding' | 'statement' | 'transactions' | 'settlement'>('outstanding');

  // Form states
  const [newCustomer, setNewCustomer] = useState({ name: '', place: '' });
  const [paymentData, setPaymentData] = useState({
    customerId: '',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    description: '',
  });

  // Selected customer ledger
  const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Alerts
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Tab Navigation: Customer Transaction Panel (default) vs Accounts Directory
  const [activeTab, setActiveTab] = useState<'transactions' | 'accounts'>('transactions');

  // Customer Transaction Panel State
  const [activeCustomerId, setActiveCustomerId] = useState<string>('');
  const [activeCustomerData, setActiveCustomerData] = useState<any | null>(null);
  const [customerTransactions, setCustomerTransactions] = useState<any[]>([]);
  const [unsettledTransactions, setUnsettledTransactions] = useState<any[]>([]);
  const [lastThreeSettlements, setLastThreeSettlements] = useState<any[]>([]);
  const [selectedSettlementTab, setSelectedSettlementTab] = useState<'active' | number>('active');
  const [txLoading, setTxLoading] = useState(false);
  const [includeSettled, setIncludeSettled] = useState(false);

  // New Transaction Form State
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txDescription, setTxDescription] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<'WITHDRAW' | 'DEPOSIT'>('WITHDRAW');

  // Settlement State
  const [selectedTxIds, setSelectedTxIds] = useState<Set<string>>(new Set());
  const [settlementDate, setSettlementDate] = useState(new Date().toISOString().slice(0, 10));
  const [roundingAmt, setRoundingAmt] = useState('0.00');
  const [settling, setSettling] = useState(false);

  useErpShortcuts({
    tabs: [
      { key: 'transactions', name: 'Transactions' },
      { key: 'accounts', name: 'Accounts' },
    ],
    activeTab,
    setActiveTab,
    onSave: () => {
      if (showAddCustomer) {
        document.getElementById('save-customer-btn')?.click();
      } else if (showPaymentModal) {
        document.getElementById('record-payment-btn')?.click();
      } else if (activeTab === 'transactions') {
        document.getElementById('cust-tx-save')?.click();
      }
    },
    onNew: () => {
      setShowAddCustomer(true);
      setTimeout(() => focusElement('add-customer-name'), 50);
    },
    onCancel: () => {
      if (showAddCustomer) setShowAddCustomer(false);
      else if (showPaymentModal) setShowPaymentModal(false);
      else if (showLedgerModal) setShowLedgerModal(false);
    },
  });

  // Active settlement object if viewing Settlement 1, 2, or 3
  const activeSettlement = useMemo(() => {
    if (selectedSettlementTab === 'active') return null;
    return lastThreeSettlements.find((s) => s.settlementNumber === selectedSettlementTab) || null;
  }, [selectedSettlementTab, lastThreeSettlements]);

  // Transactions to display based on whether active or settlement tab is selected
  const displayedTransactions = useMemo(() => {
    if (activeSettlement) {
      return activeSettlement.entries || [];
    }
    return unsettledTransactions;
  }, [activeSettlement, unsettledTransactions]);

  // Edit Transaction Modal
  const [editingTx, setEditingTx] = useState<any | null>(null);
  const [editTxForm, setEditTxForm] = useState({
    amount: '',
    type: 'WITHDRAW' as 'WITHDRAW' | 'DEPOSIT',
    date: '',
    description: '',
    underReview: false,
  });
  const [editLoading, setEditLoading] = useState(false);

  // Automatically focus Customer Name on page mount & tab switch
  useEffect(() => {
    if (activeTab === 'transactions') {
      const timer = setTimeout(() => {
        focusElement('customer-panel-search');
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [activeTab]);

  useEffect(() => {
    loadCustomers();
  }, []);

  async function loadCustomers(preferredId?: string) {
    try {
      setLoading(true);
      const data = await api.billing.getCustomers();
      setCustomers(data);
      const targetId = preferredId || activeCustomerId || '';
      if (targetId) {
        setActiveCustomerId(targetId);
        fetchCustomerTransactions(targetId, includeSettled);
      } else {
        setActiveCustomerId('');
        setActiveCustomerData(null);
        setCustomerTransactions([]);
        setUnsettledTransactions([]);
        setLastThreeSettlements([]);
      }
    } catch (err) {
      console.error('Failed to load customers:', err);
    } finally {
      setLoading(false);
    }
  }

  const fetchCustomerTransactions = async (customerId: string, incSettled = includeSettled) => {
    if (!customerId) return;
    try {
      setTxLoading(true);
      const res = await api.billing.getCustomerTransactions(customerId, true);
      const unsettled = res.unsettledEntries || (res.entries ? res.entries.filter((e: any) => !e.isSettled) : []);
      const settlements = res.lastThreeSettlements || [];
      setUnsettledTransactions(unsettled);
      setLastThreeSettlements(settlements);
      setCustomerTransactions(res.entries || []);
      setActiveCustomerData(res.customer || null);
      setSelectedTxIds(new Set());
      setRoundingAmt('0.00');
    } catch (err: any) {
      console.error('Failed to load customer transactions:', err);
      setErrorMsg(err.message || 'Failed to load transactions');
    } finally {
      setTxLoading(false);
    }
  };

  const handleSaveNewTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCustomerId) {
      setErrorMsg('Please select a customer first');
      return;
    }
    const amt = parseFloat(txAmount);
    if (!amt || amt <= 0) {
      setErrorMsg('Transaction amount must be greater than zero');
      return;
    }

    try {
      setErrorMsg(null);
      setSuccessMsg(null);
      await api.billing.createCustomerTransaction({
        customerId: activeCustomerId,
        type: txType,
        amount: amt,
        date: txDate,
        description: txDescription,
        underReview: false,
      });
      notifyTransactionSaved('Transaction Recorded', `Transaction of ₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} saved in database`);
      setSuccessMsg(`Transaction of ₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} recorded successfully.`);
      setTxAmount('');
      setTxDescription('');
      fetchCustomerTransactions(activeCustomerId);
      loadCustomers(activeCustomerId);
    } catch (err: any) {
      console.error('Failed to record transaction:', err);
      setErrorMsg(err.message || 'Failed to record transaction');
    }
  };

  const handleResetNewTransaction = () => {
    setTxAmount('');
    setTxDescription('');
    setTxType('WITHDRAW');
    setTxDate(new Date().toISOString().slice(0, 10));
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const toggleSelectTx = (id: string) => {
    if (selectedSettlementTab !== 'active') return;
    setSelectedTxIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelectAllTxs = () => {
    if (selectedSettlementTab !== 'active') return;
    if (selectedTxIds.size === unsettledTransactions.length && unsettledTransactions.length > 0) {
      setSelectedTxIds(new Set());
    } else {
      setSelectedTxIds(new Set(unsettledTransactions.map((t) => t.id)));
    }
  };

  // Settlement calculations (calculated from unsettled transactions)
  const selectedTxList = useMemo(() => {
    return unsettledTransactions.filter((t) => selectedTxIds.has(t.id));
  }, [unsettledTransactions, selectedTxIds]);

  const selectedWithdrawTotal = useMemo(() => {
    return selectedTxList.reduce((sum, t) => sum + (t.withdrawAmt || 0), 0);
  }, [selectedTxList]);

  const selectedDepositTotal = useMemo(() => {
    return selectedTxList.reduce((sum, t) => sum + (t.depositAmt || 0), 0);
  }, [selectedTxList]);

  const selectedBalanceAmt = selectedWithdrawTotal - selectedDepositTotal;
  const parsedRoundingAmt = parseFloat(roundingAmt) || 0;
  const remainingToSettle = selectedBalanceAmt - parsedRoundingAmt;
  const isReadyToSettle = selectedTxList.length > 0 && Math.abs(remainingToSettle) < 0.009;

  const handleSettleSelected = async () => {
    if (!isReadyToSettle) return;
    try {
      setSettling(true);
      setErrorMsg(null);
      setSuccessMsg(null);
      const res = await api.billing.settleCustomerTransactions({
        customerId: activeCustomerId,
        transactionIds: Array.from(selectedTxIds),
        roundingAmount: parsedRoundingAmt,
        settlementDate,
      });

      notifyTransactionSaved('Transactions Settled', `Successfully settled ${res.settledCount} transactions in database`);
      setSuccessMsg(
        `Successfully settled ${res.settledCount} transactions${
          parsedRoundingAmt !== 0 ? ` with ₹${parsedRoundingAmt.toFixed(2)} round-off` : ''
        }. Recorded in Settlement 1.`
      );
      setSelectedTxIds(new Set());
      setRoundingAmt('0.00');
      await fetchCustomerTransactions(activeCustomerId);
      loadCustomers(activeCustomerId);
      setSelectedSettlementTab(1); // Auto-navigate to Settlement 1
    } catch (err: any) {
      console.error('Failed to settle transactions:', err);
      setErrorMsg(err.message || 'Failed to settle transactions');
    } finally {
      setSettling(false);
    }
  };

  const openEditTxModal = (tx: any) => {
    if (tx.invoiceId || tx.entryType === 'INVOICE_DEBIT') {
      setErrorMsg('This transaction was generated from an invoice. To edit it, please edit the invoice itself.');
      return;
    }
    setEditingTx(tx);
    setEditTxForm({
      amount: String(tx.amount !== undefined ? tx.amount : 0),
      type: (tx.withdrawAmt > 0 || tx.entryType === 'WITHDRAW' || tx.entryType === 'INVOICE_DEBIT') ? 'WITHDRAW' : 'DEPOSIT',
      date: new Date(tx.date).toISOString().slice(0, 10),
      description: tx.description || '',
      underReview: !!tx.underReview,
    });
  };

  const handleSaveEditTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    if (editingTx.invoiceId || editingTx.entryType === 'INVOICE_DEBIT') {
      setErrorMsg('This transaction was generated from an invoice. To edit it, please edit the invoice itself.');
      return;
    }
    const amt = parseFloat(editTxForm.amount);
    if (isNaN(amt) || amt < 0) {
      setErrorMsg('Amount must be 0 or greater');
      return;
    }
    if (amt === 0 && (!editTxForm.description || !editTxForm.description.trim())) {
      setErrorMsg('Description / reason is required when setting transaction amount to 0');
      return;
    }

    try {
      setEditLoading(true);
      setErrorMsg(null);
      await api.billing.updateCustomerTransaction(editingTx.id, {
        amount: amt,
        type: editTxForm.type,
        date: editTxForm.date,
        description: editTxForm.description.trim(),
        underReview: editTxForm.underReview,
      });
      notifyTransactionSaved(
        'Transaction Updated',
        amt === 0
          ? 'Transaction amount updated to ₹0 with reason in database'
          : `Transaction updated to ₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} in database`
      );
      setSuccessMsg('Transaction updated successfully');
      setEditingTx(null);
      fetchCustomerTransactions(activeCustomerId);
      loadCustomers(activeCustomerId);
    } catch (err: any) {
      console.error('Failed to update transaction:', err);
      setErrorMsg(err.message || 'Failed to update transaction');
    } finally {
      setEditLoading(false);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await api.billing.createCustomer({
        name: newCustomer.name,
        place: newCustomer.place,
      });
      notifyTransactionSaved('Customer Created', `Customer "${newCustomer.name}" saved in database`);
      setShowAddCustomer(false);
      setNewCustomer({ name: '', place: '' });
      loadCustomers();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create customer');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      await api.billing.recordPayment({
        customerId: paymentData.customerId,
        amount: Number(paymentData.amount),
        date: paymentData.date,
        description: paymentData.description,
      });

      notifyTransactionSaved('Payment Recorded', `Customer payment of ₹${Number(paymentData.amount).toLocaleString('en-IN')} saved in database`);
      setSuccessMsg('Customer payment recorded successfully!');
      setTimeout(() => {
        setShowPaymentModal(false);
        setSuccessMsg(null);
        loadCustomers();
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to record payment');
    }
  };

  const openCustomerLedger = async (customer: any) => {
    setSelectedCustomer(customer);
    setShowLedgerModal(true);
    fetchLedger(customer.id, startDate, endDate);
  };

  const fetchLedger = async (custId: string, start?: string, end?: string) => {
    try {
      const res = await api.billing.getCustomerLedger(custId, {
        startDate: start || undefined,
        endDate: end || undefined,
      });
      setLedgerEntries(res.entries || []);
    } catch (err) {
      console.error('Failed to fetch ledger:', err);
    }
  };

  // Distinct places
  const uniquePlaces = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => {
      if (c.place && c.place.trim()) {
        set.add(c.place.trim());
      }
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [customers]);

  const placeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    customers.forEach((c) => {
      if (c.place && c.place.trim()) {
        const p = c.place.trim();
        counts[p] = (counts[p] || 0) + 1;
      }
    });
    return counts;
  }, [customers]);

  // Filtered customer list
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const bal = Number(c.currentBalance || 0);
      if (filterDueOnly && bal <= 0) return false;
      if (selectedPlace && c.place?.trim().toLowerCase() !== selectedPlace.trim().toLowerCase()) return false;
      if (searchTerm) {
        const q = searchTerm.toLowerCase().trim();
        const nameMatch = c.name?.toLowerCase().includes(q);
        const placeMatch = c.place?.toLowerCase().includes(q);
        if (!nameMatch && !placeMatch) return false;
      }
      return true;
    });
  }, [customers, filterDueOnly, selectedPlace, searchTerm]);

  // Overall metrics
  const overallDueCustomersCount = useMemo(() => {
    return customers.filter((c) => Number(c.currentBalance || 0) > 0).length;
  }, [customers]);

  // Filtered metrics
  const filteredDueSum = useMemo(() => {
    return filteredCustomers.reduce((sum, c) => sum + Math.max(0, Number(c.currentBalance || 0)), 0);
  }, [filteredCustomers]);

  const filteredDueCount = useMemo(() => {
    return filteredCustomers.filter((c) => Number(c.currentBalance || 0) > 0).length;
  }, [filteredCustomers]);

  const handleResetFilters = () => {
    setFilterDueOnly(false);
    setSelectedPlace('');
    setSearchTerm('');
  };

  const handlePrint = () => {
    setPrintMode('outstanding');
    setTimeout(() => window.print(), 50);
  };

  return (
    <div className="space-y-6">
      {/* SCREEN UI (Hidden on print) */}
      <div className="space-y-6 no-print">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
              <Users className="w-5 h-5 text-sky-600" />
              <span>Customer Accounts & Ledgers</span>
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Manage customer balances, credit recovery statements, and payment receipts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPrintModal(true)}
              disabled={filteredCustomers.length === 0}
              className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition shadow-sm"
              title="Print filtered list with outstanding balances"
            >
              <Printer className="w-4 h-4 text-sky-400" />
              <span>Print Outstanding List</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowPaymentModal(true)}
              className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition shadow-sm"
            >
              <ArrowDownLeft className="w-4 h-4" />
              <span>Receive Money</span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onClick={() => setShowAddCustomer(true)}
              className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition shadow-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
            >
              <Plus className="w-4 h-4" />
              <span>New Customer</span>
              <kbd className="ml-1 px-1 py-0.2 bg-sky-800 text-[10px] rounded font-mono">Alt+N</kbd>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center space-x-2 border-b border-slate-200">
          <button
            type="button"
            tabIndex={-1}
            onClick={() => {
              setActiveTab('transactions');
            }}
            className={`flex items-center space-x-2 px-4 py-2.5 font-bold text-xs uppercase tracking-wider border-b-2 transition ${
              activeTab === 'transactions'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <DollarSign className="w-4 h-4" />
            <span>Customer Transaction & Settlement Panel</span>
            <kbd className={`px-1 py-0.2 rounded text-[10px] font-mono ${activeTab === 'transactions' ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-100 text-slate-500'}`}>Alt+1</kbd>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={() => setActiveTab('accounts')}
            className={`flex items-center space-x-2 px-4 py-2.5 font-bold text-xs uppercase tracking-wider border-b-2 transition ${
              activeTab === 'accounts'
                ? 'border-sky-600 text-sky-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Customer Accounts Directory ({customers.length})</span>
            <kbd className={`px-1 py-0.2 rounded text-[10px] font-mono ${activeTab === 'accounts' ? 'bg-sky-100 text-sky-800' : 'bg-slate-100 text-slate-500'}`}>Alt+2</kbd>
          </button>
        </div>

        {/* TAB 1: Accounts Directory */}
        {activeTab === 'accounts' && (
          <>
            {/* Filters & Search Control Bar */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Left: Filter Toggle (All vs Due Only) */}
            <div className="flex items-center space-x-2 shrink-0">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center mr-1">
                <Filter className="w-3.5 h-3.5 mr-1 text-slate-400" />
                Filter:
              </span>
              <button
                type="button"
                onClick={() => setFilterDueOnly(false)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  !filterDueOnly
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                All Accounts ({customers.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterDueOnly(true)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition flex items-center space-x-1.5 ${
                  filterDueOnly
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                }`}
              >
                <span>Due Balance Only ({overallDueCustomersCount})</span>
              </button>
            </div>

            {/* Right: Place filter & Search & Clear */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Place / City Dropdown */}
              <div className="flex items-center space-x-1.5">
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <select
                    value={selectedPlace}
                    onChange={(e) => setSelectedPlace(e.target.value)}
                    className="pl-8 pr-8 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                  >
                    <option value="">All Places ({uniquePlaces.length} places)</option>
                    {uniquePlaces.map((p) => {
                      const countInPlace = customers.filter(
                        (c) => c.place?.trim().toLowerCase() === p.toLowerCase()
                      ).length;
                      return (
                        <option key={p} value={p}>
                          {p} ({countInPlace})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Text Search Input */}
              <div className="relative min-w-[220px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search customer name or place..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-4 py-1.5 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
                {searchTerm && (
                  <button
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                  >
                    &times;
                  </button>
                )}
              </div>

              {/* Reset Filters */}
              {(filterDueOnly || selectedPlace || searchTerm) && (
                <button
                  onClick={handleResetFilters}
                  className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition flex items-center space-x-1"
                  title="Reset all active filters"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Filter Pills Description */}
          <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-100">
            <div>
              Showing <strong className="text-slate-800">{filteredCustomers.length}</strong> of{' '}
              <strong className="text-slate-800">{customers.length}</strong> customers
              {selectedPlace && (
                <span>
                  {' '}
                  in <span className="font-semibold text-sky-700 bg-sky-50 px-1.5 py-0.5 rounded border border-sky-200">{selectedPlace}</span>
                </span>
              )}
              {filterDueOnly && (
                <span className="ml-1 text-rose-700 font-semibold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                  (With Due Balance Only)
                </span>
              )}
            </div>

            <div className="font-semibold text-slate-700">
              Total Outstanding: <span className="font-mono text-rose-600">₹ {filteredDueSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>

        {/* Directory Table */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-sm text-slate-500">
              <div className="w-6 h-6 border-2 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              Loading customer directory...
            </div>
          ) : filteredCustomers.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-500 space-y-2">
              <p>No customers found matching the selected filters.</p>
              {(filterDueOnly || selectedPlace || searchTerm) && (
                <button
                  onClick={handleResetFilters}
                  className="text-xs font-semibold text-sky-600 hover:underline"
                >
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 font-semibold w-12 text-center">#</th>
                    <th className="py-3 px-4 font-semibold">Customer Name</th>
                    <th className="py-3 px-4 font-semibold">Place / City</th>
                    <th className="py-3 px-4 font-semibold text-center">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Outstanding Balance</th>
                    <th className="py-3 px-4 font-semibold text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCustomers.map((c, idx) => {
                    const bal = Number(c.currentBalance || 0);
                    const hasDue = bal > 0;
                    return (
                      <tr key={c.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-4 text-center font-mono text-xs text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{c.name}</td>
                        <td className="py-3 px-4 text-slate-600">
                          <span className="inline-flex items-center space-x-1">
                            <MapPin className="w-3 h-3 text-slate-400" />
                            <span>{c.place || '-'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          {hasDue ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              Payment Due
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Nil / Settled
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-bold font-mono">
                          <span className={hasDue ? 'text-rose-600' : 'text-slate-700'}>
                            ₹ {bal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-center">
                          <div className="flex items-center justify-center space-x-1.5">
                            <button
                              onClick={() => {
                                setActiveCustomerId(c.id);
                                fetchCustomerTransactions(c.id, includeSettled);
                                setActiveTab('transactions');
                              }}
                              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1.5 rounded-lg border border-indigo-200 flex items-center space-x-1 transition"
                              title="Open Customer Transaction & Settlement Panel"
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                              <span>Transactions</span>
                            </button>
                            <button
                              onClick={() => openCustomerLedger(c)}
                              className="text-xs font-semibold text-sky-600 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 px-2.5 py-1.5 rounded-lg border border-sky-200 flex items-center space-x-1 transition"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>Statement</span>
                            </button>
                            <button
                              onClick={async () => {
                                setSelectedCustomer(c);
                                await fetchLedger(c.id);
                                setPrintMode('statement');
                                setTimeout(() => window.print(), 100);
                              }}
                              className="text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2 py-1.5 rounded-lg border border-slate-300 flex items-center space-x-1 transition"
                              title="Print statement & transactions for this customer"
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
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-xs">
                    <td colSpan={4} className="py-3 px-4 text-right uppercase tracking-wider text-slate-700">
                      Total Filtered Outstanding Balance ({filteredCustomers.length} Customers):
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sm text-rose-600">
                      ₹ {filteredDueSum.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </div>
        </>
      )}

      {/* TAB 2: Customer Transaction & Settlement Panel (Desktop Window Style matching photo) */}
      {activeTab === 'transactions' && (
        <div className="bg-white rounded-xl shadow-lg border border-slate-300 overflow-hidden animate-in fade-in duration-150">
          {/* Window Title Header */}
          <div className="bg-slate-800 text-white px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center space-x-2.5">
              <div className="flex items-center space-x-1.5">
                <span className="w-3 h-3 rounded-full bg-rose-500 inline-block"></span>
                <span className="w-3 h-3 rounded-full bg-amber-400 inline-block"></span>
                <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block"></span>
              </div>
              <span className="font-bold text-sm text-slate-100 ml-1">Customer Transaction</span>
            </div>

            <div className="flex items-center space-x-3 text-xs">
              {selectedSettlementTab === 'active' ? (
                <button
                  type="button"
                  onClick={() => {
                    setPrintMode('transactions');
                    setTimeout(() => window.print(), 100);
                  }}
                  disabled={!activeCustomerId || unsettledTransactions.length === 0}
                  className="flex items-center space-x-1.5 px-3 py-1 bg-slate-700 hover:bg-slate-600 text-white rounded text-xs font-semibold transition disabled:opacity-50"
                  title="Print all active transactions for this customer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Active Transactions</span>
                </button>
              ) : activeSettlement ? (
                <button
                  type="button"
                  onClick={() => {
                    setPrintMode('settlement');
                    setTimeout(() => window.print(), 100);
                  }}
                  className="flex items-center space-x-1.5 px-3 py-1 bg-sky-700 hover:bg-sky-600 text-white rounded text-xs font-semibold transition"
                  title={`Print Settlement #${activeSettlement.settlementNumber}`}
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Settlement #{activeSettlement.settlementNumber}</span>
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => fetchCustomerTransactions(activeCustomerId)}
                className="text-slate-300 hover:text-white p-1 rounded hover:bg-slate-700 transition"
                title="Refresh customer transactions"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Customer Search-As-You-Go Selector Bar */}
          <div className="bg-slate-100/90 p-3.5 border-b border-slate-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label className="text-xs font-black uppercase tracking-wider text-slate-800 sm:w-32 shrink-0">
                  Customer Name
                </label>
                <div className="flex-1 max-w-xl">
                  <SearchableCustomerSelect
                    id="customer-panel-search"
                    customers={customers}
                    selectedId={activeCustomerId}
                    onSelect={(id) => {
                      setActiveCustomerId(id);
                      setSelectedSettlementTab('active');
                      fetchCustomerTransactions(id);
                    }}
                    label=""
                    placeholder="Search as you go by customer name or city..."
                    hideWalkin={true}
                    onAdvanceFocus={() => focusElement('cust-settlement-date')}
                  />
                </div>
              </div>

              {/* Action buttons on the right side of receive money */}
              <div className="flex items-center space-x-2 shrink-0">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => {
                    setPaymentData((prev) => ({
                      ...prev,
                      customerId: activeCustomerId,
                      amount: '',
                    }));
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setShowPaymentModal(true);
                  }}
                  className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition shadow-2xs"
                  title="Receive money for customer"
                >
                  <ArrowDownLeft className="w-3.5 h-3.5" />
                  <span>Receive Money</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => {
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setShowAddCustomer(true);
                  }}
                  className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition shadow-2xs"
                  title="Register a new customer account"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Customer</span>
                  <kbd className="ml-1 px-1 py-0.2 bg-sky-800 text-[10px] rounded font-mono">Alt+N</kbd>
                </button>
              </div>
            </div>
          </div>

          {/* Settlement Navigation Bar: Active vs Settlement 1, Settlement 2, Settlement 3 */}
          <div className="bg-slate-200/90 px-4 py-2.5 border-b border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center space-x-2 overflow-x-auto pb-1 sm:pb-0">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-600 shrink-0 mr-1">
                Records:
              </span>

              {/* Active Unsettled Tab */}
              <button
                type="button"
                onClick={() => setSelectedSettlementTab('active')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center space-x-2 transition shrink-0 ${
                  selectedSettlementTab === 'active'
                    ? 'bg-slate-900 text-white shadow-sm ring-1 ring-slate-900'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-sky-400" />
                <span>Active Transactions</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                    selectedSettlementTab === 'active'
                      ? 'bg-sky-500 text-white'
                      : 'bg-slate-100 text-slate-700 border border-slate-300'
                  }`}
                >
                  {unsettledTransactions.length}
                </span>
              </button>

              {/* Last 3 Settlement Tabs (Settlement 1, Settlement 2, Settlement 3) */}
              {[1, 2, 3].map((num) => {
                const settlement = lastThreeSettlements.find((s) => s.settlementNumber === num);
                const isSelected = selectedSettlementTab === num;

                if (settlement) {
                  const formattedDate = new Date(settlement.settledAt).toLocaleDateString('en-IN', {
                    day: '2-digit',
                    month: 'short',
                  });
                  const isLatest = num === 1;

                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setSelectedSettlementTab(num)}
                      className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center space-x-2 transition shrink-0 ${
                        isSelected
                          ? 'bg-sky-700 text-white shadow-sm ring-1 ring-sky-800'
                          : 'bg-white hover:bg-sky-50 text-slate-800 border border-slate-300'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-3.5 h-3.5 ${isSelected ? 'text-emerald-300' : 'text-emerald-600'}`}
                      />
                      <span>Settlement {num}</span>
                      {isLatest && (
                        <span
                          className={`text-[9px] font-black uppercase px-1 py-0.2 rounded ${
                            isSelected ? 'bg-sky-900/70 text-sky-200' : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          Latest
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-mono ${
                          isSelected ? 'text-sky-100' : 'text-slate-500'
                        }`}
                      >
                        ({formattedDate} • {settlement.txCount} txs)
                      </span>
                    </button>
                  );
                }

                return (
                  <button
                    key={num}
                    type="button"
                    disabled
                    className="px-3 py-1.5 rounded-lg font-medium text-xs flex items-center space-x-1.5 bg-slate-100/70 text-slate-400 border border-dashed border-slate-300 cursor-not-allowed shrink-0"
                    title={`No Settlement ${num} recorded yet`}
                  >
                    <span>Settlement {num}</span>
                    <span className="text-[10px] text-slate-400 italic">(Empty)</span>
                  </button>
                );
              })}
            </div>

            <div className="text-[11px] text-slate-600 shrink-0 hidden md:block">
              {selectedSettlementTab === 'active'
                ? 'Showing unsettled entries pending settlement'
                : `Showing transactions settled in Settlement #${selectedSettlementTab}`}
            </div>
          </div>

          {/* Upper Section: Conditional between New Transaction Entry Form and Settlement Archive Voucher */}
          {selectedSettlementTab === 'active' ? (
            <form onSubmit={handleSaveNewTransaction} className="bg-slate-50/70 p-5 border-b border-slate-300">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3.5 text-xs">
                {/* Left Column */}
                <div className="space-y-3">
                  <div className="flex items-center">
                    <label className="w-28 font-bold text-slate-700 shrink-0">Customer Name</label>
                    <input
                      type="text"
                      readOnly
                      value={activeCustomerData?.name || ''}
                      placeholder="Customer Name"
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded bg-slate-200/70 text-slate-800 font-bold cursor-not-allowed"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 font-bold text-slate-700 shrink-0">Balance</label>
                    <div className="flex-1">
                      <input
                        type="text"
                        readOnly
                        value={
                          activeCustomerData
                            ? Number(activeCustomerData.currentBalance || 0).toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                              })
                            : '0.00'
                        }
                        className={`w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-black text-sm cursor-not-allowed ${
                          Number(activeCustomerData?.currentBalance || 0) > 0
                            ? 'text-rose-600 bg-rose-50/50'
                            : 'text-slate-800 bg-slate-200/70'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 font-bold text-slate-700 shrink-0">Amount *</label>
                    <input
                      id="cust-tx-amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="0.00"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'cust-tx-desc' })}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded font-mono font-bold text-slate-900 bg-white focus:ring-2 focus:ring-sky-500 focus:outline-none text-sm"
                    />
                  </div>

                  <div className="flex items-center pt-1">
                    <label className="w-28 font-bold text-slate-700 shrink-0">Type</label>
                    <div className="flex items-center space-x-6">
                      <label className="inline-flex items-center space-x-2 cursor-pointer font-bold text-slate-800">
                        <input
                          type="radio"
                          name="txType"
                          value="WITHDRAW"
                          checked={txType === 'WITHDRAW'}
                          onChange={() => setTxType('WITHDRAW')}
                          className="text-sky-600 focus:ring-0"
                        />
                        <span>Withdraw (Debit)</span>
                      </label>

                      <label className="inline-flex items-center space-x-2 cursor-pointer font-bold text-slate-800">
                        <input
                          type="radio"
                          name="txType"
                          value="DEPOSIT"
                          checked={txType === 'DEPOSIT'}
                          onChange={() => setTxType('DEPOSIT')}
                          className="text-emerald-600 focus:ring-0"
                        />
                        <span>Deposit (Credit)</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Right Column */}
                <div className="space-y-3">
                  <div className="flex items-center">
                    <label className="w-28 font-bold text-slate-700 shrink-0">Date</label>
                    <input
                      id="cust-tx-date"
                      type="date"
                      required
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'cust-tx-amount' })}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded bg-white font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-start">
                    <label className="w-28 font-bold text-slate-700 pt-1 shrink-0">Description</label>
                    <div className="flex-1">
                      <textarea
                        id="cust-tx-desc"
                        rows={2}
                        placeholder="Transaction details / notes..."
                        value={txDescription}
                        onChange={(e) => setTxDescription(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            focusElement('cust-tx-save');
                          }
                        }}
                        className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white resize-none focus:ring-2 focus:ring-sky-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Action buttons below upper form */}
              <div className="flex justify-end space-x-2.5 pt-3 mt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={handleResetNewTransaction}
                  className="px-4 py-1.5 border border-slate-300 rounded bg-white hover:bg-slate-100 text-slate-700 font-semibold text-xs shadow-2xs transition"
                >
                  Reset
                </button>
                <button
                  type="submit"
                  id="cust-tx-save"
                  className="px-6 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded font-bold text-xs shadow-xs transition flex items-center space-x-1.5 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  <span>Save Transaction</span>
                  <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-[10px] font-mono text-sky-300">Alt+S</kbd>
                </button>
              </div>
            </form>
          ) : activeSettlement ? (
            <div className="bg-sky-50/80 border-b border-sky-200 p-4 animate-in fade-in duration-150">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 rounded-lg bg-sky-700 text-white flex items-center justify-center font-black text-sm shrink-0 shadow-xs">
                    S{activeSettlement.settlementNumber}
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h3 className="font-black text-slate-900 text-sm">
                        Settlement #{activeSettlement.settlementNumber} Archive
                      </h3>
                      <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-300">
                        SETTLED & LOCKED
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5 flex flex-wrap items-center gap-x-2">
                      <span>
                        Settled on:{' '}
                        <strong>
                          {new Date(activeSettlement.settledAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}{' '}
                          at{' '}
                          {new Date(activeSettlement.settledAt).toLocaleTimeString('en-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </strong>
                      </span>
                      <span>•</span>
                      <span className="font-mono text-slate-500">
                        ID: {activeSettlement.settlementId?.slice(0, 8)}...
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPrintMode('settlement');
                      setTimeout(() => window.print(), 100);
                    }}
                    className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-bold transition shadow-2xs"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Settlement Voucher</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedSettlementTab('active')}
                    className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold transition"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Active</span>
                  </button>
                </div>
              </div>

              {/* Settlement Totals Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3 pt-3 border-t border-sky-200 text-xs">
                <div className="bg-white/90 p-2.5 rounded-lg border border-sky-100 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Withdraw Amt (Debit)</span>
                  <p className="font-mono font-bold text-rose-600 text-sm mt-0.5">
                    ₹{activeSettlement.totalWithdraw.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-white/90 p-2.5 rounded-lg border border-sky-100 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Deposit Amt (Credit)</span>
                  <p className="font-mono font-bold text-emerald-600 text-sm mt-0.5">
                    ₹{activeSettlement.totalDeposit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div className="bg-white/90 p-2.5 rounded-lg border border-sky-100 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Round-Off Adj.</span>
                  <p className="font-mono font-bold text-amber-600 text-sm mt-0.5">
                    ₹{activeSettlement.roundingAmount.toFixed(2)}
                  </p>
                </div>
                <div className="bg-white/90 p-2.5 rounded-lg border border-sky-100 shadow-2xs">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Transactions Settled</span>
                  <p className="font-mono font-bold text-slate-800 text-sm mt-0.5">
                    {activeSettlement.txCount} Records
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          {/* Transactions Table */}
          <div className="overflow-x-auto min-h-[300px] max-h-[500px] overflow-y-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-100 border-b border-slate-300 z-10 shadow-2xs">
                <tr className="text-slate-700 uppercase font-bold text-[11px] tracking-wider">
                  <th className="py-2.5 px-3 w-10 text-center">
                    {selectedSettlementTab === 'active' ? (
                      <input
                        type="checkbox"
                        checked={
                          selectedTxIds.size === unsettledTransactions.length &&
                          unsettledTransactions.length > 0
                        }
                        onChange={toggleSelectAllTxs}
                        className="rounded text-sky-600 focus:ring-0"
                      />
                    ) : (
                      '#'
                    )}
                  </th>
                  <th className="py-2.5 px-3 w-28">Date</th>
                  <th className="py-2.5 px-4 text-right">Withdraw Amt</th>
                  <th className="py-2.5 px-4 text-right">Deposit Amt</th>
                  <th className="py-2.5 px-4">Description</th>
                  <th className="py-2.5 px-3 w-14 text-center">
                    {selectedSettlementTab === 'active' ? 'Edit' : 'Status'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {txLoading ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center text-slate-400">
                      <div className="w-5 h-5 border-2 border-slate-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                      Loading transactions...
                    </td>
                  </tr>
                ) : !activeCustomerId ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center text-slate-400">
                      <div className="space-y-1">
                        <User className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="font-semibold text-slate-700 text-sm">No customer selected</p>
                        <p className="text-xs text-slate-400">
                          Please search or select a customer account in the bar above to view their transactions.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : displayedTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-14 text-center text-slate-400">
                      {selectedSettlementTab === 'active' ? (
                        <div className="space-y-2">
                          <p className="font-semibold text-slate-600">No active unsettled transactions.</p>
                          <p className="text-xs text-slate-400">
                            All previous transactions for this customer have been settled.
                          </p>
                          {lastThreeSettlements.length > 0 && (
                            <div className="flex items-center justify-center space-x-2 pt-1">
                              <span className="text-xs text-slate-500">View recent settlements:</span>
                              {lastThreeSettlements.map((s) => (
                                <button
                                  key={s.settlementNumber}
                                  type="button"
                                  onClick={() => setSelectedSettlementTab(s.settlementNumber)}
                                  className="text-xs font-bold text-sky-600 hover:text-sky-800 underline"
                                >
                                  Settlement {s.settlementNumber}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        'No transactions found for this settlement.'
                      )}
                    </td>
                  </tr>
                ) : (
                  displayedTransactions.map((tx: any, idx: number) => {
                    const isSelected = selectedTxIds.has(tx.id);
                    const isSettledView = selectedSettlementTab !== 'active';

                    return (
                      <tr
                        key={tx.id}
                        onClick={() => {
                          if (!isSettledView) toggleSelectTx(tx.id);
                        }}
                        className={`transition ${
                          isSettledView
                            ? 'hover:bg-slate-50'
                            : isSelected
                            ? 'bg-sky-100/80 font-semibold cursor-pointer'
                            : 'hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        <td
                          className="py-2 px-3 text-center"
                          onClick={(e) => {
                            if (!isSettledView) e.stopPropagation();
                          }}
                        >
                          {isSettledView ? (
                            <span className="font-mono text-slate-400 text-[11px]">{idx + 1}</span>
                          ) : (
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectTx(tx.id)}
                              className="rounded text-sky-600 focus:ring-0"
                            />
                          )}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-600">
                          {new Date(tx.date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-2 px-4 text-right font-mono font-bold text-rose-700">
                          {tx.withdrawAmt > 0
                            ? tx.withdrawAmt.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })
                            : '0.00'}
                        </td>
                        <td className="py-2 px-4 text-right font-mono font-bold text-emerald-700">
                          {tx.depositAmt > 0
                            ? tx.depositAmt.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })
                            : '0.00'}
                        </td>
                        <td className="py-2 px-4 text-slate-700">
                          <div className="flex items-center space-x-2">
                            <span>{tx.description || '-'}</span>
                            {tx.isSettled && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                Settled
                              </span>
                            )}
                          </div>
                        </td>
                        <td
                          className="py-2 px-3 text-center"
                          onClick={(e) => {
                            if (!isSettledView) e.stopPropagation();
                          }}
                        >
                          {isSettledView ? (
                            <span className="text-emerald-600 font-bold text-[10px]">
                              ✓ Locked
                            </span>
                          ) : (tx.invoiceId || tx.entryType === 'INVOICE_DEBIT') ? (
                            <span
                              className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed inline-block"
                              title="Invoice transaction: Edit the invoice directly"
                            >
                              From Invoice
                            </span>
                          ) : (
                            <button
                              disabled={tx.isSettled}
                              onClick={() => openEditTxModal(tx)}
                              className="p-1 text-slate-500 hover:text-sky-700 hover:bg-slate-200 rounded disabled:opacity-20 transition"
                              title="Edit Transaction"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Bottom Footer Panel */}
          {selectedSettlementTab === 'active' ? (
            <div className="bg-slate-100 border-t border-slate-300 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Left: Summary totals from selected rows */}
              <div className="flex flex-wrap items-center gap-5 text-xs">
                <div>
                  <span className="font-bold text-slate-600 mr-2">Withdraw Amt</span>
                  <span className="font-mono font-bold text-rose-700 text-sm">
                    {selectedWithdrawTotal.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                <div>
                  <span className="font-bold text-slate-600 mr-2">Deposit Amt</span>
                  <span className="font-mono font-bold text-emerald-700 text-sm">
                    {selectedDepositTotal.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                <div className="border-l border-slate-300 pl-4">
                  <span className="font-bold text-slate-800 mr-2">Balance Amt</span>
                  <span
                    className={`font-mono font-black text-base ${
                      selectedBalanceAmt > 0
                        ? 'text-rose-600'
                        : selectedBalanceAmt < 0
                        ? 'text-emerald-600'
                        : 'text-slate-800'
                    }`}
                  >
                    {selectedBalanceAmt.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>

                {/* Status Message Badge */}
                <div className="text-[11px]">
                  {selectedTxList.length === 0 ? (
                    <span className="text-slate-400 italic">Select rows above to calculate settlement</span>
                  ) : isReadyToSettle ? (
                    <span className="inline-flex items-center text-emerald-800 font-bold bg-emerald-100 border border-emerald-300 px-2.5 py-1 rounded">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                      Balance 0.00 — Ready to Settle!
                    </span>
                  ) : (
                    <span className="inline-flex items-center text-amber-900 font-semibold bg-amber-100 border border-amber-300 px-2.5 py-1 rounded">
                      <AlertCircle className="w-3.5 h-3.5 mr-1 text-amber-600" />
                      Remaining: ₹{remainingToSettle.toFixed(2)} (Must be 0.00)
                    </span>
                  )}
                </div>
              </div>

              {/* Right: Date, Rounding Amt, Helper, Save */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700">
                  <span>Date</span>
                  <input
                    id="cust-settlement-date"
                    type="date"
                    value={settlementDate}
                    onChange={(e) => setSettlementDate(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
                        e.preventDefault();
                        focusElement('cust-rounding-amt');
                      } else if (e.key === 'Tab' && e.shiftKey) {
                        e.preventDefault();
                        focusElement('customer-panel-search');
                      }
                    }}
                    className="px-2 py-1 border border-slate-300 rounded bg-white text-xs font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700">
                  <span>Rounding Amt</span>
                  <input
                    id="cust-rounding-amt"
                    type="number"
                    step="0.01"
                    value={roundingAmt}
                    onChange={(e) => setRoundingAmt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
                        e.preventDefault();
                        focusElement('cust-settlement-save');
                      } else if (e.key === 'Tab' && e.shiftKey) {
                        e.preventDefault();
                        focusElement('cust-settlement-date');
                      }
                    }}
                    className="w-24 px-2 py-1 border border-slate-300 rounded bg-white text-right font-mono font-bold text-xs focus:ring-2 focus:ring-sky-500 focus:outline-none"
                  />
                </div>

                {/* Auto Rounding Helper button if non-zero balance */}
                {selectedTxList.length > 0 && Math.abs(selectedBalanceAmt) > 0.001 && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setRoundingAmt(selectedBalanceAmt.toString())}
                    className="px-2 py-1 bg-amber-200 hover:bg-amber-300 text-amber-900 rounded text-[11px] font-bold transition flex items-center space-x-1"
                    title="Auto-fill Rounding to bring balance to 0"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>
                      Fill {selectedBalanceAmt > 0 ? `₹${selectedBalanceAmt.toFixed(2)}` : `-₹${Math.abs(selectedBalanceAmt).toFixed(2)}`}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  id="cust-settlement-save"
                  disabled={!isReadyToSettle || settling}
                  onClick={handleSettleSelected}
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && !e.shiftKey) {
                      e.preventDefault();
                      focusElement('customer-panel-search');
                    } else if (e.key === 'Tab' && e.shiftKey) {
                      e.preventDefault();
                      focusElement('cust-rounding-amt');
                    }
                  }}
                  className="px-6 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-xs shadow-sm transition flex items-center space-x-1.5 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  {settling ? <span>Settling...</span> : <span>Save Settlement</span>}
                </button>
              </div>
            </div>
          ) : activeSettlement ? (
            <div className="bg-slate-100 border-t border-slate-300 p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center space-x-2 text-slate-600">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Showing <strong>{activeSettlement.entries.length}</strong> transactions contained in{' '}
                  <strong>Settlement #{activeSettlement.settlementNumber}</strong>. Net balanced with ₹
                  {activeSettlement.roundingAmount.toFixed(2)} round-off.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSettlementTab('active')}
                className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded font-bold text-xs shadow-2xs transition"
              >
                Go to Active Transactions
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>

      {/* MODAL: Print Outstanding Balances Report */}
      {showPrintModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
            {/* Top Modal Controls (Hidden in Print) */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 no-print">
              <div className="flex items-center space-x-2">
                <Printer className="w-5 h-5 text-sky-600" />
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Print Outstanding Balances List</h3>
                  <p className="text-xs text-slate-500">
                    Review statement list before printing or exporting
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Report</span>
                </button>
                <button
                  onClick={() => setShowPrintModal(false)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Printable Sheet Content */}
            <div className="p-4 bg-white text-slate-900 text-xs font-sans space-y-4">
              {/* Printable Header */}
              <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
                <div>
                  <h2 className="text-lg font-black uppercase tracking-tight text-slate-900">
                    {companyName || 'Enterprise ERP Suite'}
                  </h2>
                  <p className="text-sm font-bold text-slate-800 mt-0.5">
                    Customer Outstanding Dues Statement
                  </p>
                  <div className="text-[11px] text-slate-600 mt-1 flex flex-wrap gap-x-3">
                    <span>
                      Filter: <strong className="text-slate-900">{filterDueOnly ? 'Due Balance Only' : 'All Accounts'}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Place / City: <strong className="text-slate-900">{selectedPlace || 'All Locations'}</strong>
                    </span>
                  </div>
                </div>
                <div className="text-right text-[11px] text-slate-600">
                  <p>
                    Date: <strong className="text-slate-900">{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                  </p>
                  <p className="mt-0.5">
                    Time: <strong className="text-slate-900">{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong>
                  </p>
                  <p className="mt-0.5">
                    Total Listed: <strong className="text-slate-900">{filteredCustomers.length} Customers</strong>
                  </p>
                </div>
              </div>

              {/* Printable Table */}
              <table className="w-full text-left border-collapse text-xs mt-3">
                <thead>
                  <tr className="border-b-2 border-slate-900 bg-slate-100 text-slate-900 uppercase font-bold text-[11px]">
                    <th className="py-2 px-2 w-12 text-center">#</th>
                    <th className="py-2 px-3">Customer Name</th>
                    <th className="py-2 px-3">Place / City</th>
                    <th className="py-2 px-3 text-right">Outstanding Balance (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300">
                  {filteredCustomers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-500 italic">
                        No customer accounts found matching the criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredCustomers.map((c, idx) => {
                      const bal = Number(c.currentBalance || 0);
                      return (
                        <tr key={c.id} className="border-b border-slate-200">
                          <td className="py-2 px-2 text-center text-slate-500 font-mono text-[11px]">
                            {idx + 1}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-900">{c.name}</td>
                          <td className="py-2 px-3 text-slate-700">{c.place || '-'}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                            ₹ {bal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* DEDICATED PRINT CONTAINER */}
      {printMode === 'outstanding' && (
        <div className="print-only p-6 bg-white text-slate-900 text-xs font-sans space-y-4">
          <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                {companyName || 'Enterprise ERP Suite'}
              </h2>
              <p className="text-sm font-bold text-slate-800 mt-0.5">
                Customer Outstanding Dues Statement
              </p>
              <div className="text-xs text-slate-600 mt-1 flex space-x-3">
                <span>Filter: <strong>{filterDueOnly ? 'Due Balance Only' : 'All Accounts'}</strong></span>
                <span>•</span>
                <span>Place / City: <strong>{selectedPlace || 'All Locations'}</strong></span>
              </div>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p>Date: <strong>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></p>
              <p>Time: <strong>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong></p>
              <p>Total Customers: <strong>{filteredCustomers.length}</strong></p>
            </div>
          </div>

          <table className="w-full text-left border-collapse text-xs mt-4">
            <thead>
              <tr className="border-b-2 border-slate-900 bg-slate-100 text-slate-900 uppercase font-bold text-xs">
                <th className="py-2 px-2 w-12 text-center">#</th>
                <th className="py-2 px-3">Customer Name</th>
                <th className="py-2 px-3">Place / City</th>
                <th className="py-2 px-3 text-right">Outstanding Balance (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {filteredCustomers.map((c, idx) => {
                const bal = Number(c.currentBalance || 0);
                return (
                  <tr key={c.id} className="border-b border-slate-200">
                    <td className="py-2 px-2 text-center text-slate-500 font-mono">{idx + 1}</td>
                    <td className="py-2 px-3 font-semibold text-slate-900">{c.name}</td>
                    <td className="py-2 px-3 text-slate-700">{c.place || '-'}</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                      ₹ {bal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {printMode === 'statement' && selectedCustomer && (
        <div className="print-only p-6 bg-white text-slate-900 text-xs font-sans space-y-4">
          <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                {companyName || 'Enterprise ERP Suite'}
              </h2>
              <p className="text-sm font-bold text-slate-800 mt-0.5">
                Customer Account Statement — All Transactions
              </p>
              <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-2">
                <span>Customer: <strong>{selectedCustomer.name}</strong></span>
                <span>•</span>
                <span>Place: <strong>{selectedCustomer.place || 'N/A'}</strong></span>
                <span>•</span>
                <span>Period: <strong>{startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Present'}` : 'Complete History'}</strong></span>
              </div>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p>Print Date: <strong>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></p>
              <p>Print Time: <strong>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong></p>
              <div className="mt-2 text-sm font-black font-mono">
                Current Due:{' '}
                <span className="text-rose-600">
                  ₹ {Number(selectedCustomer.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
                <th className="py-2 px-3">Invoice / Ref #</th>
                <th className="py-2 px-3 text-right">Debit / Billed (+)</th>
                <th className="py-2 px-3 text-right">Credit / Paid (-)</th>
                <th className="py-2 px-3 text-right">Running Balance (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {ledgerEntries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500 italic">
                    No transactions recorded for this customer.
                  </td>
                </tr>
              ) : (
                ledgerEntries.map((ent, idx) => {
                  const isDebit = ent.entryType === 'INVOICE_SALE';
                  const isCredit = ent.entryType === 'PAYMENT_RECEIVED' || ent.entryType === 'ADVANCE_DEPOSIT';
                  const amt = Number(ent.amount || 0);
                  return (
                    <tr key={ent.id || idx} className="border-b border-slate-200">
                      <td className="py-2 px-2 text-center text-slate-500 font-mono">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono">{new Date(ent.date).toLocaleDateString('en-IN')}</td>
                      <td className="py-2 px-3 font-semibold">
                        {ent.entryType === 'INVOICE_SALE' ? 'Invoice Sale' : ent.entryType === 'PAYMENT_RECEIVED' ? 'Payment Received' : ent.entryType === 'ADVANCE_DEPOSIT' ? 'Advance Deposit' : ent.entryType}
                      </td>
                      <td className="py-2 px-3 font-mono">{ent.invoiceNumber || ent.description || '-'}</td>
                      <td className="py-2 px-3 text-right font-mono">
                        {isDebit ? `₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {isCredit ? `₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        ₹{Number(ent.runningBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-900 bg-slate-100 font-bold text-xs">
                <td colSpan={4} className="py-2.5 px-3 text-right uppercase">
                  Total ({ledgerEntries.length} Transactions):
                </td>
                <td className="py-2.5 px-3 text-right font-mono">
                  ₹{ledgerEntries.filter(e => e.entryType === 'INVOICE_SALE').reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
                <td className="py-2.5 px-3 text-right font-mono">
                  ₹{ledgerEntries.filter(e => e.entryType === 'PAYMENT_RECEIVED' || e.entryType === 'ADVANCE_DEPOSIT').reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-sm font-black">
                  ₹{Number(selectedCustomer.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {printMode === 'transactions' && (activeCustomerData || customers.find(c => c.id === activeCustomerId)) && (() => {
        const cust = activeCustomerData || customers.find(c => c.id === activeCustomerId);
        return (
          <div className="print-only p-6 bg-white text-slate-900 text-xs font-sans space-y-4">
            <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                  {companyName || 'Enterprise ERP Suite'}
                </h2>
                <p className="text-sm font-bold text-slate-800 mt-0.5">
                  Customer Transaction Record & Ledger
                </p>
                <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-2">
                  <span>Customer: <strong>{cust.name}</strong></span>
                  <span>•</span>
                  <span>Place / City: <strong>{cust.place || 'N/A'}</strong></span>
                  <span>•</span>
                  <span>History Filter: <strong>{includeSettled ? 'All Records (Including Settled)' : 'Active / Unsettled Records'}</strong></span>
                </div>
              </div>
              <div className="text-right text-xs text-slate-600">
                <p>Print Date: <strong>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></p>
                <p>Print Time: <strong>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong></p>
                <div className="mt-2 text-sm font-black font-mono">
                  Current Due: <span className="text-rose-600">₹ {Number(cust.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-xs mt-4">
              <thead>
                <tr className="border-b-2 border-slate-900 bg-slate-100 text-slate-900 uppercase font-bold text-[11px]">
                  <th className="py-2 px-2 w-10 text-center">#</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3 text-right">Withdraw Amt (Debit)</th>
                  <th className="py-2 px-3 text-right">Deposit Amt (Credit)</th>
                  <th className="py-2 px-4">Description</th>
                  <th className="py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {displayedTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 italic">
                      No transactions recorded for this customer.
                    </td>
                  </tr>
                ) : (
                  displayedTransactions.map((tx: any, idx: number) => {
                    const isWithdraw = tx.withdrawAmt > 0 || tx.entryType === 'INVOICE_DEBIT' || tx.type === 'WITHDRAW';
                    const isDeposit = tx.depositAmt > 0 || tx.entryType === 'PAYMENT_CREDIT' || tx.type === 'DEPOSIT';
                    const wAmt = tx.withdrawAmt > 0 ? tx.withdrawAmt : isWithdraw ? Number(tx.amount || 0) : 0;
                    const dAmt = tx.depositAmt > 0 ? tx.depositAmt : isDeposit ? Number(tx.amount || 0) : 0;

                    return (
                      <tr key={tx.id || idx} className="border-b border-slate-200">
                        <td className="py-2 px-2 text-center text-slate-500 font-mono">{idx + 1}</td>
                        <td className="py-2 px-3 font-mono">{new Date(tx.date).toLocaleDateString('en-IN')}</td>
                        <td className="py-2 px-3 font-semibold">
                          {isWithdraw ? 'Withdrawal' : isDeposit ? 'Deposit' : 'Transaction'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-rose-700 font-bold">
                          {wAmt > 0 ? `₹${wAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-emerald-700 font-bold">
                          {dAmt > 0 ? `₹${dAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                        </td>
                        <td className="py-2 px-4 text-slate-700">{tx.description || '-'}</td>
                        <td className="py-2 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              tx.isSettled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {tx.isSettled ? 'SETTLED' : 'ACTIVE'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 bg-slate-100 font-bold text-xs">
                  <td colSpan={3} className="py-2.5 px-3 text-right uppercase">
                    Total ({displayedTransactions.length} Transactions):
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-rose-700">
                    ₹{displayedTransactions.reduce((sum: number, t: any) => sum + (t.withdrawAmt || (t.entryType === 'INVOICE_DEBIT' || t.type === 'WITHDRAW' ? Number(t.amount || 0) : 0)), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                    ₹{displayedTransactions.reduce((sum: number, t: any) => sum + (t.depositAmt || (t.entryType === 'PAYMENT_CREDIT' || t.type === 'DEPOSIT' ? Number(t.amount || 0) : 0)), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        );
      })()}

      {/* DEDICATED PRINT CONTAINER: Individual Settlement Voucher */}
      {printMode === 'settlement' && activeSettlement && (() => {
        const cust = activeCustomerData || customers.find((c) => c.id === activeCustomerId);
        return (
          <div className="print-only p-6 bg-white text-slate-900 text-xs font-sans space-y-4">
            <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                  {companyName || 'Enterprise ERP Suite'}
                </h2>
                <p className="text-sm font-bold text-slate-800 mt-0.5">
                  Customer Settlement Voucher — Settlement #{activeSettlement.settlementNumber}
                </p>
                <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-2">
                  <span>
                    Customer: <strong>{cust?.name || 'Customer'}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Place / City: <strong>{cust?.place || 'N/A'}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Settled Date:{' '}
                    <strong>
                      {new Date(activeSettlement.settledAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}{' '}
                      at{' '}
                      {new Date(activeSettlement.settledAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    Settlement ID: <strong className="font-mono">{activeSettlement.settlementId}</strong>
                  </span>
                </div>
              </div>
              <div className="text-right text-xs text-slate-600">
                <p>
                  Print Date: <strong>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong>
                </p>
                <p>
                  Print Time: <strong>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong>
                </p>
                <div className="mt-2 text-sm font-black font-mono">
                  Settled Total:{' '}
                  <span className="text-emerald-700">
                    ₹ {activeSettlement.totalWithdraw.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-xs mt-4">
              <thead>
                <tr className="border-b-2 border-slate-900 bg-slate-100 text-slate-900 uppercase font-bold text-[11px]">
                  <th className="py-2 px-2 w-10 text-center">#</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3 text-right">Withdraw Amt (Debit)</th>
                  <th className="py-2 px-3 text-right">Deposit Amt (Credit)</th>
                  <th className="py-2 px-4">Description</th>
                  <th className="py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {activeSettlement.entries.map((tx: any, idx: number) => (
                  <tr key={tx.id || idx} className="border-b border-slate-200">
                    <td className="py-2 px-2 text-center text-slate-500 font-mono">{idx + 1}</td>
                    <td className="py-2 px-3 font-mono">{new Date(tx.date).toLocaleDateString('en-IN')}</td>
                    <td className="py-2 px-3 text-right font-mono text-rose-700 font-bold">
                      {tx.withdrawAmt > 0
                        ? `₹${Number(tx.withdrawAmt).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                        : '-'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-emerald-700 font-bold">
                      {tx.depositAmt > 0
                        ? `₹${Number(tx.depositAmt).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                        : '-'}
                    </td>
                    <td className="py-2 px-4 text-slate-700">{tx.description || '-'}</td>
                    <td className="py-2 px-3 text-center font-bold text-emerald-700 text-[10px]">
                      SETTLED
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 bg-slate-100 font-bold text-xs">
                  <td colSpan={2} className="py-2.5 px-3 text-right uppercase">
                    Total ({activeSettlement.entries.length} Transactions):
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-rose-700">
                    ₹{activeSettlement.totalWithdraw.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono text-emerald-700">
                    ₹{activeSettlement.totalDeposit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td colSpan={2} className="py-2.5 px-3 text-right font-mono">
                    Round-off: ₹{activeSettlement.roundingAmount.toFixed(2)} | Net: Balanced ₹0.00
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        );
      })()}

      {/* MODAL: Add Customer */}
      {showAddCustomer && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-lg">Add Customer Account</h3>
              <button onClick={() => setShowAddCustomer(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateCustomer} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Customer / Business Name *
                </label>
                <input
                  id="add-customer-name"
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g., Rajesh Kumar / M/s Agrawal Brothers"
                  value={newCustomer.name}
                  onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'add-customer-place' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Place / City *
                </label>
                <SearchablePlaceInput
                  id="add-customer-place"
                  value={newCustomer.place}
                  onChange={(val) => setNewCustomer({ ...newCustomer, place: val })}
                  places={uniquePlaces}
                  counts={placeCounts}
                  required
                  placeholder="Search as you go or type city / place..."
                  onAdvanceFocus={() => focusElement('save-customer-btn')}
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowAddCustomer(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="save-customer-btn"
                  onKeyDown={(e) => {
                    if (e.key === 'Tab' && !e.shiftKey) {
                      e.preventDefault();
                      focusElement('add-customer-name');
                    } else if (e.key === 'Tab' && e.shiftKey) {
                      e.preventDefault();
                      focusElement('add-customer-place');
                    }
                  }}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  <span>Save Customer</span>
                  <kbd className="px-1.5 py-0.5 bg-sky-700 border border-sky-500 rounded text-[10px] font-mono">Alt+S</kbd>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Receive Customer Payment */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
                <DollarSign className="w-5 h-5 text-emerald-600" />
                <span>Receive Customer Payment</span>
              </h3>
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
                <SearchableCustomerSelect
                  id="payment-modal-customer"
                  customers={customers}
                  selectedId={paymentData.customerId}
                  onSelect={(id) => setPaymentData({ ...paymentData, customerId: id })}
                  label="Customer / Account"
                  placeholder="Search as you go by customer name or city..."
                  hideWalkin={true}
                  required={true}
                  onAdvanceFocus={() => focusElement('payment-modal-amount')}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Payment Amount (₹) *
                </label>
                <input
                  id="payment-modal-amount"
                  type="number"
                  step="0.01"
                  required
                  min="0.01"
                  placeholder="0.00"
                  value={paymentData.amount}
                  onChange={(e) => setPaymentData({ ...paymentData, amount: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'payment-modal-date' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Payment Date *
                </label>
                <input
                  id="payment-modal-date"
                  type="date"
                  required
                  value={paymentData.date}
                  onChange={(e) => setPaymentData({ ...paymentData, date: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'payment-modal-desc' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Description / Receipt Note
                </label>
                <input
                  id="payment-modal-desc"
                  type="text"
                  placeholder="e.g., Paid via UPI / Cheque #1234"
                  value={paymentData.description}
                  onChange={(e) => setPaymentData({ ...paymentData, description: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      focusElement('record-payment-btn');
                    }
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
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
                  type="submit"
                  id="record-payment-btn"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <span>Record Payment</span>
                  <kbd className="px-1.5 py-0.5 bg-emerald-700 border border-emerald-500 rounded text-[10px] font-mono">Alt+S</kbd>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Customer Statement / Ledger with Date Range Filter */}
      {showLedgerModal && selectedCustomer && (
        <div className={`fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center no-print ${isLedgerFullScreen ? 'p-0' : 'p-4'}`}>
          <div className={`bg-white shadow-2xl flex flex-col transition-all duration-150 ${
            isLedgerFullScreen
              ? 'w-screen h-screen rounded-none p-6 overflow-hidden'
              : 'max-w-3xl w-full p-6 max-h-[90vh] rounded-xl overflow-y-auto'
          }`}>
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
              <div>
                <h3 className="font-bold text-slate-900 text-lg">Customer Account Statement</h3>
                <p className="text-xs text-slate-500">
                  {selectedCustomer.name} • {selectedCustomer.place} • Current Due: ₹{' '}
                  <span className="font-bold text-rose-600">
                    {Number(selectedCustomer.currentBalance).toLocaleString('en-IN')}
                  </span>
                </p>
              </div>
              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPrintMode('statement');
                    setTimeout(() => window.print(), 100);
                  }}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold transition shadow-xs"
                  title="Print all transactions for this customer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Transactions</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsLedgerFullScreen((prev) => !prev)}
                  title={isLedgerFullScreen ? 'Exit Full Screen' : 'Full Screen'}
                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                >
                  {isLedgerFullScreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>
                <button
                  onClick={() => {
                    setShowLedgerModal(false);
                    setIsLedgerFullScreen(false);
                  }}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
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
                  onClick={() => fetchLedger(selectedCustomer.id, startDate, endDate)}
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
                  fetchLedger(selectedCustomer.id);
                }}
                className="text-slate-500 hover:text-slate-800 underline"
              >
                Reset Dates
              </button>
            </div>

            {/* Statement Table */}
            <div className={`border border-slate-200 rounded-lg ${isLedgerFullScreen ? 'flex-1 overflow-auto' : 'overflow-hidden'}`}>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold uppercase border-b border-slate-200">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-right">Debit (Owed +)</th>
                    <th className="py-2.5 px-3 text-right">Credit (Paid -)</th>
                    <th className="py-2.5 px-3 text-right">Running Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerEntries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-6 text-center text-slate-400">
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
                              ent.entryType === 'INVOICE_DEBIT'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {ent.entryType === 'INVOICE_DEBIT' ? 'Invoice' : 'Payment'}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-slate-800">{ent.description || '-'}</td>
                        <td className="py-2 px-3 text-right font-semibold text-rose-600">
                          {ent.entryType === 'INVOICE_DEBIT' ? `₹ ${Number(ent.amount).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-semibold text-emerald-600">
                          {ent.entryType === 'PAYMENT_CREDIT' ? `₹ ${Number(ent.amount).toLocaleString('en-IN')}` : '-'}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-slate-900">
                          ₹ {Number(ent.runningBalance).toLocaleString('en-IN')}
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

      {/* MODAL: Edit Transaction */}
      {editingTx && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Edit Transaction</h3>
                <p className="text-xs text-slate-500">ID: {editingTx.id.slice(0, 8)}...</p>
              </div>
              <button
                onClick={() => setEditingTx(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveEditTx} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Type</label>
                <div className="flex items-center space-x-6">
                  <label className="inline-flex items-center space-x-2 cursor-pointer font-semibold text-slate-800">
                    <input
                      type="radio"
                      name="editTxType"
                      value="WITHDRAW"
                      checked={editTxForm.type === 'WITHDRAW'}
                      onChange={() => setEditTxForm({ ...editTxForm, type: 'WITHDRAW' })}
                      className="text-sky-600 focus:ring-0"
                    />
                    <span>Withdraw (Debit)</span>
                  </label>

                  <label className="inline-flex items-center space-x-2 cursor-pointer font-semibold text-slate-800">
                    <input
                      type="radio"
                      name="editTxType"
                      value="DEPOSIT"
                      checked={editTxForm.type === 'DEPOSIT'}
                      onChange={() => setEditTxForm({ ...editTxForm, type: 'DEPOSIT' })}
                      className="text-emerald-600 focus:ring-0"
                    />
                    <span>Deposit (Credit)</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={editTxForm.amount}
                  onChange={(e) => setEditTxForm({ ...editTxForm, amount: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded font-mono font-bold text-sm"
                />
                {parseFloat(editTxForm.amount) === 0 && (
                  <p className="text-[11px] text-amber-600 mt-1 font-semibold">
                    Amount is ₹0. Please enter a mandatory reason/description below.
                  </p>
                )}
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={editTxForm.date}
                  onChange={(e) => setEditTxForm({ ...editTxForm, date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Description {parseFloat(editTxForm.amount) === 0 ? <span className="text-rose-600 font-bold">* (Required for ₹0)</span> : null}
                </label>
                <textarea
                  rows={2}
                  required={parseFloat(editTxForm.amount) === 0}
                  placeholder={parseFloat(editTxForm.amount) === 0 ? "Enter mandatory reason for setting amount to ₹0..." : "Notes or description..."}
                  value={editTxForm.description}
                  onChange={(e) => setEditTxForm({ ...editTxForm, description: e.target.value })}
                  className={`w-full px-3 py-1.5 border rounded resize-none ${
                    parseFloat(editTxForm.amount) === 0 && !editTxForm.description.trim()
                      ? 'border-rose-400 bg-rose-50/30 focus:border-rose-500'
                      : 'border-slate-300'
                  }`}
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="px-4 py-2 border border-slate-300 rounded text-slate-700 font-semibold text-xs hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editLoading}
                  className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded font-bold text-xs shadow-xs"
                >
                  {editLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
