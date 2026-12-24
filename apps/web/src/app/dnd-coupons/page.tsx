'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  Ticket,
  Plus,
  Package,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
  DollarSign,
  Calendar,
  CheckCheck,
  History,
  Clock,
  Layers,
  BookOpen,
  Filter,
  Printer,
  RotateCcw,
  Tag,
  Maximize2,
  Minimize2,
  Building2,
  Loader2,
} from 'lucide-react';
import SearchableProductInput from '../../components/ui/SearchableProductInput';
import { notifyTransactionSaved } from '../../components/ui/TransactionNotification';

export default function DndCouponsPage() {
  const { user, companyName } = useAuth();

  const [activeTab, setActiveTab] = useState<'dnd' | 'coupons'>('dnd');
  const [items, setItems] = useState<any[]>([]);
  const [units, setUnits] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // DND State
  const [dndRecords, setDndRecords] = useState<any[]>([]);
  const [dndSummary, setDndSummary] = useState<any[]>([]);
  const [dndView, setDndView] = useState<'products' | 'transactions'>('products');
  const [dndDueOnly, setDndDueOnly] = useState(false);
  const [showAddDndModal, setShowAddDndModal] = useState(false);
  const [dndForm, setDndForm] = useState({
    itemId: '',
    enteredQty: '',
    enteredUnitId: '',
  });

  // DND Statement Modal
  const [selectedDndProduct, setSelectedDndProduct] = useState<any | null>(null);
  const [dndStatementRecords, setDndStatementRecords] = useState<any[]>([]);
  const [dndStatementLoading, setDndStatementLoading] = useState(false);
  const [showDndStatementModal, setShowDndStatementModal] = useState(false);
  const [dndStartDate, setDndStartDate] = useState('');
  const [dndEndDate, setDndEndDate] = useState('');
  const [isStatementFullScreen, setIsStatementFullScreen] = useState(false);

  // Coupons State
  const [coupons, setCoupons] = useState<any[]>([]);
  const [couponsSummary, setCouponsSummary] = useState<any[]>([]);
  const [couponsView, setCouponsView] = useState<'products' | 'transactions'>('products');
  const [couponsDueOnly, setCouponsDueOnly] = useState(false);
  const [showAddCouponModal, setShowAddCouponModal] = useState(false);
  const [couponForm, setCouponForm] = useState({
    itemId: '',
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    vendorId: '',
  });

  // Vendor Deposit Collection Modal State
  const [showVendorDepositModal, setShowVendorDepositModal] = useState(false);
  const [collectTarget, setCollectTarget] = useState<{
    type: 'single' | 'bulk';
    couponId?: string;
    itemId: string;
    itemName: string;
    itemSku: string;
    amount: number;
    count?: number;
    vendorId: string;
  } | null>(null);
  const [submittingDeposit, setSubmittingDeposit] = useState(false);

  // Coupon Statement Modal
  const [selectedCouponProduct, setSelectedCouponProduct] = useState<any | null>(null);
  const [couponStatementRecords, setCouponStatementRecords] = useState<any[]>([]);
  const [couponStatementLoading, setCouponStatementLoading] = useState(false);
  const [showCouponStatementModal, setShowCouponStatementModal] = useState(false);
  const [couponStartDate, setCouponStartDate] = useState('');
  const [couponEndDate, setCouponEndDate] = useState('');

  // Common UI State
  const [searchTerm, setSearchTerm] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [itemsData, unitsData, dndData, dndSumData, coupData, coupSumData, vendorsData] = await Promise.all([
        api.inventory.getItems(),
        api.inventory.getUnits(),
        api.dndCoupons.getDndRecords({ all: true }),
        api.dndCoupons.getDndSummary(),
        api.dndCoupons.getCoupons({ all: true }),
        api.dndCoupons.getCouponsSummary(),
        api.vendors.getVendors(),
      ]);
      setItems(itemsData);
      setUnits(unitsData);
      setDndRecords(dndData);
      setDndSummary(dndSumData);
      setCoupons(coupData);
      setCouponsSummary(coupSumData);
      setVendors(vendorsData || []);
    } catch (err) {
      console.error('Failed to load DND and Coupons data:', err);
    } finally {
      setLoading(false);
    }
  }

  // -------------------------------------------------------------
  // DND HANDLERS
  // -------------------------------------------------------------
  const handleItemSelectDnd = (itemId: string) => {
    const selected = items.find((i) => i.id === itemId);
    setDndForm((prev) => ({
      ...prev,
      itemId,
      enteredUnitId: selected ? selected.baseUnitId : '',
    }));
  };

  const handleRecordDnd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!dndForm.itemId) {
      setErrorMsg('Please select a product');
      return;
    }

    const qty = Number(dndForm.enteredQty);
    if (isNaN(qty) || qty <= 0) {
      setErrorMsg('Please enter a valid positive quantity');
      return;
    }

    try {
      await api.dndCoupons.recordDnd({
        itemId: dndForm.itemId,
        enteredQty: qty,
        enteredUnitId: dndForm.enteredUnitId || undefined,
      });

      notifyTransactionSaved('DND Recorded', 'DND stock entry saved in database');
      setSuccessMsg('DND recorded and subtracted from inventory successfully!');
      setTimeout(() => {
        setShowAddDndModal(false);
        setSuccessMsg(null);
        setDndForm({ itemId: '', enteredQty: '', enteredUnitId: '' });
        loadData();
      }, 900);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to record DND stock');
    }
  };

  const handleEqualizeDnd = async (id: string) => {
    try {
      await api.dndCoupons.equalizeDnd(id);
      notifyTransactionSaved('DND Settled', 'DND claim marked as equalized in database');
      loadData();
      if (selectedDndProduct) {
        fetchDndStatement(selectedDndProduct.itemId, dndStartDate, dndEndDate);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to equalize DND record');
    }
  };

  const handleEqualizeProductDnd = async (itemId: string) => {
    if (!confirm('Mark all pending DND for this product as collected/equalized from the company?')) {
      return;
    }
    try {
      await api.dndCoupons.equalizeProductDnd(itemId);
      notifyTransactionSaved('DND Settled', 'All pending DND claims equalized in database');
      loadData();
      if (selectedDndProduct && selectedDndProduct.itemId === itemId) {
        fetchDndStatement(itemId, dndStartDate, dndEndDate);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to equalize product DND');
    }
  };

  // Open DND Statement Modal for a Product
  const openDndStatement = async (product: any) => {
    setSelectedDndProduct(product);
    setShowDndStatementModal(true);
    setDndStartDate('');
    setDndEndDate('');
    fetchDndStatement(product.itemId);
  };

  const fetchDndStatement = async (itemId: string, start?: string, end?: string) => {
    try {
      setDndStatementLoading(true);
      const records = await api.dndCoupons.getDndRecords({
        all: true,
        itemId,
      });

      let filtered = records;
      if (start) {
        const s = new Date(start).getTime();
        filtered = filtered.filter((r) => new Date(r.date).getTime() >= s);
      }
      if (end) {
        const e = new Date(end);
        e.setHours(23, 59, 59, 999);
        filtered = filtered.filter((r) => new Date(r.date).getTime() <= e.getTime());
      }

      setDndStatementRecords(filtered);
    } catch (err) {
      console.error('Failed to fetch DND statement:', err);
    } finally {
      setDndStatementLoading(false);
    }
  };

  // -------------------------------------------------------------
  // COUPONS HANDLERS
  // -------------------------------------------------------------
  const handleItemSelectCoupon = (itemId: string) => {
    const selected = items.find((i) => i.id === itemId);
    setCouponForm((prev) => ({
      ...prev,
      itemId,
      vendorId: selected?.vendorId || '',
    }));
  };

  const handleRecordCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!couponForm.itemId) {
      setErrorMsg('Please select a product');
      return;
    }

    const amt = Number(couponForm.amount);
    if (isNaN(amt) || amt <= 0) {
      setErrorMsg('Please enter a valid positive coupon amount');
      return;
    }

    if (!couponForm.date) {
      setErrorMsg('Please select the date');
      return;
    }

    try {
      await api.dndCoupons.recordCoupon({
        itemId: couponForm.itemId,
        amount: amt,
        date: couponForm.date,
        vendorId: couponForm.vendorId || undefined,
      });

      notifyTransactionSaved('Coupon Recorded', `Coupon credit of ₹${amt.toLocaleString('en-IN')} saved in database`);
      setSuccessMsg('Coupon received recorded successfully!');
      setTimeout(() => {
        setShowAddCouponModal(false);
        setSuccessMsg(null);
        setCouponForm({
          itemId: '',
          amount: '',
          date: new Date().toISOString().slice(0, 10),
          vendorId: '',
        });
        loadData();
      }, 900);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to record coupon');
    }
  };

  const initiateCollectCoupon = (c: any) => {
    const item = items.find((i) => i.id === c.itemId);
    const initialVendorId = c.vendorId || item?.vendorId || (vendors.length > 0 ? vendors[0].id : '');
    setCollectTarget({
      type: 'single',
      couponId: c.id,
      itemId: c.itemId,
      itemName: c.itemName || item?.name || 'Product',
      itemSku: c.itemSku || item?.sku || '',
      amount: Number(c.amount),
      vendorId: initialVendorId,
    });
    setShowVendorDepositModal(true);
  };

  const initiateCollectProduct = (prod: any) => {
    const item = items.find((i) => i.id === prod.itemId);
    const initialVendorId = prod.vendorId || item?.vendorId || (vendors.length > 0 ? vendors[0].id : '');
    const pendingCouponsForProd = coupons.filter(
      (c) => c.itemId === prod.itemId && c.status === 'PENDING'
    );
    setCollectTarget({
      type: 'bulk',
      itemId: prod.itemId,
      itemName: prod.itemName || item?.name || 'Product',
      itemSku: prod.itemSku || item?.sku || '',
      amount: Number(prod.pendingAmount),
      count: pendingCouponsForProd.length || prod.couponsCount,
      vendorId: initialVendorId,
    });
    setShowVendorDepositModal(true);
  };

  const handleConfirmVendorDeposit = async () => {
    if (!collectTarget) return;
    if (!collectTarget.vendorId) {
      alert('Please select a vendor to deposit into');
      return;
    }
    const chosenVendor = vendors.find((v) => v.id === collectTarget.vendorId);
    const vendorName = chosenVendor?.name || 'Vendor';

    try {
      setSubmittingDeposit(true);
      if (collectTarget.type === 'single' && collectTarget.couponId) {
        await api.dndCoupons.markCouponCollected(collectTarget.couponId, collectTarget.vendorId);
        notifyTransactionSaved(
          'Coupon Deposit Saved',
          `₹${collectTarget.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} deposited to vendor ${vendorName}`
        );
      } else {
        await api.dndCoupons.markProductCouponsCollected(collectTarget.itemId, collectTarget.vendorId);
        notifyTransactionSaved(
          'Bulk Coupon Deposit Saved',
          `₹${collectTarget.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} deposited to vendor ${vendorName}`
        );
      }
      setShowVendorDepositModal(false);
      setCollectTarget(null);
      await loadData();
      if (selectedCouponProduct) {
        fetchCouponStatement(selectedCouponProduct.itemId, couponStartDate, couponEndDate);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to complete vendor deposit');
    } finally {
      setSubmittingDeposit(false);
    }
  };

  // Open Coupon Statement Modal for a Product
  const openCouponStatement = async (product: any) => {
    setSelectedCouponProduct(product);
    setShowCouponStatementModal(true);
    setCouponStartDate('');
    setCouponEndDate('');
    fetchCouponStatement(product.itemId);
  };

  const fetchCouponStatement = async (itemId: string, start?: string, end?: string) => {
    try {
      setCouponStatementLoading(true);
      const records = await api.dndCoupons.getCoupons({
        all: true,
        itemId,
      });

      let filtered = records;
      if (start) {
        const s = new Date(start).getTime();
        filtered = filtered.filter((r) => new Date(r.date).getTime() >= s);
      }
      if (end) {
        const e = new Date(end);
        e.setHours(23, 59, 59, 999);
        filtered = filtered.filter((r) => new Date(r.date).getTime() <= e.getTime());
      }

      setCouponStatementRecords(filtered);
    } catch (err) {
      console.error('Failed to fetch coupon statement:', err);
    } finally {
      setCouponStatementLoading(false);
    }
  };

  // -------------------------------------------------------------
  // COMPUTED KPI & FILTERED DATA
  // -------------------------------------------------------------
  const pendingDndRecords = useMemo(
    () => dndRecords.filter((r) => r.status === 'PENDING'),
    [dndRecords]
  );
  const clearedDndRecords = useMemo(
    () => dndRecords.filter((r) => r.status === 'CLEARED'),
    [dndRecords]
  );
  const totalPendingDndUnits = useMemo(
    () => pendingDndRecords.reduce((acc, cur) => acc + Number(cur.baseQty || cur.enteredQty || 0), 0),
    [pendingDndRecords]
  );
  const totalDndUsedUnits = useMemo(
    () => dndRecords.reduce((acc, cur) => acc + Number(cur.baseQty || cur.enteredQty || 0), 0),
    [dndRecords]
  );

  const pendingCoupons = useMemo(
    () => coupons.filter((c) => c.status === 'PENDING'),
    [coupons]
  );
  const collectedCoupons = useMemo(
    () => coupons.filter((c) => c.status === 'COLLECTED'),
    [coupons]
  );
  const totalPendingCouponsAmount = useMemo(
    () => pendingCoupons.reduce((acc, cur) => acc + Number(cur.amount || 0), 0),
    [pendingCoupons]
  );
  const totalCollectedCouponsAmount = useMemo(
    () => collectedCoupons.reduce((acc, cur) => acc + Number(cur.amount || 0), 0),
    [collectedCoupons]
  );

  // Filtered Product DND Accounts
  const filteredProductDndAccounts = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return dndSummary
      .map((sum) => {
        const total = Number(sum.totalDndUsed || 0);
        const pending = Number(sum.pendingToCollect || 0);
        const cleared = sum.clearedQty !== undefined ? Number(sum.clearedQty) : Math.max(0, total - pending);
        return {
          ...sum,
          totalDndUsed: total,
          pendingToCollect: pending,
          clearedQty: cleared,
        };
      })
      .filter((p) => {
        if (dndDueOnly && p.pendingToCollect <= 0) return false;
        if (q) {
          const matchName = p.itemName?.toLowerCase().includes(q);
          const matchSku = p.itemSku?.toLowerCase().includes(q);
          if (!matchName && !matchSku) return false;
        }
        return true;
      });
  }, [dndSummary, dndDueOnly, searchTerm]);

  // Filtered Product Coupon Accounts
  const filteredProductCouponAccounts = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return couponsSummary
      .map((sum) => {
        const total = Number(sum.totalCouponsAmount || 0);
        const pending = Number(sum.pendingAmount || 0);
        const collected = Number(sum.collectedAmount || 0);
        return {
          ...sum,
          totalCouponsAmount: total,
          pendingAmount: pending,
          collectedAmount: collected,
        };
      })
      .filter((p) => {
        if (couponsDueOnly && p.pendingAmount <= 0) return false;
        if (q) {
          const matchName = p.itemName?.toLowerCase().includes(q);
          const matchSku = p.itemSku?.toLowerCase().includes(q);
          if (!matchName && !matchSku) return false;
        }
        return true;
      });
  }, [couponsSummary, couponsDueOnly, searchTerm]);

  // Filtered Transaction Logs
  const displayDndTransactions = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return dndRecords.filter((r) => {
      if (dndDueOnly && r.status !== 'PENDING') return false;
      if (q) {
        const matchName = r.itemName?.toLowerCase().includes(q);
        const matchSku = r.itemSku?.toLowerCase().includes(q);
        if (!matchName && !matchSku) return false;
      }
      return true;
    });
  }, [dndRecords, dndDueOnly, searchTerm]);

  const displayCouponTransactions = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return coupons.filter((c) => {
      if (couponsDueOnly && c.status !== 'PENDING') return false;
      if (q) {
        const matchName = c.itemName?.toLowerCase().includes(q);
        const matchSku = c.itemSku?.toLowerCase().includes(q);
        if (!matchName && !matchSku) return false;
      }
      return true;
    });
  }, [coupons, couponsDueOnly, searchTerm]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-sky-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5 no-print">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 flex items-center space-x-2.5">
            <Ticket className="w-7 h-7 text-sky-600" />
            <span>DND & Coupons Management</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Track damaged/replacement stock (DND) deducted from inventory and pending claim from companies, along with received product coupons.
          </p>
        </div>

        <div className="flex items-center space-x-2">
          {activeTab === 'dnd' ? (
            <button
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setShowAddDndModal(true);
              }}
              className="flex items-center space-x-1.5 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>Record DND Outward</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setErrorMsg(null);
                setSuccessMsg(null);
                setShowAddCouponModal(true);
              }}
              className="flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add Received Coupon</span>
            </button>
          )}
        </div>
      </div>



      {/* Main Card with Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden no-print">
        {/* Top Section Tabs */}
        <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-2 bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => {
                setActiveTab('dnd');
                setSearchTerm('');
              }}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md text-xs font-semibold transition ${
                activeTab === 'dnd'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>DND Product Accounts ({dndSummary.length} Products)</span>
            </button>

            <button
              onClick={() => {
                setActiveTab('coupons');
                setSearchTerm('');
              }}
              className={`flex items-center space-x-2 px-4 py-2 rounded-md text-xs font-semibold transition ${
                activeTab === 'coupons'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Ticket className="w-4 h-4" />
              <span>Coupon Product Accounts ({couponsSummary.length} Products)</span>
            </button>
          </div>

          {/* Search & Filter bar */}
          <div className="flex items-center space-x-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search product name or SKU..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-xs w-64 focus:outline-none focus:ring-1 focus:ring-sky-500"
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
          </div>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* SECTION 1: DND TAB */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'dnd' && (
          <div>
            {/* DND Sub-view Navigation & Filters */}
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setDndView('products')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center space-x-1.5 transition ${
                    dndView === 'products'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Product Accounts (With Remaining DND)</span>
                </button>

                <button
                  onClick={() => setDndView('transactions')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center space-x-1.5 transition ${
                    dndView === 'transactions'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>All Transaction Logs ({dndRecords.length})</span>
                </button>
              </div>

              {/* Filter: With Remaining Dues Only */}
              <div className="flex items-center space-x-2 text-xs">
                <button
                  type="button"
                  onClick={() => setDndDueOnly(!dndDueOnly)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition border ${
                    dndDueOnly
                      ? 'bg-rose-100 text-rose-800 border-rose-300'
                      : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {dndDueOnly ? '✓ Showing Pending Remaining Only' : 'Filter: Pending Remaining Only'}
                </button>
              </div>
            </div>

            {/* DND Primary View: Product Accounts (Like Vendors with Remaining Dues) */}
            {dndView === 'products' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                      <th className="py-3 px-4 font-semibold">Product Name</th>
                      <th className="py-3 px-4 font-semibold">SKU Code</th>
                      <th className="py-3 px-4 font-semibold">Base Unit</th>
                      <th className="py-3 px-4 font-semibold text-right">Total DND Given</th>
                      <th className="py-3 px-4 font-semibold text-right">Equalized with Company</th>
                      <th className="py-3 px-4 font-semibold text-right">Remaining to Claim</th>
                      <th className="py-3 px-4 font-semibold text-center">Status</th>
                      <th className="py-3 px-4 font-semibold text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProductDndAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-slate-400 text-xs">
                          No product DND accounts found. Click "+ Record DND Outward" to log damaged stock.
                        </td>
                      </tr>
                    ) : (
                      filteredProductDndAccounts.map((prod) => {
                        const hasPending = prod.pendingToCollect > 0;
                        return (
                          <tr key={prod.itemId} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center space-x-2.5">
                                <div className="w-7 h-7 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center font-bold text-xs">
                                  {prod.itemName?.charAt(0).toUpperCase()}
                                </div>
                                <span className="font-semibold text-slate-900">{prod.itemName}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-slate-500">
                              {prod.itemSku}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-600">
                              {prod.baseUnitName || 'units'}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div className="font-mono font-bold text-slate-700">
                                {prod.totalDndUsed.toLocaleString('en-IN')}
                              </div>
                              {prod.totalBreakdown && (
                                <div className="text-[10px] text-slate-400 font-sans">
                                  {prod.totalBreakdown}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-emerald-700 font-semibold">
                              {prod.clearedQty.toLocaleString('en-IN')}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div
                                className={`font-mono font-black text-sm ${
                                  hasPending ? 'text-rose-600' : 'text-slate-400'
                                }`}
                              >
                                {prod.pendingToCollect.toLocaleString('en-IN')}{' '}
                                <span className="text-[11px] font-normal text-slate-500">
                                  {prod.baseUnitName || 'units'}
                                </span>
                              </div>
                              {prod.pendingBreakdown && (
                                <div className="text-[10px] text-rose-500 font-sans font-medium">
                                  {prod.pendingBreakdown}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {hasPending ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                  Pending Claim
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  All Settled
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <div className="flex items-center justify-center space-x-1.5">
                                <button
                                  onClick={() => openDndStatement(prod)}
                                  className="text-xs font-semibold text-sky-600 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-200 flex items-center space-x-1 transition"
                                  title="View detailed product statement & claim history"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  <span>Statement</span>
                                </button>
                                {hasPending && (
                                  <button
                                    onClick={() => handleEqualizeProductDnd(prod.itemId)}
                                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2 py-1 rounded-lg border border-emerald-300 flex items-center space-x-1 transition"
                                    title="Equalize all pending units from company"
                                  >
                                    <CheckCheck className="w-3 h-3" />
                                    <span>Equalize All</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-xs">
                      <td colSpan={5} className="py-3 px-4 text-right uppercase tracking-wider text-slate-700">
                        Total Pending DND to Claim from Companies:
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-sm text-rose-600">
                        {filteredProductDndAccounts
                          .reduce((sum, p) => sum + p.pendingToCollect, 0)
                          .toLocaleString('en-IN')}{' '}
                        units
                      </td>
                      <td colSpan={2}></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {/* DND Secondary View: Flat Transaction Logs */}
            {dndView === 'transactions' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                      <th className="py-3 px-4 font-semibold">Date</th>
                      <th className="py-3 px-4 font-semibold">Product Name</th>
                      <th className="py-3 px-4 font-semibold">SKU Code</th>
                      <th className="py-3 px-4 font-semibold text-right">DND Quantity</th>
                      <th className="py-3 px-4 font-semibold text-center">Status</th>
                      <th className="py-3 px-4 font-semibold text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayDndTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                          No DND transaction records found.
                        </td>
                      </tr>
                    ) : (
                      displayDndTransactions.map((r) => (
                        <tr key={r.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-3 px-4 font-mono text-xs text-slate-600">
                            {new Date(r.date).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{r.itemName}</td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-500">{r.itemSku}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-rose-600">
                            {Number(r.enteredQty).toLocaleString('en-IN')} {r.enteredUnitName || 'units'}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {r.status === 'PENDING' ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                Pending Claim
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Equalized & Cleared
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {r.status === 'PENDING' ? (
                              <button
                                onClick={() => handleEqualizeDnd(r.id)}
                                className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-md transition inline-flex items-center space-x-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Equalize</span>
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400 font-mono">
                                {r.clearedAt ? new Date(r.clearedAt).toLocaleDateString('en-IN') : '-'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* SECTION 2: COUPONS TAB */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'coupons' && (
          <div>
            {/* Coupons Sub-view Navigation & Filters */}
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCouponsView('products')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center space-x-1.5 transition ${
                    couponsView === 'products'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  <Ticket className="w-3.5 h-3.5" />
                  <span>Product Accounts (With Remaining Coupons)</span>
                </button>

                <button
                  onClick={() => setCouponsView('transactions')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center space-x-1.5 transition ${
                    couponsView === 'transactions'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>All Transaction Logs ({coupons.length})</span>
                </button>
              </div>

              {/* Filter: With Remaining Balance Only */}
              <div className="flex items-center space-x-2 text-xs">
                <button
                  type="button"
                  onClick={() => setCouponsDueOnly(!couponsDueOnly)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition border ${
                    couponsDueOnly
                      ? 'bg-amber-100 text-amber-800 border-amber-300'
                      : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {couponsDueOnly ? '✓ Showing Pending Remaining Only' : 'Filter: Pending Remaining Only'}
                </button>
              </div>
            </div>

            {/* Coupons Primary View: Product Accounts (Like Vendors with Remaining Dues) */}
            {couponsView === 'products' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                      <th className="py-3 px-4 font-semibold">Product Name</th>
                      <th className="py-3 px-4 font-semibold">SKU Code</th>
                      <th className="py-3 px-4 font-semibold text-right">Total Coupons Received</th>
                      <th className="py-3 px-4 font-semibold text-right">Collected Amount</th>
                      <th className="py-3 px-4 font-semibold text-right">Remaining to Collect</th>
                      <th className="py-3 px-4 font-semibold text-center">Status</th>
                      <th className="py-3 px-4 font-semibold text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredProductCouponAccounts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                          No coupon accounts found. Click "+ Add Received Coupon" to register received vendor coupons.
                        </td>
                      </tr>
                    ) : (
                      filteredProductCouponAccounts.map((prod) => {
                        const hasPending = prod.pendingAmount > 0;
                        return (
                          <tr key={prod.itemId} className="hover:bg-slate-50/80 transition">
                            <td className="py-3.5 px-4">
                              <div className="flex items-center space-x-2.5">
                                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-xs shrink-0">
                                  {prod.itemName?.charAt(0).toUpperCase()}
                                </div>
                                <div>
                                  <div className="font-semibold text-slate-900">{prod.itemName}</div>
                                  {prod.vendorName ? (
                                    <div className="text-[11px] text-slate-500 flex items-center space-x-1">
                                      <span>Vendor:</span>
                                      <span className="font-medium text-emerald-700">{prod.vendorName}</span>
                                    </div>
                                  ) : (
                                    <div className="text-[11px] text-slate-400 italic">No vendor assigned</div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 font-mono text-xs text-slate-500">
                              {prod.itemSku}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">
                              ₹{prod.totalCouponsAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono text-emerald-700 font-semibold">
                              ₹{prod.collectedAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <div
                                className={`font-mono font-black text-sm ${
                                  hasPending ? 'text-amber-600' : 'text-slate-400'
                                }`}
                              >
                                ₹{prod.pendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              {hasPending ? (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                  Pending Collection
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Fully Cleared
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <div className="flex items-center justify-center space-x-1.5">
                                <button
                                  onClick={() => openCouponStatement(prod)}
                                  className="text-xs font-semibold text-sky-600 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 px-2.5 py-1 rounded-lg border border-sky-200 flex items-center space-x-1 transition"
                                  title="View detailed product coupon statement"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  <span>Statement</span>
                                </button>
                                {hasPending && (
                                  <button
                                    onClick={() => initiateCollectProduct(prod)}
                                    className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg border border-emerald-300 flex items-center space-x-1 transition shadow-xs"
                                    title="Collect all pending coupons & deposit into vendor"
                                  >
                                    <CheckCheck className="w-3 h-3" />
                                    <span>Collect All</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-xs">
                      <td colSpan={4} className="py-3 px-4 text-right uppercase tracking-wider text-slate-700">
                        Total Pending Coupons to Collect:
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-sm text-amber-600">
                        ₹{filteredProductCouponAccounts
                          .reduce((sum, p) => sum + p.pendingAmount, 0)
                          .toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td colSpan={2}></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {/* Coupons Secondary View: Flat Transaction Logs */}
            {couponsView === 'transactions' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 text-xs uppercase tracking-wider">
                      <th className="py-3 px-4 font-semibold">Date Received</th>
                      <th className="py-3 px-4 font-semibold">Product Name</th>
                      <th className="py-3 px-4 font-semibold">Assigned Vendor</th>
                      <th className="py-3 px-4 font-semibold">SKU Code</th>
                      <th className="py-3 px-4 font-semibold text-right">Coupon Amount</th>
                      <th className="py-3 px-4 font-semibold text-center">Status</th>
                      <th className="py-3 px-4 font-semibold text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {displayCouponTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400 text-xs">
                          No coupon transactions found.
                        </td>
                      </tr>
                    ) : (
                      displayCouponTransactions.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-3 px-4 font-mono text-xs text-slate-600">
                            {new Date(c.date).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{c.itemName}</td>
                          <td className="py-3 px-4 text-xs font-medium text-slate-700">
                            {c.vendorName ? (
                              <span className="inline-flex items-center space-x-1 text-slate-700 font-medium">
                                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                                <span>{c.vendorName}</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">Unassigned</span>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-500">{c.itemSku}</td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700">
                            ₹{Number(c.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {c.status === 'PENDING' ? (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                Pending Collection
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Collected
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            {c.status === 'PENDING' ? (
                              <button
                                onClick={() => initiateCollectCoupon(c)}
                                className="px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-md transition inline-flex items-center space-x-1 shadow-xs"
                                title="Collect coupon and assign deposit to vendor"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Mark Collected</span>
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400 font-mono">
                                {c.collectedAt ? new Date(c.collectedAt).toLocaleDateString('en-IN') : '-'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* MODAL: PRODUCT DND STATEMENT / LEDGER (Like Customer Statement) */}
      {/* ------------------------------------------------------------- */}
      {showDndStatementModal && selectedDndProduct && (
        <div className={`fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center ${isStatementFullScreen ? 'p-0' : 'p-4'}`}>
          <div className={`bg-white shadow-2xl flex flex-col transition-all duration-150 ${
            isStatementFullScreen
              ? 'w-screen h-screen rounded-none p-6 overflow-hidden'
              : 'max-w-3xl w-full p-6 max-h-[90vh] rounded-xl overflow-y-auto'
          }`}>
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 no-print shrink-0">
              <div>
                <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
                  <Package className="w-5 h-5 text-rose-600" />
                  <span>Product DND Account Statement</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  <strong className="text-slate-800">{selectedDndProduct.itemName}</strong> ({selectedDndProduct.itemSku}) • Total Given:{' '}
                  <strong>{selectedDndProduct.totalDndUsed} {selectedDndProduct.baseUnitName || 'units'}</strong>
                  {selectedDndProduct.totalBreakdown ? ` (${selectedDndProduct.totalBreakdown})` : ''} • Cleared: <strong>{selectedDndProduct.clearedQty}</strong> • Remaining to Claim:{' '}
                  <span className="font-bold text-rose-600 font-mono text-sm">
                    {selectedDndProduct.pendingToCollect} {selectedDndProduct.baseUnitName || 'units'}
                  </span>
                  {selectedDndProduct.pendingBreakdown ? ` (${selectedDndProduct.pendingBreakdown})` : ''}
                </p>
              </div>

              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Statement</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsStatementFullScreen((prev) => !prev)}
                  title={isStatementFullScreen ? 'Exit Full Screen' : 'Full Screen'}
                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                >
                  {isStatementFullScreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>
                <button
                  onClick={() => {
                    setShowDndStatementModal(false);
                    setIsStatementFullScreen(false);
                  }}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 transition"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Date Range Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 my-4 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs no-print">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-slate-600 flex items-center">
                  <Calendar className="w-3.5 h-3.5 mr-1" />
                  Filter Dates:
                </span>
                <input
                  type="date"
                  value={dndStartDate}
                  onChange={(e) => setDndStartDate(e.target.value)}
                  className="px-2 py-1 border border-slate-300 rounded bg-white"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={dndEndDate}
                  onChange={(e) => setDndEndDate(e.target.value)}
                  className="px-2 py-1 border border-slate-300 rounded bg-white"
                />
                <button
                  type="button"
                  onClick={() => fetchDndStatement(selectedDndProduct.itemId, dndStartDate, dndEndDate)}
                  className="bg-sky-600 text-white px-2.5 py-1 rounded font-semibold hover:bg-sky-700"
                >
                  Apply
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDndStartDate('');
                  setDndEndDate('');
                  fetchDndStatement(selectedDndProduct.itemId);
                }}
                className="text-slate-500 hover:text-slate-800 underline"
              >
                Reset Dates
              </button>
            </div>

            {/* Statement Table */}
            <div className={`border border-slate-200 rounded-lg ${isStatementFullScreen ? 'flex-1 overflow-auto' : 'overflow-hidden'}`}>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold uppercase border-b border-slate-200">
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Transaction</th>
                    <th className="py-2.5 px-3 text-right">DND Qty</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-center no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dndStatementLoading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Loading statement records...
                      </td>
                    </tr>
                  ) : dndStatementRecords.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No DND transactions recorded for this product in this period.
                      </td>
                    </tr>
                  ) : (
                    dndStatementRecords.map((rec) => {
                      const isPending = rec.status === 'PENDING';
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50/50">
                          <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                            {new Date(rec.date).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-2 px-3 text-slate-800">
                            <span className="font-semibold">Damaged Stock Outward</span>
                            <span className="text-slate-400 text-[10px] block">
                              Ref: {rec.id.slice(0, 8)}...
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-rose-600">
                            {Number(rec.enteredQty).toLocaleString('en-IN')} {rec.enteredUnitName || 'units'}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {isPending ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                Pending Claim
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Equalized ({rec.clearedAt ? new Date(rec.clearedAt).toLocaleDateString('en-IN') : 'Cleared'})
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center no-print">
                            {isPending ? (
                              <button
                                onClick={() => handleEqualizeDnd(rec.id)}
                                className="px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded font-semibold text-[11px] transition"
                              >
                                Equalize
                              </button>
                            ) : (
                              <span className="text-slate-400 text-[11px]">Settled</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Actions in Modal */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-200 mt-4 no-print">
              <div>
                {selectedDndProduct.pendingToCollect > 0 && (
                  <button
                    onClick={() => handleEqualizeProductDnd(selectedDndProduct.itemId)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition flex items-center space-x-1.5"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Equalize All Remaining ({selectedDndProduct.pendingToCollect} {selectedDndProduct.baseUnitName})</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowDndStatementModal(false)}
                className="px-4 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close Statement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: PRODUCT COUPON STATEMENT / LEDGER (Like Customer Statement) */}
      {/* ------------------------------------------------------------- */}
      {showCouponStatementModal && selectedCouponProduct && (
        <div className={`fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center ${isStatementFullScreen ? 'p-0' : 'p-4'}`}>
          <div className={`bg-white shadow-2xl flex flex-col transition-all duration-150 ${
            isStatementFullScreen
              ? 'w-screen h-screen rounded-none p-6 overflow-hidden'
              : 'max-w-3xl w-full p-6 max-h-[90vh] rounded-xl overflow-y-auto'
          }`}>
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 no-print shrink-0">
              <div>
                <h3 className="font-bold text-slate-900 text-lg flex items-center space-x-2">
                  <Ticket className="w-5 h-5 text-emerald-600" />
                  <span>Product Coupon Account Statement</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  <strong className="text-slate-800">{selectedCouponProduct.itemName}</strong> ({selectedCouponProduct.itemSku}) • Total Received:{' '}
                  <strong>₹{selectedCouponProduct.totalCouponsAmount.toLocaleString('en-IN')}</strong> • Collected: <strong>₹{selectedCouponProduct.collectedAmount.toLocaleString('en-IN')}</strong> • Remaining to Collect:{' '}
                  <span className="font-bold text-amber-600 font-mono text-sm">
                    ₹{selectedCouponProduct.pendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </p>
              </div>

              <div className="flex items-center space-x-1.5 shrink-0">
                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Statement</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsStatementFullScreen((prev) => !prev)}
                  title={isStatementFullScreen ? 'Exit Full Screen' : 'Full Screen'}
                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition"
                >
                  {isStatementFullScreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                </button>
                <button
                  onClick={() => {
                    setShowCouponStatementModal(false);
                    setIsStatementFullScreen(false);
                  }}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 transition"
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Date Range Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 my-4 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs no-print">
              <div className="flex items-center space-x-2">
                <span className="font-semibold text-slate-600 flex items-center">
                  <Calendar className="w-3.5 h-3.5 mr-1" />
                  Filter Dates:
                </span>
                <input
                  type="date"
                  value={couponStartDate}
                  onChange={(e) => setCouponStartDate(e.target.value)}
                  className="px-2 py-1 border border-slate-300 rounded bg-white"
                />
                <span className="text-slate-400">to</span>
                <input
                  type="date"
                  value={couponEndDate}
                  onChange={(e) => setCouponEndDate(e.target.value)}
                  className="px-2 py-1 border border-slate-300 rounded bg-white"
                />
                <button
                  type="button"
                  onClick={() => fetchCouponStatement(selectedCouponProduct.itemId, couponStartDate, couponEndDate)}
                  className="bg-sky-600 text-white px-2.5 py-1 rounded font-semibold hover:bg-sky-700"
                >
                  Apply
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCouponStartDate('');
                  setCouponEndDate('');
                  fetchCouponStatement(selectedCouponProduct.itemId);
                }}
                className="text-slate-500 hover:text-slate-800 underline"
              >
                Reset Dates
              </button>
            </div>

            {/* Statement Table */}
            <div className={`border border-slate-200 rounded-lg ${isStatementFullScreen ? 'flex-1 overflow-auto' : 'overflow-hidden'}`}>
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold uppercase border-b border-slate-200">
                    <th className="py-2.5 px-3">Date Received</th>
                    <th className="py-2.5 px-3">Coupon Details</th>
                    <th className="py-2.5 px-3 text-right">Amount (₹)</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-center no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {couponStatementLoading ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        Loading statement records...
                      </td>
                    </tr>
                  ) : couponStatementRecords.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-slate-400">
                        No coupon transactions recorded for this product in this period.
                      </td>
                    </tr>
                  ) : (
                    couponStatementRecords.map((rec) => {
                      const isPending = rec.status === 'PENDING';
                      return (
                        <tr key={rec.id} className="hover:bg-slate-50/50">
                          <td className="py-2 px-3 font-mono text-slate-600 whitespace-nowrap">
                            {new Date(rec.date).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-2 px-3 text-slate-800">
                            <span className="font-semibold">Vendor Coupon Received</span>
                            <span className="text-slate-400 text-[10px] block">
                              Ref: {rec.id.slice(0, 8)}...
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                            ₹{Number(rec.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {isPending ? (
                              <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                Pending Collection
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                                Collected ({rec.collectedAt ? new Date(rec.collectedAt).toLocaleDateString('en-IN') : 'Cleared'})
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 text-center no-print">
                            {isPending ? (
                              <button
                                onClick={() =>
                                  initiateCollectCoupon({
                                    ...rec,
                                    itemName: selectedCouponProduct.itemName,
                                    itemSku: selectedCouponProduct.itemSku,
                                    vendorId: selectedCouponProduct.vendorId || rec.vendorId,
                                  })
                                }
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 rounded-md font-semibold text-[11px] transition shadow-xs"
                              >
                                Mark Collected
                              </button>
                            ) : (
                              <span className="text-slate-400 text-[11px]">Collected</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Actions in Modal */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-200 mt-4 no-print">
              <div>
                {selectedCouponProduct.pendingAmount > 0 && (
                  <button
                    onClick={() => initiateCollectProduct(selectedCouponProduct)}
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition flex items-center space-x-1.5"
                  >
                    <CheckCheck className="w-4 h-4" />
                    <span>Collect All Remaining (₹{selectedCouponProduct.pendingAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })})</span>
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowCouponStatementModal(false)}
                className="px-4 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close Statement
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: RECORD DND OUTWARD */}
      {/* ------------------------------------------------------------- */}
      {showAddDndModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <Package className="w-5 h-5 text-rose-600" />
                <span>Record DND Stock Outward</span>
              </h3>
              <button
                onClick={() => setShowAddDndModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleRecordDnd} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Product / Item *
                </label>
                <SearchableProductInput
                  items={items}
                  selectedItemId={dndForm.itemId}
                  onSelect={handleItemSelectDnd}
                  placeholder="Select product for DND claim..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    min="0.01"
                    placeholder="e.g. 5"
                    value={dndForm.enteredQty}
                    onChange={(e) => setDndForm({ ...dndForm, enteredQty: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Unit
                  </label>
                  <select
                    value={dndForm.enteredUnitId}
                    onChange={(e) => setDndForm({ ...dndForm, enteredUnitId: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="">-- Choose Unit --</option>
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-xs">
                <strong>Note:</strong> Recording DND outward will immediately subtract this stock from salable inventory and queue an open claim to collect from the manufacturer.
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddDndModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-semibold shadow-sm"
                >
                  Confirm & Deduct Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: ADD RECEIVED COUPON */}
      {/* ------------------------------------------------------------- */}
      {showAddCouponModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4 no-print">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <Ticket className="w-5 h-5 text-emerald-600" />
                <span>Add Received Product Coupon</span>
              </h3>
              <button
                onClick={() => setShowAddCouponModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
            {successMsg && (
              <div className="mt-3 p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={handleRecordCoupon} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Product / Item *
                </label>
                <SearchableProductInput
                  items={items}
                  selectedItemId={couponForm.itemId}
                  onSelect={handleItemSelectCoupon}
                  placeholder="Select product coupon belongs to..."
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Assign Vendor (Optional Deposit Target)
                </label>
                <select
                  value={couponForm.vendorId}
                  onChange={(e) => setCouponForm({ ...couponForm, vendorId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="">-- Auto (Product's Vendor) --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.place ? `(${v.place})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Coupon Amount (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  min="0.01"
                  placeholder="e.g. 500.00"
                  value={couponForm.amount}
                  onChange={(e) => setCouponForm({ ...couponForm, amount: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Date Received *
                </label>
                <input
                  type="date"
                  required
                  value={couponForm.date}
                  onChange={(e) => setCouponForm({ ...couponForm, date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddCouponModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm"
                >
                  Save Coupon
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL: COLLECT COUPON & ASSIGN VENDOR DEPOSIT */}
      {/* ------------------------------------------------------------- */}
      {showVendorDepositModal && collectTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 no-print animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-base flex items-center space-x-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                <span>
                  {collectTarget.type === 'single'
                    ? 'Collect Coupon & Assign Vendor Deposit'
                    : 'Collect All Coupons & Assign Vendor Deposit'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowVendorDepositModal(false);
                  setCollectTarget(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Product & Amount Summary Card */}
              <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl p-4">
                <div className="text-xs text-emerald-800 font-semibold uppercase tracking-wider mb-1">
                  Collection Details
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {collectTarget.itemName}{' '}
                  <span className="text-xs font-mono text-slate-500 font-normal">
                    ({collectTarget.itemSku})
                  </span>
                </div>
                {collectTarget.type === 'bulk' && (
                  <div className="text-xs text-slate-600 mt-1">
                    Marking {collectTarget.count || 'all'} pending coupons as collected
                  </div>
                )}
                <div className="mt-3 flex items-baseline justify-between pt-2 border-t border-emerald-200/60">
                  <span className="text-xs font-medium text-slate-600">Total Deposit Amount:</span>
                  <span className="font-mono text-2xl font-black text-emerald-700">
                    ₹{collectTarget.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Vendor Selector */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center justify-between">
                  <span>Assign Deposit To Vendor *</span>
                  {vendors.length === 0 && (
                    <span className="text-rose-600 normal-case font-normal">No vendors registered</span>
                  )}
                </label>
                <select
                  value={collectTarget.vendorId}
                  onChange={(e) =>
                    setCollectTarget({ ...collectTarget, vendorId: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold bg-white text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">-- Choose Vendor to Credit --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} {v.place ? `(${v.place})` : ''} — Current Payable:{' '}
                      ₹{Number(v.currentBalance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-slate-500 leading-relaxed">
                  💡 This amount will be added to the vendor ledger as a{' '}
                  <strong className="text-emerald-700 font-semibold">DEPOSIT</strong>, reducing your payable balance with the vendor.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end space-x-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  disabled={submittingDeposit}
                  onClick={() => {
                    setShowVendorDepositModal(false);
                    setCollectTarget(null);
                  }}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submittingDeposit || !collectTarget.vendorId}
                  onClick={handleConfirmVendorDeposit}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-md shadow-emerald-600/20 transition flex items-center space-x-1.5"
                >
                  {submittingDeposit ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        Confirm & Deposit ₹
                        {collectTarget.amount.toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
