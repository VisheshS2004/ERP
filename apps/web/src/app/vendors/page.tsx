'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  Store,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  AlertCircle,
  X,
  CreditCard,
  Receipt,
  Search,
  DollarSign,
  Layers,
  Edit3,
  SlidersHorizontal,
  PlusCircle,
  MinusCircle,
  Package,
  FileText,
  Trash2,
  AlertTriangle,
  RefreshCw,
  Edit2,
  Sparkles,
  Filter,
  Users,
  Maximize2,
  Minimize2,
  Printer,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { computeUnitTiers, getItemUnitBreakdown } from '../../lib/unitPricing';
import SearchableVendorSelect from '../../components/ui/SearchableVendorSelect';
import AddUnitModal, { ADD_NEW_UNIT_VALUE } from '../../components/ui/AddUnitModal';
import { notifyTransactionSaved } from '../../components/ui/TransactionNotification';
import { handleEnterAsTab, focusElement, useErpShortcuts } from '../../lib/keyboardNav';

export default function VendorsPage() {
  const { user, companyName, isAdmin, canAccessAdmin, loading: authLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'transactions' | 'vendors' | 'items'>('transactions');
  const [vendors, setVendors] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoading, setInitialLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Vendor Transaction Panel State
  const [activeVendorId, setActiveVendorId] = useState<string>('');
  const [activeVendorData, setActiveVendorData] = useState<any | null>(null);
  const [vendorTransactions, setVendorTransactions] = useState<any[]>([]);
  const [txLoading, setTxLoading] = useState(false);
  const [includeSettled, setIncludeSettled] = useState(false);

  // New Transaction Form State (No Credit Score)
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txDescription, setTxDescription] = useState('');
  const [txUnderReview, setTxUnderReview] = useState(false);
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<'WITHDRAW' | 'DEPOSIT'>('WITHDRAW');

  // Settlement State
  const [selectedTxIds, setSelectedTxIds] = useState<Set<string>>(new Set());
  const [settlementDate, setSettlementDate] = useState(new Date().toISOString().slice(0, 10));
  const [roundingAmt, setRoundingAmt] = useState('0.00');
  const [settling, setSettling] = useState(false);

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

  useErpShortcuts({
    tabs: [
      { key: 'transactions', name: 'Vendor Transactions' },
      { key: 'vendors', name: 'Vendors Directory' },
      { key: 'items', name: 'Item Pricing' },
    ],
    activeTab,
    setActiveTab,
    onSave: () => {
      if (showAddVendorModal) {
        document.getElementById('save-vendor-btn')?.click();
      } else if (showPaymentModal) {
        document.getElementById('confirm-vendor-payment-btn')?.click();
      } else if (activeTab === 'transactions') {
        document.getElementById('vendor-tx-save')?.click();
      }
    },
    onNew: () => {
      setShowAddVendorModal(true);
      setTimeout(() => focusElement('add-vendor-name'), 50);
    },
    onCancel: () => {
      if (showAddVendorModal) setShowAddVendorModal(false);
      else if (showPaymentModal) setShowPaymentModal(false);
      else if (showAdjustmentModal) setShowAdjustmentModal(false);
      else if (showLedgerModal) setShowLedgerModal(false);
      else if (showEditItemPriceModal) setShowEditItemPriceModal(false);
      else if (showAddItemModal) setShowAddItemModal(false);
    },
  });

  // Modals
  const [showAddVendorModal, setShowAddVendorModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);
  const [showLedgerModal, setShowLedgerModal] = useState(false);
  const [isLedgerFullScreen, setIsLedgerFullScreen] = useState(false);
  const [printMode, setPrintMode] = useState<'statement' | 'transactions'>('statement');
  const [showEditItemPriceModal, setShowEditItemPriceModal] = useState(false);
  const [showAddItemModal, setShowAddItemModal] = useState(false);

  // Forms
  const [newVendorData, setNewVendorData] = useState({
    name: '',
    phone: '',
    place: '',
  });

  const [paymentData, setPaymentData] = useState({
    vendorId: '',
    amount: '',
    notes: '',
    date: new Date().toISOString().slice(0, 10),
  });

  const [adjustmentData, setAdjustmentData] = useState({
    vendorId: '',
    type: 'ADD' as 'ADD' | 'SUBTRACT',
    amount: '',
    description: '',
    date: new Date().toISOString().slice(0, 10),
  });

  // Selected Vendor for Ledger
  const [selectedVendor, setSelectedVendor] = useState<any | null>(null);
  const [ledgerEntries, setLedgerEntries] = useState<any[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Item Price Edit State
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [itemPriceInput, setItemPriceInput] = useState('');
  const [itemPriceUnitId, setItemPriceUnitId] = useState('');
  const [itemVendorInput, setItemVendorInput] = useState('');

  // New Item State (defined in Vendors section)
  const [newItem, setNewItem] = useState({
    sku: '',
    name: '',
    description: '',
    largestUnitId: '',
    purchasePriceLargest: '',
    baseUnitId: '',
    multiplier: '50',
    trackTransporter: false,
    costPricePerBaseUnit: '',
    vendorId: '',
  });

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Delete Vendor State (2-step confirmation)
  const [vendorToDelete, setVendorToDelete] = useState<any | null>(null);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Add New Unit Modal State
  const [addUnitTarget, setAddUnitTarget] = useState<'largest' | 'base' | null>(null);

  const handleUnitCreated = (created: { id: string; name: string }) => {
    setUnits((prev) => {
      if (prev.some((u) => u.id === created.id)) return prev;
      return [...prev, created].sort((a, b) => a.name.localeCompare(b.name));
    });
    if (addUnitTarget === 'largest') {
      setNewItem((prev) => ({ ...prev, largestUnitId: created.id }));
    } else if (addUnitTarget === 'base') {
      setNewItem((prev) => ({ ...prev, baseUnitId: created.id }));
    }
  };

  const initiateDeleteVendor = (vendor: any) => {
    setVendorToDelete(vendor);
    setDeleteStep(1);
    setDeleteConfirmName('');
    setDeleteError(null);
  };

  const closeDeleteModal = () => {
    if (deleteLoading) return;
    setVendorToDelete(null);
    setDeleteStep(1);
    setDeleteConfirmName('');
    setDeleteError(null);
  };

  const handleProceedToStep2 = () => {
    setDeleteStep(2);
    setDeleteConfirmName('');
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!vendorToDelete) return;
    if (deleteConfirmName.trim().toLowerCase() !== vendorToDelete.name.trim().toLowerCase()) {
      setDeleteError(`Name mismatch. Please type exactly: ${vendorToDelete.name}`);
      return;
    }

    try {
      setDeleteLoading(true);
      setDeleteError(null);
      await api.vendors.deleteVendor(vendorToDelete.id);
      setSuccessMsg(`Vendor "${vendorToDelete.name}" was permanently deleted.`);
      closeDeleteModal();
      await loadData();
    } catch (err: any) {
      console.error('Failed to delete vendor:', err);
      setDeleteError(err.message || 'Failed to delete vendor');
    } finally {
      setDeleteLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !canAccessAdmin) {
      router.push('/');
      return;
    }
    if (canAccessAdmin) {
      loadData().finally(() => setInitialLoading(false));
    }
  }, [authLoading, canAccessAdmin]);

  async function loadData(preferredVendorId?: string) {
    try {
      setLoading(true);
      const [vData, iData, uData] = await Promise.all([
        api.vendors.getVendors(),
        api.inventory.getItems(),
        api.inventory.getUnits(),
      ]);
      setVendors(vData);
      setItems(iData);
      setUnits(uData);

      const targetId = preferredVendorId || activeVendorId || '';
      if (targetId) {
        setActiveVendorId(targetId);
        fetchVendorTransactions(targetId, includeSettled);
      } else {
        setActiveVendorId('');
        setActiveVendorData(null);
        setVendorTransactions([]);
      }

      if (uData.length > 0) {
        setUnits(uData);
      }
    } catch (err) {
      console.error('Failed to load vendors/items:', err);
    } finally {
      setLoading(false);
    }
  }

  const refreshVendorsList = async (targetVendorId?: string) => {
    try {
      const vData = await api.vendors.getVendors();
      setVendors(vData);
      const vId = targetVendorId || activeVendorId;
      if (vId) {
        const found = vData.find((v: any) => v.id === vId);
        if (found) {
          setActiveVendorData(found);
        }
      }
    } catch (err) {
      console.error('Failed to refresh vendors:', err);
    }
  };

  const fetchVendorTransactions = async (vendorId: string, incSettled = includeSettled) => {
    if (!vendorId) return;
    try {
      setTxLoading(true);
      const res = await api.vendors.getVendorTransactions(vendorId, incSettled);
      setVendorTransactions(res.entries || []);
      setActiveVendorData(res.vendor || null);
      setSelectedTxIds(new Set());
      setRoundingAmt('0.00');
    } catch (err: any) {
      console.error('Failed to load vendor transactions:', err);
      setErrorMsg(err.message || 'Failed to load transactions');
    } finally {
      setTxLoading(false);
    }
  };

  const handleSaveNewTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVendorId) {
      setErrorMsg('Please select a vendor first');
      return;
    }
    const amt = parseFloat(txAmount);
    if (!amt || amt <= 0 || isNaN(amt)) {
      setErrorMsg('Transaction amount must be greater than zero');
      return;
    }

    try {
      setErrorMsg(null);
      setSuccessMsg(null);
      await api.vendors.createVendorTransaction({
        vendorId: activeVendorId,
        type: txType,
        amount: amt,
        date: txDate,
        description: txDescription,
        underReview: txUnderReview,
      });
      notifyTransactionSaved('Vendor Transaction Saved', `Transaction of ₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} saved in database`);
      setSuccessMsg(`Transaction of ₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} recorded successfully.`);
      setTxAmount('');
      setTxDescription('');
      setTxUnderReview(false);
      await Promise.all([
        fetchVendorTransactions(activeVendorId, includeSettled),
        refreshVendorsList(activeVendorId),
      ]);
    } catch (err: any) {
      console.error('Failed to record transaction:', err);
      setErrorMsg(err.message || 'Failed to record transaction');
    }
  };

  const handleResetNewTransaction = () => {
    setTxAmount('');
    setTxDescription('');
    setTxUnderReview(false);
    setTxType('WITHDRAW');
    setTxDate(new Date().toISOString().slice(0, 10));
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const toggleSelectTx = (id: string) => {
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
    if (selectedTxIds.size === vendorTransactions.length && vendorTransactions.length > 0) {
      setSelectedTxIds(new Set());
    } else {
      setSelectedTxIds(new Set(vendorTransactions.map((t) => t.id)));
    }
  };

  // Settlement calculations
  const selectedTxList = useMemo(() => {
    return vendorTransactions.filter((t) => selectedTxIds.has(t.id));
  }, [vendorTransactions, selectedTxIds]);

  const selectedWithdrawTotal = useMemo(() => {
    return selectedTxList.reduce((sum, t) => sum + (t.withdrawAmt || 0), 0);
  }, [selectedTxList]);

  const selectedDepositTotal = useMemo(() => {
    return selectedTxList.reduce((sum, t) => sum + (t.depositAmt || 0), 0);
  }, [selectedTxList]);

  const selectedBalanceAmt = useMemo(() => {
    return selectedWithdrawTotal - selectedDepositTotal;
  }, [selectedWithdrawTotal, selectedDepositTotal]);

  const remainingToSettle = useMemo(() => {
    const roundVal = parseFloat(roundingAmt) || 0;
    return selectedBalanceAmt - roundVal;
  }, [selectedBalanceAmt, roundingAmt]);

  const isReadyToSettle = useMemo(() => {
    return selectedTxList.length > 0 && Math.abs(remainingToSettle) <= 0.01;
  }, [selectedTxList, remainingToSettle]);

  const handleSettleSelected = async () => {
    if (!isReadyToSettle) return;
    if (!activeVendorId) return;

    try {
      setSettling(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      const res = await api.vendors.settleVendorTransactions({
        vendorId: activeVendorId,
        transactionIds: Array.from(selectedTxIds),
        roundingAmount: parseFloat(roundingAmt) || 0,
        settlementDate,
      });

      notifyTransactionSaved('Vendor Settlement Saved', `Successfully settled ${res.settledCount} transactions in database`);
      setSuccessMsg(
        `Settlement successful! ${res.settledCount} transactions settled (Ref: #${res.settlementId?.slice(0, 8)}).`
      );
      setSelectedTxIds(new Set());
      setRoundingAmt('0.00');
      await Promise.all([
        fetchVendorTransactions(activeVendorId, includeSettled),
        refreshVendorsList(activeVendorId),
      ]);
    } catch (err: any) {
      console.error('Settlement failed:', err);
      setErrorMsg(err.message || 'Failed to complete settlement');
    } finally {
      setSettling(false);
    }
  };

  const openEditTxModal = (tx: any) => {
    if (tx.isSettled) return;
    if (tx.itemId || tx.entryType === 'PURCHASE_INWARD') {
      setErrorMsg('This transaction was generated from a stock purchase inward. To edit it, please edit the inventory inward record.');
      return;
    }
    setEditingTx(tx);
    const txTypeVal =
      tx.entryType === 'PURCHASE_INWARD' || tx.entryType === 'WITHDRAW' || (tx.entryType === 'ADJUSTMENT' && tx.amount >= 0)
        ? 'WITHDRAW'
        : 'DEPOSIT';
    setEditTxForm({
      amount: String(tx.amount || ''),
      type: txTypeVal,
      date: tx.date ? new Date(tx.date).toISOString().slice(0, 10) : '',
      description: tx.description || tx.notes || '',
      underReview: !!tx.underReview,
    });
  };

  const handleUpdateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;

    const amt = parseFloat(editTxForm.amount);
    if (!amt || amt <= 0) {
      setErrorMsg('Transaction amount must be greater than zero');
      return;
    }

    try {
      setEditLoading(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      await api.vendors.updateVendorTransaction(editingTx.id, {
        amount: amt,
        type: editTxForm.type,
        date: editTxForm.date,
        description: editTxForm.description,
        underReview: editTxForm.underReview,
      });

      notifyTransactionSaved('Vendor Transaction Updated', `Transaction updated to ₹${amt.toLocaleString('en-IN', { minimumFractionDigits: 2 })} in database`);
      setSuccessMsg('Transaction updated successfully.');
      setEditingTx(null);
      await Promise.all([
        fetchVendorTransactions(activeVendorId, includeSettled),
        refreshVendorsList(activeVendorId),
      ]);
    } catch (err: any) {
      console.error('Failed to update transaction:', err);
      setErrorMsg(err.message || 'Failed to update transaction');
    } finally {
      setEditLoading(false);
    }
  };

  // Handle Create Vendor
  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      if (!newVendorData.name.trim()) {
        setErrorMsg('Vendor name is required');
        return;
      }
      await api.vendors.createVendor(newVendorData);
      notifyTransactionSaved('Vendor Created', `Vendor "${newVendorData.name}" saved in database`);
      setShowAddVendorModal(false);
      setNewVendorData({ name: '', phone: '', place: '' });
      loadData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create vendor');
    }
  };

  // Handle Record Payment
  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const amt = Number(paymentData.amount);
      if (isNaN(amt) || amt <= 0) {
        setErrorMsg('Please enter a valid positive payment amount');
        return;
      }
      await api.vendors.recordPayment({
        vendorId: paymentData.vendorId,
        amount: amt,
        notes: paymentData.notes,
        date: paymentData.date,
      });

      notifyTransactionSaved('Payment Recorded', `Payment of ₹${amt.toLocaleString('en-IN')} to vendor saved in database`);
      setSuccessMsg('Payment to vendor recorded successfully!');
      setTimeout(() => {
        setShowPaymentModal(false);
        setSuccessMsg(null);
        setPaymentData({
          vendorId: '',
          amount: '',
          notes: '',
          date: new Date().toISOString().slice(0, 10),
        });
        loadData();
        if (selectedVendor && selectedVendor.id === paymentData.vendorId) {
          openLedgerModal(selectedVendor);
        }
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to record payment');
    }
  };

  // Handle Record Adjustment (+ / -)
  const handleRecordAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const amt = Number(adjustmentData.amount);
      if (isNaN(amt) || amt <= 0) {
        setErrorMsg('Please enter a valid positive adjustment amount');
        return;
      }
      if (!adjustmentData.description.trim()) {
        setErrorMsg('A description/reason is required for every vendor balance adjustment');
        return;
      }

      await api.vendors.recordAdjustment({
        vendorId: adjustmentData.vendorId,
        amount: amt,
        type: adjustmentData.type,
        description: adjustmentData.description.trim(),
        date: adjustmentData.date,
      });

      const actionWord = adjustmentData.type === 'ADD' ? 'added (+)' : 'subtracted (-)';
      notifyTransactionSaved('Adjustment Saved', `Balance adjustment of ₹${amt.toLocaleString('en-IN')} saved in database`);
      setSuccessMsg(`Balance adjustment of ₹${amt.toLocaleString('en-IN')} ${actionWord} recorded successfully!`);
      setTimeout(() => {
        setShowAdjustmentModal(false);
        setSuccessMsg(null);
        setAdjustmentData({
          vendorId: '',
          type: 'ADD',
          amount: '',
          description: '',
          date: new Date().toISOString().slice(0, 10),
        });
        loadData();
        if (selectedVendor && selectedVendor.id === adjustmentData.vendorId) {
          openLedgerModal(selectedVendor);
        }
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to record adjustment');
    }
  };

  // Handle Ledger Modal
  const openLedgerModal = async (vendor: any) => {
    setSelectedVendor(vendor);
    setShowLedgerModal(true);
    setLedgerLoading(true);
    try {
      const ledger = await api.vendors.getLedger(vendor.id, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const entries = Array.isArray(ledger) ? ledger : (ledger.entries || []);
      setLedgerEntries(entries);
      if (ledger.vendor) setSelectedVendor(ledger.vendor);
    } catch (err) {
      console.error('Failed to load vendor ledger:', err);
    } finally {
      setLedgerLoading(false);
    }
  };

  const handleFilterLedger = async () => {
    if (!selectedVendor) return;
    setLedgerLoading(true);
    try {
      const ledger = await api.vendors.getLedger(selectedVendor.id, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const entries = Array.isArray(ledger) ? ledger : (ledger.entries || []);
      setLedgerEntries(entries);
      if (ledger.vendor) setSelectedVendor(ledger.vendor);
    } catch (err) {
      console.error('Failed to filter vendor ledger:', err);
    } finally {
      setLedgerLoading(false);
    }
  };

  // Open Edit Item Price Modal
  const openEditPriceModal = (item: any) => {
    setEditingItem(item);
    const breakdown = getItemUnitBreakdown(item, units);
    const targetUnitId = breakdown.largestUnit.id || item.baseUnitId;
    setItemPriceUnitId(targetUnitId);

    const largestFactor = breakdown.largestUnit.factorToBase || 1;
    const largestPrice = item.costPricePerBaseUnit
      ? (Math.round((Number(item.costPricePerBaseUnit) * largestFactor + Number.EPSILON) * 100) / 100).toFixed(2)
      : '';
    setItemPriceInput(largestPrice);
    setItemVendorInput(item.vendorId || '');
    setErrorMsg(null);
    setSuccessMsg(null);
    setShowEditItemPriceModal(true);
  };

  // Handle Save Item Price & Vendor
  const handleSaveItemPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const val = parseFloat(itemPriceInput);
      if (isNaN(val) || val < 0) {
        setErrorMsg('Please enter a valid positive purchase price');
        return;
      }

      const breakdown = getItemUnitBreakdown(editingItem, units);
      const targetTier = breakdown.tiers.find((t) => t.unitId === itemPriceUnitId);
      const factor = targetTier ? targetTier.factorToBase : 1;
      const basePrice = factor > 0 ? val / factor : val;

      await api.vendors.updateItemPrice(
        editingItem.id,
        basePrice,
        itemVendorInput ? itemVendorInput : null
      );
      notifyTransactionSaved('Price Updated', 'Purchase price configuration saved in database');
      setSuccessMsg('Purchase price and vendor saved successfully!');
      setTimeout(() => {
        setShowEditItemPriceModal(false);
        setSuccessMsg(null);
        loadData();
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update item purchase price');
    }
  };

  // Handle Create New Item in Vendor section
  const handleCreateNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const priceVal = parseFloat(newItem.purchasePriceLargest);
      if (isNaN(priceVal) || priceVal < 0) {
        setErrorMsg('Please enter a valid positive purchase price');
        return;
      }

      const multVal = Math.max(1, parseFloat(newItem.multiplier) || 1);
      const isMultiUnit = newItem.largestUnitId && newItem.baseUnitId && newItem.largestUnitId !== newItem.baseUnitId;
      const baseCost = isMultiUnit ? (priceVal / multVal) : priceVal;

      const conversions = isMultiUnit
        ? [
            {
              unitId: newItem.largestUnitId,
              multiplier: multVal,
              parentUnitId: newItem.baseUnitId,
            },
          ]
        : [];

      await api.vendors.createItem({
        sku: newItem.sku.trim(),
        name: newItem.name.trim(),
        description: newItem.description.trim(),
        baseUnitId: newItem.baseUnitId,
        costPricePerBaseUnit: baseCost,
        vendorId: newItem.vendorId ? newItem.vendorId : undefined,
        trackTransporter: newItem.trackTransporter,
        conversions,
      });

      notifyTransactionSaved('Product Saved', `Product "${newItem.name.trim()}" saved in database`);
      setSuccessMsg('Product created with fixed purchase price!');
      setTimeout(() => {
        setShowAddItemModal(false);
        setSuccessMsg(null);
        setNewItem({
          sku: '',
          name: '',
          description: '',
          largestUnitId: '',
          purchasePriceLargest: '',
          baseUnitId: '',
          multiplier: '50',
          trackTransporter: false,
          costPricePerBaseUnit: '',
          vendorId: '',
        });
        loadData();
      }, 1000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create product');
    }
  };

  // Filtered Vendors & Items
  const filteredVendors = vendors.filter((v) => {
    const q = searchTerm.toLowerCase();
    return (
      v.name.toLowerCase().includes(q) ||
      (v.phone && v.phone.toLowerCase().includes(q)) ||
      (v.place && v.place.toLowerCase().includes(q))
    );
  });

  const filteredItems = items.filter((i) => {
    const q = searchTerm.toLowerCase();
    return (
      i.name.toLowerCase().includes(q) ||
      i.sku.toLowerCase().includes(q) ||
      (i.vendorName && i.vendorName.toLowerCase().includes(q))
    );
  });

  // KPI Calculations
  const totalPayable = vendors.reduce((acc, v) => acc + (Number(v.currentBalance) || 0), 0);
  const vendorsWithPayable = vendors.filter((v) => (Number(v.currentBalance) || 0) > 0).length;

  if (authLoading || initialLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-sky-600"></div>
      </div>
    );
  }

  return (
    <>
    <div className="space-y-6 pb-12 no-print">
      {/* Page Header */}
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center space-x-2.5">
          <Store className="w-7 h-7 text-sky-600 shrink-0" />
          <span>Vendors & Purchase Management</span>
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Track vendor payables, automatic inward cost accruals, payment vouchers, manual adjustments, and fixed item purchase pricing.
        </p>
      </div>
      {/* Tabs and Search Bar */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Tabs */}
          <div className="flex flex-wrap items-center gap-2 bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => {
                setActiveTab('transactions');
              }}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                activeTab === 'transactions'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <DollarSign className="w-4 h-4" />
              <span>Vendor Transaction & Settlement Panel</span>
              <kbd className={`px-1 py-0.2 rounded text-[10px] font-mono ${activeTab === 'transactions' ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-200 text-slate-500'}`}>Alt+1</kbd>
            </button>

            <button
              onClick={() => setActiveTab('vendors')}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                activeTab === 'vendors'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>Vendors & Payables Directory ({vendors.length})</span>
              <kbd className={`px-1 py-0.2 rounded text-[10px] font-mono ${activeTab === 'vendors' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-500'}`}>Alt+2</kbd>
            </button>

            <button
              onClick={() => setActiveTab('items')}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-md text-xs font-semibold transition ${
                activeTab === 'items'
                  ? 'bg-white text-sky-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Item Purchase Pricing Master ({items.length})</span>
              <kbd className={`px-1 py-0.2 rounded text-[10px] font-mono ${activeTab === 'items' ? 'bg-sky-100 text-sky-800' : 'bg-slate-200 text-slate-500'}`}>Alt+3</kbd>
            </button>
          </div>

          {/* Search & Actions */}
          <div className="flex items-center space-x-3">
            {activeTab !== 'transactions' && (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder={
                    activeTab === 'vendors'
                      ? 'Search vendor name, phone, place...'
                      : 'Search item name, SKU, vendor...'
                  }
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs w-64 focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>
            )}

            {activeTab === 'items' && (
              <button
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setShowAddItemModal(true);
                }}
                className="flex items-center space-x-1 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Item with Purchase Price</span>
              </button>
            )}

            {activeTab === 'vendors' && (
              <button
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setShowAddVendorModal(true);
                }}
                className="flex items-center space-x-1 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Vendor</span>
              </button>
            )}
          </div>
        </div>

        {/* TAB: Vendor Transaction & Settlement Panel */}
        {activeTab === 'transactions' && (
          <div className="animate-in fade-in duration-150">
            {/* Window Title Header */}
            <div className="bg-slate-800 text-white px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="flex items-center space-x-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500 inline-block"></span>
                  <span className="w-3 h-3 rounded-full bg-amber-400 inline-block"></span>
                  <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block"></span>
                </div>
                <span className="font-bold text-sm text-slate-100 ml-1">Vendor Transaction</span>
              </div>

              <div className="flex items-center space-x-4 text-xs">
                <label className="flex items-center space-x-1.5 cursor-pointer text-slate-300 hover:text-white">
                  <input
                    type="checkbox"
                    checked={includeSettled}
                    onChange={(e) => {
                      setIncludeSettled(e.target.checked);
                      fetchVendorTransactions(activeVendorId, e.target.checked);
                    }}
                    className="rounded text-sky-500 focus:ring-0"
                  />
                  <span>Show Settled History</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    setPrintMode('transactions');
                    setTimeout(() => window.print(), 100);
                  }}
                  disabled={!activeVendorId || vendorTransactions.length === 0}
                  className="flex items-center space-x-1.5 px-3 py-1 bg-slate-700 hover:bg-slate-600 text-white rounded text-xs font-semibold transition disabled:opacity-50"
                  title="Print all transactions for this vendor"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print All Transactions</span>
                </button>

                <button
                  type="button"
                  onClick={() => fetchVendorTransactions(activeVendorId, includeSettled)}
                  className="text-slate-300 hover:text-white p-1 rounded hover:bg-slate-700 transition"
                  title="Refresh transactions"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Vendor Search-As-You-Go Selector Bar */}
            <div className="bg-slate-100/90 p-3.5 border-b border-slate-300">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <label className="text-xs font-black uppercase tracking-wider text-slate-800 sm:w-32 shrink-0">
                    Vendor Name
                  </label>
                  <div className="flex-1 max-w-xl">
                    <SearchableVendorSelect
                      id="vendor-panel-search"
                      vendors={vendors}
                      selectedId={activeVendorId}
                      onSelect={(id) => {
                        setActiveVendorId(id);
                        fetchVendorTransactions(id, includeSettled);
                      }}
                      label=""
                      placeholder="Search as you go by vendor name, place, or phone..."
                      onAdvanceFocus={() => focusElement('vendor-tx-date')}
                    />
                  </div>
                </div>

                {/* Action buttons on the right side of selector */}
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentData((prev) => ({
                        ...prev,
                        vendorId: activeVendorId,
                        amount: '',
                      }));
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      setShowPaymentModal(true);
                    }}
                    className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition shadow-2xs"
                    title="Pay Vendor"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>Pay Vendor</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setSuccessMsg(null);
                      setShowAddVendorModal(true);
                    }}
                    className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition shadow-2xs"
                    title="Register a new vendor account"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Vendor</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Transaction Alert Notifications */}
            {errorMsg && (
              <div className="mx-4 mt-3 p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-center justify-between text-rose-700 text-xs font-semibold animate-in fade-in">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMsg(null)}
                  className="text-rose-500 hover:text-rose-700 p-1 rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {successMsg && (
              <div className="mx-4 mt-3 p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center justify-between text-emerald-700 text-xs font-semibold animate-in fade-in">
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{successMsg}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSuccessMsg(null)}
                  className="text-emerald-500 hover:text-emerald-700 p-1 rounded"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Upper Form (Vendor Details & New Transaction Entry) */}
            <form onSubmit={handleSaveNewTransaction} className="bg-slate-50/70 p-5 border-b border-slate-300">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3.5 text-xs">
                {/* Left Column */}
                <div className="space-y-3">
                  <div className="flex items-center">
                    <label className="w-28 font-bold text-slate-700 shrink-0">Vendor Name</label>
                    <input
                      type="text"
                      readOnly
                      value={activeVendorData?.name || vendors.find((v) => v.id === activeVendorId)?.name || ''}
                      placeholder="Vendor Name"
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded bg-slate-200/70 text-slate-800 font-bold cursor-not-allowed"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 font-bold text-slate-700 shrink-0">Payable Balance</label>
                    <div className="flex-1">
                      <input
                        type="text"
                        readOnly
                        value={
                          activeVendorData
                            ? Number(activeVendorData.currentBalance || 0).toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                              })
                            : Number(vendors.find((v) => v.id === activeVendorId)?.currentBalance || 0).toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                              })
                        }
                        className={`w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-black text-sm cursor-not-allowed ${
                          Number(activeVendorData?.currentBalance ?? vendors.find((v) => v.id === activeVendorId)?.currentBalance ?? 0) > 0
                            ? 'text-rose-600 bg-rose-50/50'
                            : 'text-slate-800 bg-slate-200/70'
                        }`}
                      />
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 font-bold text-slate-700 shrink-0">Amount *</label>
                    <input
                      id="vendor-tx-amount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="0.00"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'vendor-tx-desc' })}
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
                        <span>Withdraw (Debit / Inward +)</span>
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
                        <span>Deposit (Credit / Payment -)</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Right Column */}
                <div className="space-y-3">
                  <div className="flex items-center">
                    <label className="w-28 font-bold text-slate-700 shrink-0">Date</label>
                    <input
                      id="vendor-tx-date"
                      type="date"
                      required
                      value={txDate}
                      onChange={(e) => setTxDate(e.target.value)}
                      onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'vendor-tx-amount' })}
                      className="flex-1 px-3 py-1.5 border border-slate-300 rounded bg-white font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-start">
                    <label className="w-28 font-bold text-slate-700 pt-1 shrink-0">Description</label>
                    <div className="flex-1 space-y-1.5">
                      <textarea
                        id="vendor-tx-desc"
                        rows={3}
                        placeholder="Transaction details / notes / bill ref..."
                        value={txDescription}
                        onChange={(e) => setTxDescription(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            focusElement('vendor-tx-save');
                          }
                        }}
                        className="w-full px-3 py-1.5 border border-slate-300 rounded bg-white resize-none focus:ring-2 focus:ring-sky-500 focus:outline-none"
                      />
                      <label className="inline-flex items-center space-x-2 cursor-pointer text-slate-700 font-semibold">
                        <input
                          type="checkbox"
                          checked={txUnderReview}
                          onChange={(e) => setTxUnderReview(e.target.checked)}
                          className="rounded text-amber-600 focus:ring-0"
                        />
                        <span>Under Review</span>
                      </label>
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
                  id="vendor-tx-save"
                  className="px-6 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded font-bold text-xs shadow-xs transition flex items-center space-x-1.5 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  <span>Save</span>
                  <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-600 rounded text-[10px] font-mono text-sky-300">Alt+S</kbd>
                </button>
              </div>
            </form>

            {/* Transactions Table */}
            <div className="overflow-x-auto min-h-[300px] max-h-[500px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-100 border-b border-slate-300 z-10 shadow-2xs">
                  <tr className="text-slate-700 uppercase font-bold text-[11px] tracking-wider">
                    <th className="py-2.5 px-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={
                          selectedTxIds.size === vendorTransactions.length && vendorTransactions.length > 0
                        }
                        onChange={toggleSelectAllTxs}
                        className="rounded text-sky-600 focus:ring-0"
                      />
                    </th>
                    <th className="py-2.5 px-3 w-28">Date</th>
                    <th className="py-2.5 px-4 text-right">Withdraw Amt</th>
                    <th className="py-2.5 px-4 text-right">Deposit Amt</th>
                    <th className="py-2.5 px-4">Description / Notes</th>
                    <th className="py-2.5 px-3 w-14 text-center">Edit</th>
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
                  ) : !activeVendorId ? (
                    <tr>
                      <td colSpan={6} className="py-14 text-center text-slate-400">
                        <div className="space-y-1">
                          <Store className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                          <p className="font-semibold text-slate-700 text-sm">No vendor selected</p>
                          <p className="text-xs text-slate-400">
                            Please search or select a vendor account in the bar above to view their transactions.
                          </p>
                        </div>
                      </td>
                    </tr>
                  ) : vendorTransactions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-14 text-center text-slate-400">
                        {includeSettled ? (
                          'No transactions recorded for this vendor.'
                        ) : (
                          <div className="space-y-2">
                            <p className="font-semibold text-slate-600">No unsettled transactions.</p>
                            <p className="text-xs text-slate-400">All previous transactions for this vendor are settled and archived.</p>
                            <button
                              type="button"
                              onClick={() => {
                                setIncludeSettled(true);
                                fetchVendorTransactions(activeVendorId, true);
                              }}
                              className="text-xs font-semibold text-sky-600 hover:underline"
                            >
                              View Settled Transaction History
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    vendorTransactions.map((tx) => {
                      const isSelected = selectedTxIds.has(tx.id);
                      return (
                        <tr
                          key={tx.id}
                          onClick={() => toggleSelectTx(tx.id)}
                          className={`cursor-pointer transition ${
                            isSelected ? 'bg-sky-100/80 font-semibold' : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectTx(tx.id)}
                              className="rounded text-sky-600 focus:ring-0"
                            />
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
                              <span>{tx.description || tx.notes || '-'}</span>
                              {tx.underReview && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                                  Under Review
                                </span>
                              )}
                              {tx.isSettled && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                  Settled
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                            {tx.isSettled ? (
                              <span className="text-emerald-600 font-bold text-[10px]">
                                ✓ Locked
                              </span>
                            ) : (tx.itemId || tx.entryType === 'PURCHASE_INWARD') ? (
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed inline-block"
                                title="Stock purchase inward: Edit from inventory inwards"
                              >
                                Inward Stock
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

            {/* Bottom Footer Panel (Withdraw, Deposit, Balance, Rounding, Save) */}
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
                    <span className="text-slate-400 italic">Select rows above to calculate</span>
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
                    type="date"
                    value={settlementDate}
                    onChange={(e) => setSettlementDate(e.target.value)}
                    className="px-2 py-1 border border-slate-300 rounded bg-white text-xs font-medium"
                  />
                </div>

                <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-700">
                  <span>Rounding Amt</span>
                  <input
                    type="number"
                    step="0.01"
                    value={roundingAmt}
                    onChange={(e) => setRoundingAmt(e.target.value)}
                    className="w-24 px-2 py-1 border border-slate-300 rounded bg-white text-right font-mono font-bold text-xs"
                  />
                </div>

                {/* Auto Rounding Helper button if non-zero balance */}
                {selectedTxList.length > 0 && Math.abs(selectedBalanceAmt) > 0.001 && (
                  <button
                    type="button"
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
                  disabled={!isReadyToSettle || settling}
                  onClick={handleSettleSelected}
                  className="px-6 py-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded font-bold text-xs shadow-sm transition flex items-center space-x-1.5"
                >
                  {settling ? <span>Settling...</span> : <span>Save</span>}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: Vendors & Payables Table */}
        {activeTab === 'vendors' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-semibold">Vendor Name</th>
                  <th className="py-3.5 px-4 font-semibold">Contact & Location</th>
                  <th className="py-3.5 px-4 font-semibold">Assigned Items</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Net Payable Balance</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVendors.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400 text-xs">
                      No vendors found. Click "+ Add Vendor" above to register your first supplier.
                    </td>
                  </tr>
                ) : (
                  filteredVendors.map((vendor) => {
                    const balance = Number(vendor.currentBalance || 0);
                    const vendorItems = items.filter((i) => i.vendorId === vendor.id);
                    return (
                      <tr key={vendor.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-xs">
                              {vendor.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="font-semibold text-slate-900">{vendor.name}</div>
                              <div className="text-[11px] text-slate-400">ID: {vendor.id.slice(0, 8)}...</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          <div>{vendor.phone || 'No phone'}</div>
                          <div className="text-slate-400">{vendor.place || 'No address'}</div>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          {vendorItems.length > 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                              {vendorItems.length} {vendorItems.length === 1 ? 'item' : 'items'}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">None</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div
                            className={`font-mono font-bold text-sm ${
                              balance > 0
                                ? 'text-rose-600'
                                : balance < 0
                                ? 'text-emerald-600'
                                : 'text-slate-500'
                            }`}
                          >
                            ₹{balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {balance > 0 ? 'To Pay' : balance < 0 ? 'Advance / Excess' : 'Settled'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-center space-x-1.5">
                            {/* Open Transactions */}
                            <button
                              onClick={() => {
                                setActiveVendorId(vendor.id);
                                fetchVendorTransactions(vendor.id, includeSettled);
                                setActiveTab('transactions');
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-md transition flex items-center space-x-1"
                              title="Open Vendor Transaction & Settlement Panel"
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                              <span>Transactions</span>
                            </button>

                            {/* View Ledger */}
                            <button
                              onClick={() => openLedgerModal(vendor)}
                              className="px-2.5 py-1 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md transition flex items-center space-x-1"
                              title="View Ledger Statement"
                            >
                              <BookOpen className="w-3.5 h-3.5" />
                              <span>Statement</span>
                            </button>

                            {/* Print Transactions */}
                            <button
                              onClick={async () => {
                                setSelectedVendor(vendor);
                                try {
                                  const ledger = await api.vendors.getLedger(vendor.id, {
                                    startDate: startDate || undefined,
                                    endDate: endDate || undefined,
                                  });
                                  const entries = Array.isArray(ledger) ? ledger : (ledger.entries || []);
                                  setLedgerEntries(entries);
                                  if (ledger.vendor) setSelectedVendor(ledger.vendor);
                                } catch (err) {
                                  console.error('Failed to load ledger for print:', err);
                                }
                                setPrintMode('statement');
                                setTimeout(() => window.print(), 100);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md transition flex items-center space-x-1"
                              title="Print statement & transactions for this vendor"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Print</span>
                            </button>

                            {/* Record Payout */}
                            <button
                              onClick={() => {
                                setPaymentData((prev) => ({
                                  ...prev,
                                  vendorId: vendor.id,
                                  amount: balance > 0 ? String(balance) : '',
                                }));
                                setErrorMsg(null);
                                setSuccessMsg(null);
                                setShowPaymentModal(true);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition flex items-center space-x-1"
                              title="Record Payment"
                            >
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              <span>Pay</span>
                            </button>

                            {/* Adjust Balance */}
                            <button
                              onClick={() => {
                                setAdjustmentData((prev) => ({
                                  ...prev,
                                  vendorId: vendor.id,
                                  amount: '',
                                  description: '',
                                }));
                                setErrorMsg(null);
                                setSuccessMsg(null);
                                setShowAdjustmentModal(true);
                              }}
                              className="px-2.5 py-1 text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-md transition flex items-center space-x-1"
                              title="Add or Subtract Balance"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5" />
                              <span>Adjust</span>
                            </button>

                            {/* Delete Vendor (Admin Only - 2-step confirmation) */}
                            {isAdmin && (
                              <button
                                onClick={() => initiateDeleteVendor(vendor)}
                                className="px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-md transition flex items-center space-x-1"
                                title="Delete Vendor"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2: Item Purchase Pricing Master */}
        {activeTab === 'items' && (
          <div className="overflow-x-auto">
            <div className="p-3.5 bg-sky-50/70 border-b border-sky-100 text-xs text-sky-900 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Package className="w-4 h-4 text-sky-600 shrink-0" />
                <span>
                  <b>Purchase Price Master:</b> Prices defined here are automatically used during stock inward receipts.
                  Inward stock operators do not enter purchase prices; vendor payables are calculated automatically.
                </span>
              </div>
            </div>

            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3.5 px-4 font-semibold">SKU Code</th>
                  <th className="py-3.5 px-4 font-semibold">Product Name</th>
                  <th className="py-3.5 px-4 font-semibold">Base Unit</th>
                  <th className="py-3.5 px-4 font-semibold">Default Vendor</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Fixed Purchase Price</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400 text-xs">
                      No items found matching the search criteria.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => {
                    const price = Number(item.costPricePerBaseUnit || 0);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4 font-mono text-xs font-bold text-slate-700">
                          {item.sku}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-900">
                          {item.name}
                          {item.description && (
                            <div className="text-[11px] text-slate-400">{item.description}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600">
                          <span className="px-2 py-0.5 bg-slate-100 rounded text-slate-700 font-medium">
                            {item.baseUnitName || 'piece'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs">
                          {item.vendorName ? (
                            <span className="font-semibold text-sky-800 flex items-center space-x-1">
                              <Store className="w-3.5 h-3.5 text-sky-600" />
                              <span>{item.vendorName}</span>
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Not Assigned</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {price > 0 ? (() => {
                            const bd = getItemUnitBreakdown(item, units);
                            const hasLargerUnit = bd.largestUnit.id && bd.largestUnit.id !== item.baseUnitId;
                            const largestPrice = Math.round((price * bd.largestUnit.factorToBase + Number.EPSILON) * 100) / 100;
                            return (
                              <div>
                                <div className="font-mono font-bold text-emerald-700 text-sm">
                                  ₹{Number(hasLargerUnit ? largestPrice : price).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                                {hasLargerUnit ? (
                                  <div className="text-[10px] text-slate-500 font-medium">
                                    / {bd.largestUnit.name}{' '}
                                    <span className="text-[9px] text-slate-400 font-normal">
                                      (₹{price.toFixed(2)}/{item.baseUnitName})
                                    </span>
                                  </div>
                                ) : (
                                  <div className="text-[10px] text-slate-400">
                                    / {item.baseUnitName || 'unit'}
                                  </div>
                                )}
                              </div>
                            );
                          })() : (
                            <span className="text-xs text-amber-600 font-medium bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                              Not Set (₹0.00)
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            onClick={() => openEditPriceModal(item)}
                            className="px-3 py-1 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition inline-flex items-center space-x-1 shadow-2xs"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-sky-600" />
                            <span>Edit Rate & Vendor</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL 1: Add New Vendor */}
      {showAddVendorModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <Store className="w-5 h-5 text-sky-600" />
                <span>Register New Vendor</span>
              </h3>
              <button
                onClick={() => setShowAddVendorModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreateVendor} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Vendor / Supplier Name *
                </label>
                <input
                  id="add-vendor-name"
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Acme Rice Mills Ltd."
                  value={newVendorData.name}
                  onChange={(e) => setNewVendorData({ ...newVendorData, name: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'add-vendor-phone' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Contact Phone
                </label>
                <input
                  id="add-vendor-phone"
                  type="text"
                  placeholder="e.g. +91 98765 43210"
                  value={newVendorData.phone}
                  onChange={(e) => setNewVendorData({ ...newVendorData, phone: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'add-vendor-place' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  City / Location / Address
                </label>
                <input
                  id="add-vendor-place"
                  type="text"
                  placeholder="e.g. Karnal, Haryana"
                  value={newVendorData.place}
                  onChange={(e) => setNewVendorData({ ...newVendorData, place: e.target.value })}
                  onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'save-vendor-btn' })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddVendorModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="save-vendor-btn"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5 focus:ring-2 focus:ring-sky-500 focus:outline-none"
                >
                  <span>Save Vendor</span>
                  <kbd className="px-1.5 py-0.5 bg-sky-700 border border-sky-500 rounded text-[10px] font-mono">Alt+S</kbd>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Record Payment */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <CreditCard className="w-5 h-5 text-emerald-600" />
                <span>Record Vendor Payment Voucher</span>
              </h3>
              <button
                onClick={() => setShowPaymentModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleRecordPayment} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Select Vendor *
                </label>
                <select
                  required
                  value={paymentData.vendorId}
                  onChange={(e) => setPaymentData({ ...paymentData, vendorId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="">-- Choose Vendor --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} (Balance: ₹{Number(v.currentBalance || 0).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Amount Paid (₹) *
                  </label>
                  <input
                    id="vendor-payment-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="e.g. 50000"
                    value={paymentData.amount}
                    onChange={(e) => setPaymentData({ ...paymentData, amount: e.target.value })}
                    onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'vendor-payment-date' })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Payment Date *
                  </label>
                  <input
                    id="vendor-payment-date"
                    type="date"
                    required
                    value={paymentData.date}
                    onChange={(e) => setPaymentData({ ...paymentData, date: e.target.value })}
                    onKeyDown={(e) => handleEnterAsTab(e, { nextElementId: 'vendor-payment-notes' })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Payment Reference / Mode / Notes
                </label>
                <input
                  id="vendor-payment-notes"
                  type="text"
                  placeholder="e.g. RTGS UTR #12345678, Cheque #0045, Cash"
                  value={paymentData.notes}
                  onChange={(e) => setPaymentData({ ...paymentData, notes: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      focusElement('confirm-vendor-payment-btn');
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
                  id="confirm-vendor-payment-btn"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm flex items-center space-x-1.5 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                >
                  <span>Confirm Payment</span>
                  <kbd className="px-1.5 py-0.5 bg-emerald-700 border border-emerald-500 rounded text-[10px] font-mono">Alt+S</kbd>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Manual Adjustment (+ / -) with mandatory description */}
      {showAdjustmentModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <SlidersHorizontal className="w-5 h-5 text-purple-600" />
                <span>Adjust Vendor Balance (+ / -)</span>
              </h3>
              <button
                onClick={() => setShowAdjustmentModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 mt-2">
              Add or subtract any amount from a vendor's account with a mandatory description/reason.
            </p>

            {errorMsg && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="mt-3 p-3 bg-purple-50 border border-purple-200 text-purple-700 rounded-lg text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleRecordAdjustment} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Select Vendor *
                </label>
                <select
                  required
                  value={adjustmentData.vendorId}
                  onChange={(e) => setAdjustmentData({ ...adjustmentData, vendorId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-1 focus:ring-purple-500"
                >
                  <option value="">-- Choose Vendor --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} (Current: ₹{Number(v.currentBalance || 0).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              {/* Action Type Toggle */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Adjustment Action *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAdjustmentData({ ...adjustmentData, type: 'ADD' })}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center space-x-1.5 border transition ${
                      adjustmentData.type === 'ADD'
                        ? 'bg-rose-50 border-rose-400 text-rose-700 shadow-2xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <PlusCircle className="w-4 h-4 text-rose-600" />
                    <span>ADD Amount (+ Payable)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setAdjustmentData({ ...adjustmentData, type: 'SUBTRACT' })}
                    className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center space-x-1.5 border transition ${
                      adjustmentData.type === 'SUBTRACT'
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-700 shadow-2xs'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <MinusCircle className="w-4 h-4 text-emerald-600" />
                    <span>SUBTRACT (- Payable)</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  {adjustmentData.type === 'ADD'
                    ? 'Increases what you owe to this vendor (e.g. extra charges, missed bill, interest).'
                    : 'Decreases what you owe to this vendor (e.g. return deduction, discount, rebate).'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="e.g. 2500"
                    value={adjustmentData.amount}
                    onChange={(e) => setAdjustmentData({ ...adjustmentData, amount: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-1 focus:ring-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={adjustmentData.date}
                    onChange={(e) => setAdjustmentData({ ...adjustmentData, date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-1 focus:ring-purple-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Reason / Description (Mandatory) *
                </label>
                <textarea
                  required
                  rows={2}
                  placeholder="e.g., Damaged stock return deduction, special discount, opening balance reconciliation"
                  value={adjustmentData.description}
                  onChange={(e) => setAdjustmentData({ ...adjustmentData, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-1 focus:ring-purple-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAdjustmentModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold shadow-sm"
                >
                  Apply Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Vendor Ledger Statement */}
      {showLedgerModal && selectedVendor && (
        <div className={`fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center ${isLedgerFullScreen ? 'p-0' : 'p-4'}`}>
          <div className={`bg-white shadow-2xl w-full flex flex-col transition-all duration-150 ${
            isLedgerFullScreen
              ? 'w-screen h-screen rounded-none p-6 overflow-hidden'
              : 'max-w-4xl max-h-[90vh] rounded-xl p-6'
          }`}>
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 shrink-0">
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-bold text-slate-900 text-lg">
                    {selectedVendor.name} - Ledger Statement
                  </h3>
                  <span className="text-xs bg-sky-100 text-sky-800 font-semibold px-2 py-0.5 rounded-full">
                    Supplier Account
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Phone: {selectedVendor.phone || 'N/A'} • Location: {selectedVendor.place || 'N/A'}
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <div className="text-right">
                  <div className="text-[10px] uppercase font-semibold text-slate-400">Current Balance</div>
                  <div
                    className={`font-mono font-bold text-base ${
                      Number(selectedVendor.currentBalance || 0) > 0
                        ? 'text-rose-600'
                        : 'text-emerald-600'
                    }`}
                  >
                    ₹{Number(selectedVendor.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPrintMode('statement');
                    setTimeout(() => window.print(), 100);
                  }}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold transition shadow-xs"
                  title="Print all transactions for this vendor"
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

            {/* Date Filter Toolbar */}
            <div className="py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 shrink-0">
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-slate-400" />
                <span className="text-xs font-semibold text-slate-600">Date Range:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2 py-1 text-xs border border-slate-300 rounded-md"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2 py-1 text-xs border border-slate-300 rounded-md"
                />
                <button
                  onClick={handleFilterLedger}
                  className="px-2.5 py-1 text-xs bg-slate-800 hover:bg-slate-900 text-white rounded-md font-semibold"
                >
                  Filter
                </button>
                {(startDate || endDate) && (
                  <button
                    onClick={() => {
                      setStartDate('');
                      setEndDate('');
                      setTimeout(() => openLedgerModal(selectedVendor), 50);
                    }}
                    className="text-xs text-slate-500 hover:text-slate-700 underline"
                  >
                    Reset
                  </button>
                )}
              </div>

              {/* Quick Actions inside statement */}
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    setPaymentData((prev) => ({
                      ...prev,
                      vendorId: selectedVendor.id,
                      amount: Number(selectedVendor.currentBalance) > 0 ? String(selectedVendor.currentBalance) : '',
                    }));
                    setShowPaymentModal(true);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-md transition"
                >
                  + Record Payment
                </button>
                <button
                  onClick={() => {
                    setAdjustmentData((prev) => ({
                      ...prev,
                      vendorId: selectedVendor.id,
                      amount: '',
                      description: '',
                    }));
                    setShowAdjustmentModal(true);
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-300 rounded-md transition"
                >
                  + Adjust Balance (+ / -)
                </button>
              </div>
            </div>

            {/* Ledger Table */}
            <div className="overflow-y-auto flex-1 my-2">
              {ledgerLoading ? (
                <div className="py-12 text-center text-slate-400 text-xs">Loading ledger statement...</div>
              ) : ledgerEntries.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No transaction records found for this vendor.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Entry Type</th>
                      <th className="py-2.5 px-3">Item / Quantity / Rate</th>
                      <th className="py-2.5 px-3">Description / Remarks</th>
                      <th className="py-2.5 px-3 text-right">Debit (Paid/Sub)</th>
                      <th className="py-2.5 px-3 text-right">Credit (Purch/Add)</th>
                      <th className="py-2.5 px-3 text-right">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledgerEntries.map((entry) => {
                      const isPurchase = entry.entryType === 'PURCHASE_INWARD';
                      const isPayment = entry.entryType === 'PAYMENT' || entry.entryType === 'PAYMENT_MADE';
                      const isAdd = entry.entryType === 'ADJUSTMENT_ADD' || (entry.entryType === 'ADJUSTMENT' && Number(entry.amount) > 0);
                      const isSub = entry.entryType === 'ADJUSTMENT_SUBTRACT' || (entry.entryType === 'ADJUSTMENT' && Number(entry.amount) < 0);

                      const debitAmt = isPayment ? Math.abs(Number(entry.amount)) : isSub ? Math.abs(Number(entry.amount)) : null;
                      const creditAmt = isPurchase ? Math.abs(Number(entry.amount)) : isAdd ? Math.abs(Number(entry.amount)) : null;

                      return (
                        <tr key={entry.id} className="hover:bg-slate-50/70 transition">
                          <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                            {new Date(entry.date).toLocaleDateString('en-IN', {
                              year: 'numeric',
                              month: 'short',
                              day: 'numeric',
                            })}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {isPurchase && (
                              <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-emerald-100 text-emerald-800">
                                Purchase Inward
                              </span>
                            )}
                            {isPayment && (
                              <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-blue-100 text-blue-800">
                                Payment Out
                              </span>
                            )}
                            {isAdd && (
                              <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-rose-100 text-rose-800">
                                Adjustment (+)
                              </span>
                            )}
                            {isSub && (
                              <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-purple-100 text-purple-800">
                                Adjustment (-)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            {entry.itemName ? (
                              <div>
                                <span className="font-semibold text-slate-800">{entry.itemName}</span>
                                {entry.quantity && (
                                  <div className="text-[11px] text-slate-500 font-mono">
                                    {Number(entry.quantity)} {entry.unitName || 'units'}
                                    {(entry.rate || entry.unitPrice) ? ` @ ₹${Number(entry.rate || entry.unitPrice).toFixed(2)}` : ''}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 max-w-xs truncate">
                            {entry.notes || entry.description || '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-medium text-blue-700">
                            {debitAmt !== null ? `₹${debitAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-medium text-rose-700">
                            {creditAmt !== null ? `₹${creditAmt.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                            ₹{Number(entry.runningBalance ?? entry.balanceAfter ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Modal Footer */}
            <div className="pt-3 border-t border-slate-200 flex justify-end shrink-0">
              <button
                onClick={() => {
                  setShowLedgerModal(false);
                  setIsLedgerFullScreen(false);
                }}
                className="px-4 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold"
              >
                Close Statement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: Edit Item Purchase Price & Vendor */}
      {showEditItemPriceModal && editingItem && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <Edit3 className="w-5 h-5 text-sky-600" />
                <span>Configure Item Purchase Price</span>
              </h3>
              <button
                onClick={() => setShowEditItemPriceModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 p-2.5 bg-slate-50 rounded-lg border border-slate-200 text-xs text-slate-700">
              <div className="font-bold text-slate-900">{editingItem.name}</div>
              <div className="text-slate-500 font-mono text-[11px]">
                SKU: {editingItem.sku} • Base Unit: {editingItem.baseUnitName || 'piece'}
              </div>
            </div>

            {errorMsg && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {(() => {
              const vendorPriceModalComputed = editingItem
                ? computeUnitTiers(
                    editingItem.baseUnitId,
                    (editingItem.conversions || []).map((c: any) => ({
                      unitId: c.unitId,
                      components: [{ multiplier: c.multiplier, parentUnitId: c.parentUnitId || editingItem.baseUnitId }],
                    })),
                    units,
                    itemPriceInput,
                    itemPriceUnitId
                  )
                : null;

              return (
                <form onSubmit={handleSaveItemPrice} className="mt-4 space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Select Pricing Unit *
                      </label>
                      <select
                        value={itemPriceUnitId}
                        onChange={(e) => {
                          const newUnitId = e.target.value;
                          setItemPriceUnitId(newUnitId);
                          if (vendorPriceModalComputed && vendorPriceModalComputed.costPricePerBaseUnit > 0) {
                            const targetTier = vendorPriceModalComputed.tiers.find((t) => t.unitId === newUnitId);
                            if (targetTier) {
                              setItemPriceInput(String(targetTier.price));
                            }
                          }
                        }}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-medium focus:ring-1 focus:ring-sky-500"
                      >
                        <option value="">-- Select Unit --</option>
                        {vendorPriceModalComputed?.tiers.map((t) => (
                          <option key={t.unitId} value={t.unitId}>
                            {t.unitName} {t.isLargest ? '(Largest Unit)' : t.isBase ? '(Atomic Base)' : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                        Purchase Price (₹ per {units.find((u) => u.id === itemPriceUnitId)?.name || 'unit'}) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        placeholder="e.g. 2400.00"
                        value={itemPriceInput}
                        onChange={(e) => setItemPriceInput(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-900 focus:ring-1 focus:ring-sky-500 font-mono"
                      />
                    </div>
                  </div>

                  {/* Calculated Proportional Unit Prices */}
                  {vendorPriceModalComputed && vendorPriceModalComputed.tiers.length > 0 && (
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                        <span>Calculated Proportional Unit Prices</span>
                        <span className="text-[10px] text-slate-500 font-normal">
                          Base: ₹{vendorPriceModalComputed.costPricePerBaseUnit.toFixed(2)} / {vendorPriceModalComputed.baseUnit.name}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {vendorPriceModalComputed.tiers.map((t) => (
                          <div
                            key={t.unitId}
                            className={`p-2 rounded border ${
                              t.unitId === itemPriceUnitId ? 'bg-sky-50 border-sky-300 text-sky-950 font-semibold' : 'bg-white border-slate-200'
                            }`}
                          >
                            <div className="text-[11px] text-slate-500">1 {t.unitName}</div>
                            <div className="text-sm font-mono font-bold">₹{t.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Default Assigned Vendor
                </label>
                <select
                  value={itemVendorInput}
                  onChange={(e) => setItemVendorInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-1 focus:ring-sky-500"
                >
                  <option value="">-- No Default Vendor --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  When selected in Stock Inward, this vendor will be pre-selected automatically.
                </p>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowEditItemPriceModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm"
                >
                  Save Fixed Price
                </button>
              </div>
            </form>
              );
            })()}
          </div>
        </div>
      )}

      {/* MODAL 6: Add Item With Purchase Price (Within Vendors Module) */}
      {showAddItemModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <Package className="w-5 h-5 text-sky-600" />
                <span>Define New Product with Purchase Price</span>
              </h3>
              <button
                onClick={() => setShowAddItemModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreateNewItem} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    SKU Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. SUGAR-01"
                    value={newItem.sku}
                    onChange={(e) => setNewItem({ ...newItem, sku: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Refined White Sugar"
                    value={newItem.name}
                    onChange={(e) => setNewItem({ ...newItem, name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="bg-sky-50/60 p-3.5 rounded-xl border border-sky-200/80 space-y-3">
                <div className="flex items-center justify-between pb-1.5 border-b border-sky-200/60">
                  <span className="text-xs font-bold text-sky-950 uppercase tracking-wider flex items-center space-x-1.5">
                    <DollarSign className="w-4 h-4 text-sky-600" />
                    <span>Purchase Unit & Price Configuration</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setAddUnitTarget('largest')}
                    className="text-[11px] font-bold text-sky-700 hover:text-sky-900 bg-white border border-sky-300 px-2 py-0.5 rounded-md transition"
                  >
                    + New Unit
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Largest Unit *
                    </label>
                    <select
                      value={newItem.largestUnitId}
                      onChange={(e) => {
                        if (e.target.value === ADD_NEW_UNIT_VALUE) {
                          setAddUnitTarget('largest');
                          return;
                        }
                        setNewItem({ ...newItem, largestUnitId: e.target.value });
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-medium text-slate-900"
                    >
                      <option value="">-- Select Largest Unit --</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                      <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">Purchased wholesale unit</p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Purchase Price (₹) *
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-sm font-semibold text-slate-400">₹</span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        placeholder="e.g. 2400.00"
                        value={newItem.purchasePriceLargest}
                        onChange={(e) => setNewItem({ ...newItem, purchasePriceLargest: e.target.value })}
                        className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold text-slate-900"
                      />
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Rate per {units.find((u) => u.id === newItem.largestUnitId)?.name || 'largest unit'}
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Smallest Base Unit *
                    </label>
                    <select
                      value={newItem.baseUnitId}
                      onChange={(e) => {
                        if (e.target.value === ADD_NEW_UNIT_VALUE) {
                          setAddUnitTarget('base');
                          return;
                        }
                        setNewItem({ ...newItem, baseUnitId: e.target.value });
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white font-medium text-slate-900"
                    >
                      <option value="">-- Select Base Unit --</option>
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} (Atomic)
                        </option>
                      ))}
                      <option value={ADD_NEW_UNIT_VALUE}>+ Add New Unit...</option>
                    </select>
                    <p className="text-[11px] text-slate-500 mt-1">Atomic unit for billing</p>
                  </div>
                </div>

                {newItem.largestUnitId !== newItem.baseUnitId && (
                  <div className="pt-2 border-t border-sky-200/60 flex items-center space-x-2 text-xs">
                    <span className="font-semibold text-slate-700">1 {units.find((u) => u.id === newItem.largestUnitId)?.name || 'Largest Unit'} contains:</span>
                    <input
                      type="number"
                      step="0.01"
                      min="1"
                      required
                      value={newItem.multiplier}
                      onChange={(e) => setNewItem({ ...newItem, multiplier: e.target.value })}
                      className="w-20 px-2.5 py-1 border border-slate-300 bg-white rounded font-mono font-bold text-slate-900"
                      placeholder="Qty"
                    />
                    <span className="font-semibold text-slate-700">{units.find((u) => u.id === newItem.baseUnitId)?.name || 'base units'}</span>
                  </div>
                )}

                {/* Price Breakdown Preview */}
                {(() => {
                  const mult = Math.max(1, parseFloat(newItem.multiplier) || 1);
                  const pVal = Math.max(0, parseFloat(newItem.purchasePriceLargest) || 0);
                  const isMulti = newItem.largestUnitId && newItem.baseUnitId && newItem.largestUnitId !== newItem.baseUnitId;
                  const baseCost = isMulti ? pVal / mult : pVal;
                  const lName = units.find((u) => u.id === newItem.largestUnitId)?.name || 'Largest Unit';
                  const bName = units.find((u) => u.id === newItem.baseUnitId)?.name || 'Base Unit';
                  return (
                    <div className="bg-white p-3 rounded-lg border border-sky-200 space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                        <span>Calculated Unit Pricing</span>
                        {pVal > 0 && <span className="text-emerald-700 font-mono">₹{baseCost.toFixed(2)} / {bName} base cost</span>}
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                        <div className="p-2 rounded bg-sky-50/70 border border-sky-200">
                          <div className="text-[10px] text-slate-500 font-semibold">1 {lName} (Purchase)</div>
                          <div className="text-sm font-bold font-mono text-sky-950">₹{pVal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
                        </div>
                        {isMulti && (
                          <div className="p-2 rounded bg-emerald-50/70 border border-emerald-200">
                            <div className="text-[10px] text-slate-500 font-semibold">1 {bName} (Base)</div>
                            <div className="text-sm font-bold font-mono text-emerald-950">₹{baseCost.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Default Assigned Vendor
                </label>
                <select
                  value={newItem.vendorId}
                  onChange={(e) => setNewItem({ ...newItem, vendorId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="">-- None / Select Later --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Description / Specification
                </label>
                <input
                  type="text"
                  placeholder="e.g. 50kg bag standard packaging"
                  value={newItem.description}
                  onChange={(e) => setNewItem({ ...newItem, description: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddItemModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm"
                >
                  Create Product Master
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Delete Vendor (2-Step Confirmation) */}
      {vendorToDelete && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 border border-slate-200 animate-in fade-in zoom-in duration-150">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center space-x-2">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                    deleteStep === 1 ? 'bg-amber-100 text-amber-700' : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {deleteStep === 1 ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <Trash2 className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {deleteStep === 1 ? 'Delete Vendor - Step 1 of 2' : 'Final Warning - Step 2 of 2'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {deleteStep === 1 ? 'Initial Confirmation' : 'Irreversible Action Confirmation'}
                  </p>
                </div>
              </div>
              <button
                disabled={deleteLoading}
                onClick={closeDeleteModal}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Message */}
            {deleteError && (
              <div className="mt-3 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            {/* Step 1 Content */}
            {deleteStep === 1 && (
              <div className="mt-4 space-y-4">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Vendor Name</span>
                      <h4 className="text-base font-bold text-slate-900">{vendorToDelete.name}</h4>
                    </div>
                    <span className="px-2 py-0.5 rounded text-[11px] font-mono font-medium bg-slate-200 text-slate-700">
                      ID: {vendorToDelete.id.slice(0, 8)}
                    </span>
                  </div>

                  {(vendorToDelete.phone || vendorToDelete.place) && (
                    <div className="text-xs text-slate-600">
                      {vendorToDelete.phone && <div>📞 {vendorToDelete.phone}</div>}
                      {vendorToDelete.place && <div>📍 {vendorToDelete.place}</div>}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-600">Current Ledger Balance:</span>
                    <span
                      className={`text-sm font-mono font-bold ${
                        Number(vendorToDelete.currentBalance || 0) > 0
                          ? 'text-rose-600'
                          : Number(vendorToDelete.currentBalance || 0) < 0
                          ? 'text-emerald-600'
                          : 'text-slate-600'
                      }`}
                    >
                      ₹{Math.abs(Number(vendorToDelete.currentBalance || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      {Number(vendorToDelete.currentBalance || 0) > 0
                        ? ' (Payable Due)'
                        : Number(vendorToDelete.currentBalance || 0) < 0
                        ? ' (Advance Paid)'
                        : ' (Settled)'}
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800 space-y-1.5">
                  <p className="font-semibold flex items-center space-x-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Please read before proceeding:</span>
                  </p>
                  <ul className="list-disc pl-5 space-y-1 text-amber-700">
                    <li>This vendor's transaction ledger history will be permanently deleted.</li>
                    <li>Items currently linked to this vendor will remain in inventory, but their vendor assignment will be cleared.</li>
                    {Number(vendorToDelete.currentBalance || 0) !== 0 && (
                      <li className="font-bold text-rose-700">
                        Warning: This vendor still has an unsettled balance of ₹{Math.abs(Number(vendorToDelete.currentBalance || 0)).toFixed(2)}.
                      </li>
                    )}
                  </ul>
                </div>

                <div className="text-xs text-slate-600">
                  Are you sure you want to delete this vendor? A second confirmation will be required.
                </div>

                <div className="flex justify-end space-x-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleProceedToStep2}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-sm transition flex items-center space-x-1.5"
                  >
                    <span>Proceed to Final Confirmation (2/2)</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Step 2 Content */}
            {deleteStep === 2 && (
              <div className="mt-4 space-y-4">
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 space-y-2">
                  <div className="font-bold flex items-center space-x-1.5 text-rose-900 text-sm">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>IRREVERSIBLE ACTION</span>
                  </div>
                  <p>
                    You are about to permanently delete vendor{' '}
                    <b className="font-bold underline">{vendorToDelete.name}</b> and all associated ledger statements. This action <b>CANNOT</b> be undone.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                    Type <span className="font-bold text-rose-700 font-mono select-all">"{vendorToDelete.name}"</span> to confirm:
                  </label>
                  <input
                    type="text"
                    autoFocus
                    placeholder={`Type "${vendorToDelete.name}"`}
                    value={deleteConfirmName}
                    onChange={(e) => {
                      setDeleteConfirmName(e.target.value);
                      if (deleteError) setDeleteError(null);
                    }}
                    onKeyDown={(e) => {
                      if (
                        e.key === 'Enter' &&
                        deleteConfirmName.trim().toLowerCase() === vendorToDelete.name.trim().toLowerCase()
                      ) {
                        handleConfirmDelete();
                      }
                    }}
                    className="w-full px-3 py-2 border border-rose-300 rounded-lg text-sm focus:ring-2 focus:ring-rose-500 focus:border-rose-500 outline-none font-medium"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Matching the vendor name ensures protection against accidental deletion.
                  </p>
                </div>

                <div className="flex justify-between items-center pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    disabled={deleteLoading}
                    onClick={() => {
                      setDeleteStep(1);
                      setDeleteConfirmName('');
                      setDeleteError(null);
                    }}
                    className="px-3.5 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    ← Back to Step 1
                  </button>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      disabled={deleteLoading}
                      onClick={closeDeleteModal}
                      className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={
                        deleteLoading ||
                        deleteConfirmName.trim().toLowerCase() !== vendorToDelete.name.trim().toLowerCase()
                      }
                      onClick={handleConfirmDelete}
                      className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-xs font-semibold shadow-sm transition flex items-center space-x-1.5"
                    >
                      {deleteLoading ? (
                        <span>Deleting...</span>
                      ) : (
                        <>
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Permanently Delete Vendor</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Edit Vendor Transaction */}
      {editingTx && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 animate-in fade-in duration-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-800 text-sm">Edit Vendor Transaction</h3>
              <button
                onClick={() => setEditingTx(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateTransaction} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Type</label>
                <div className="flex items-center space-x-4">
                  <label className="inline-flex items-center space-x-2 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      name="editType"
                      value="WITHDRAW"
                      checked={editTxForm.type === 'WITHDRAW'}
                      onChange={() => setEditTxForm((f) => ({ ...f, type: 'WITHDRAW' }))}
                      className="text-sky-600 focus:ring-0"
                    />
                    <span>Withdraw (Debit / Inward +)</span>
                  </label>
                  <label className="inline-flex items-center space-x-2 cursor-pointer font-semibold">
                    <input
                      type="radio"
                      name="editType"
                      value="DEPOSIT"
                      checked={editTxForm.type === 'DEPOSIT'}
                      onChange={() => setEditTxForm((f) => ({ ...f, type: 'DEPOSIT' }))}
                      className="text-emerald-600 focus:ring-0"
                    />
                    <span>Deposit (Credit / Payment -)</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={editTxForm.amount}
                  onChange={(e) => setEditTxForm((f) => ({ ...f, amount: e.target.value }))}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  required
                  value={editTxForm.date}
                  onChange={(e) => setEditTxForm((f) => ({ ...f, date: e.target.value }))}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Description / Notes</label>
                <textarea
                  rows={2}
                  value={editTxForm.description}
                  onChange={(e) => setEditTxForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded resize-none"
                />
              </div>

              <div>
                <label className="inline-flex items-center space-x-2 cursor-pointer font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={editTxForm.underReview}
                    onChange={(e) => setEditTxForm((f) => ({ ...f, underReview: e.target.checked }))}
                    className="rounded text-amber-600 focus:ring-0"
                  />
                  <span>Under Review</span>
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="px-4 py-1.5 border border-slate-300 rounded bg-white hover:bg-slate-50 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editLoading}
                  className="px-5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded font-bold transition disabled:opacity-40"
                >
                  {editLoading ? 'Saving...' : 'Update Transaction'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>

      {/* DEDICATED PRINT CONTAINER FOR VENDOR STATEMENT & TRANSACTIONS */}
      {printMode === 'statement' && selectedVendor && (
        <div className="print-only p-6 bg-white text-slate-900 text-xs font-sans space-y-4">
          <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                {companyName || 'Enterprise ERP Suite'}
              </h2>
              <p className="text-sm font-bold text-slate-800 mt-0.5">
                Vendor Ledger Statement — All Transactions
              </p>
              <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-2">
                <span>Vendor / Supplier: <strong>{selectedVendor.name}</strong></span>
                <span>•</span>
                <span>Location: <strong>{selectedVendor.place || 'N/A'}</strong></span>
                <span>•</span>
                <span>Phone: <strong>{selectedVendor.phone || 'N/A'}</strong></span>
                <span>•</span>
                <span>Period: <strong>{startDate || endDate ? `${startDate || 'Start'} to ${endDate || 'Present'}` : 'Complete History'}</strong></span>
              </div>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p>Print Date: <strong>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></p>
              <p>Print Time: <strong>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong></p>
              <div className="mt-2 text-sm font-black font-mono">
                Current Balance:{' '}
                <span className={Number(selectedVendor.currentBalance || 0) > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                  ₹{Number(selectedVendor.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
                <th className="py-2 px-3">Item / Notes</th>
                <th className="py-2 px-3 text-right">Qty & Rate</th>
                <th className="py-2 px-3 text-right">Debit (-)</th>
                <th className="py-2 px-3 text-right">Credit / Payable (+)</th>
                <th className="py-2 px-3 text-right">Running Balance (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {ledgerEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-6 text-center text-slate-500 italic">
                    No transactions recorded for this vendor.
                  </td>
                </tr>
              ) : (
                ledgerEntries.map((ent, idx) => {
                  const isDebit = ent.entryType === 'PAYMENT_MADE';
                  const isCredit = ent.entryType === 'PURCHASE_INWARD' || (ent.entryType === 'ADJUSTMENT' && Number(ent.amount) > 0);
                  return (
                    <tr key={ent.id || idx} className="border-b border-slate-200">
                      <td className="py-2 px-2 text-center text-slate-500 font-mono">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono">{new Date(ent.date).toLocaleDateString('en-IN')}</td>
                      <td className="py-2 px-3 font-semibold">
                        {ent.entryType === 'PURCHASE_INWARD' ? 'Purchase Inward' : ent.entryType === 'PAYMENT_MADE' ? 'Payment Voucher' : 'Balance Adjustment'}
                      </td>
                      <td className="py-2 px-3 text-slate-700">
                        {ent.itemName || ent.notes || '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">
                        {ent.quantity ? `${ent.quantity} ${ent.unitName || ''} @ ₹${Number(ent.rate || 0).toFixed(2)}` : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {isDebit ? `₹${Number(ent.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {isCredit ? `₹${Number(ent.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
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
                <td colSpan={5} className="py-2.5 px-3 text-right uppercase">
                  Total ({ledgerEntries.length} Transactions):
                </td>
                <td className="py-2.5 px-3 text-right font-mono">
                  ₹{ledgerEntries.filter(e => e.entryType === 'PAYMENT_MADE').reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
                <td className="py-2.5 px-3 text-right font-mono">
                  ₹{ledgerEntries.filter(e => e.entryType === 'PURCHASE_INWARD').reduce((sum, e) => sum + (Number(e.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
                <td className="py-2.5 px-3 text-right font-mono text-sm font-black">
                  ₹{Number(selectedVendor.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {printMode === 'transactions' && (activeVendorData || vendors.find(v => v.id === activeVendorId)) && (() => {
        const vend = activeVendorData || vendors.find(v => v.id === activeVendorId);
        return (
          <div className="print-only p-6 bg-white text-slate-900 text-xs font-sans space-y-4">
            <div className="border-b-2 border-slate-900 pb-3 flex justify-between items-start">
              <div>
                <h2 className="text-xl font-black uppercase tracking-tight text-slate-900">
                  {companyName || 'Enterprise ERP Suite'}
                </h2>
                <p className="text-sm font-bold text-slate-800 mt-0.5">
                  Vendor Transaction Record & Settlement Sheet
                </p>
                <div className="text-xs text-slate-600 mt-1 flex flex-wrap gap-2">
                  <span>Vendor: <strong>{vend.name}</strong></span>
                  <span>•</span>
                  <span>Location: <strong>{vend.place || 'N/A'}</strong></span>
                  <span>•</span>
                  <span>Phone: <strong>{vend.phone || 'N/A'}</strong></span>
                  <span>•</span>
                  <span>History Filter: <strong>{includeSettled ? 'All Records (Including Settled)' : 'Active / Unsettled Records'}</strong></span>
                </div>
              </div>
              <div className="text-right text-xs text-slate-600">
                <p>Print Date: <strong>{new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</strong></p>
                <p>Print Time: <strong>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</strong></p>
                <div className="mt-2 text-sm font-black font-mono">
                  Current Balance:{' '}
                  <span className={Number(vend.currentBalance || 0) > 0 ? 'text-rose-600' : 'text-emerald-700'}>
                    ₹{Number(vend.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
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
                  <th className="py-2 px-3 text-right">Debit Amt (-)</th>
                  <th className="py-2 px-3 text-right">Credit Amt (+)</th>
                  <th className="py-2 px-4">Description</th>
                  <th className="py-2 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300">
                {vendorTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 italic">
                      No transactions recorded for this vendor.
                    </td>
                  </tr>
                ) : (
                  vendorTransactions.map((tx, idx) => (
                    <tr key={tx.id || idx} className="border-b border-slate-200">
                      <td className="py-2 px-2 text-center text-slate-500 font-mono">{idx + 1}</td>
                      <td className="py-2 px-3 font-mono">{new Date(tx.date).toLocaleDateString('en-IN')}</td>
                      <td className="py-2 px-3 font-semibold">
                        {tx.type === 'WITHDRAW' ? 'Payout / Debit' : 'Deposit / Credit'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {tx.type === 'WITHDRAW' ? `₹${Number(tx.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono">
                        {tx.type === 'DEPOSIT' ? `₹${Number(tx.amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '-'}
                      </td>
                      <td className="py-2 px-4 text-slate-700">{tx.description || '-'}</td>
                      <td className="py-2 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${tx.isSettled ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {tx.isSettled ? 'SETTLED' : 'ACTIVE'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 bg-slate-100 font-bold text-xs">
                  <td colSpan={3} className="py-2.5 px-3 text-right uppercase">
                    Total ({vendorTransactions.length} Transactions):
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    ₹{vendorTransactions.filter(t => t.type === 'WITHDRAW').reduce((sum, t) => sum + (Number(t.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono">
                    ₹{vendorTransactions.filter(t => t.type === 'DEPOSIT').reduce((sum, t) => sum + (Number(t.amount) || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        );
      })()}
      <AddUnitModal
        isOpen={Boolean(addUnitTarget)}
        onClose={() => setAddUnitTarget(null)}
        onCreated={handleUnitCreated}
      />
    </>
  );
}
