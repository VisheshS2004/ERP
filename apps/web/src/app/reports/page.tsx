'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  BarChart3,
  Calendar,
  Receipt,
  Package,
  Users,
  Store,
  Truck,
  ShieldCheck,
  Printer,
  Download,
  Search,
  Filter,
  X,
  Clock,
  ExternalLink,
  RefreshCw,
  Eye,
  CheckCircle2,
  AlertCircle,
  FileSpreadsheet,
} from 'lucide-react';

type DatePreset = 'today' | 'yesterday' | 'this_week' | 'this_month' | 'last_month' | 'this_year' | 'all' | 'custom';
type ActiveTab = 'sales' | 'purchases' | 'customers' | 'vendors' | 'transporters' | 'audit';

export default function ReportsPage() {
  const { user, companyName, canAccessAdmin } = useAuth();

  // Date Range state
  const [datePreset, setDatePreset] = useState<DatePreset>('this_month');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Active Tab
  const [activeTab, setActiveTab] = useState<ActiveTab>('sales');

  // Loading & Global Summary state
  const [loading, setLoading] = useState<boolean>(true);
  const [summary, setSummary] = useState<any>(null);

  // Data states per tab
  const [dailySales, setDailySales] = useState<any[]>([]);
  const [itemWisePurchases, setItemWisePurchases] = useState<any[]>([]);
  const [customerDues, setCustomerDues] = useState<any[]>([]);
  const [vendorsReport, setVendorsReport] = useState<any[]>([]);
  const [transportersReport, setTransportersReport] = useState<any[]>([]);
  const [auditData, setAuditData] = useState<{ logs: any[]; totalCount: number; actionTypes: string[]; usersList: any[] }>({
    logs: [],
    totalCount: 0,
    actionTypes: [],
    usersList: [],
  });

  // Search & Filter within tabs
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [customerPlaceFilter, setCustomerPlaceFilter] = useState<string>('');
  const [auditUserFilter, setAuditUserFilter] = useState<string>('ALL');
  const [auditActionFilter, setAuditActionFilter] = useState<string>('ALL');

  // Modals for drilldowns
  const [selectedDayDate, setSelectedDayDate] = useState<string | null>(null);
  const [selectedDayInvoices, setSelectedDayInvoices] = useState<any[]>([]);
  const [loadingDayInvoices, setLoadingDayInvoices] = useState<boolean>(false);

  const [selectedItemForDetails, setSelectedItemForDetails] = useState<any | null>(null);
  const [itemInwardDetails, setItemInwardDetails] = useState<any[]>([]);
  const [loadingItemDetails, setLoadingItemDetails] = useState<boolean>(false);

  // Compute dates based on preset
  useEffect(() => {
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const toYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    let start = '';
    let end = toYMD(today);

    if (datePreset === 'today') {
      start = toYMD(today);
      end = toYMD(today);
    } else if (datePreset === 'yesterday') {
      const y = new Date();
      y.setDate(today.getDate() - 1);
      start = toYMD(y);
      end = toYMD(y);
    } else if (datePreset === 'this_week') {
      const day = today.getDay();
      const diff = today.getDate() - day + (day === 0 ? -6 : 1);
      const mon = new Date(today);
      mon.setDate(diff);
      start = toYMD(mon);
    } else if (datePreset === 'this_month') {
      start = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-01`;
    } else if (datePreset === 'last_month') {
      const lastMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDayOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      start = toYMD(lastMonthDate);
      end = toYMD(lastDayOfLastMonth);
    } else if (datePreset === 'this_year') {
      start = `${today.getFullYear()}-01-01`;
    } else if (datePreset === 'all') {
      start = '';
      end = '';
    } else if (datePreset === 'custom') {
      return; // preserve manually entered start & end
    }

    setStartDate(start);
    setEndDate(end);
  }, [datePreset]);

  // Fetch report data when dates or activeTab change
  const fetchReportData = async () => {
    try {
      setLoading(true);
      const params = {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };

      // Always fetch global summary for KPI cards
      const summaryRes = await api.reports.getSummary(params);
      setSummary(summaryRes);

      // Fetch active tab data
      if (activeTab === 'sales') {
        const salesRes = await api.reports.getDailySales(params);
        setDailySales(salesRes);
      } else if (activeTab === 'purchases') {
        const purchasesRes = await api.reports.getItemWisePurchases({ ...params, search: searchQuery || undefined });
        setItemWisePurchases(purchasesRes);
      } else if (activeTab === 'customers') {
        const custRes = await api.reports.getCustomerDues({
          place: customerPlaceFilter || undefined,
          search: searchQuery || undefined,
          onlyWithDue: true,
        });
        setCustomerDues(custRes);
      } else if (activeTab === 'vendors') {
        const vendorRes = await api.reports.getVendorReport({ ...params, search: searchQuery || undefined });
        setVendorsReport(vendorRes);
      } else if (activeTab === 'transporters') {
        const transRes = await api.reports.getTransporterReport({ ...params, search: searchQuery || undefined });
        setTransportersReport(transRes);
      } else if (activeTab === 'audit') {
        const auditRes = await api.reports.getAuditTrail({
          ...params,
          userId: auditUserFilter,
          actionType: auditActionFilter,
          limit: 150,
        });
        setAuditData(auditRes);
      }
    } catch (err: any) {
      console.error('Failed to load report data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportData();
  }, [startDate, endDate, activeTab, auditUserFilter, auditActionFilter]);

  // Handle drilling into a day's invoices
  const handleOpenDayInvoices = async (billDate: string) => {
    try {
      setSelectedDayDate(billDate);
      setLoadingDayInvoices(true);
      const invs = await api.reports.getDailyInvoices(billDate);
      setSelectedDayInvoices(invs);
    } catch (err: any) {
      alert(err.message || 'Failed to fetch day invoices');
    } finally {
      setLoadingDayInvoices(false);
    }
  };

  // Handle drilling into item inward consignments
  const handleOpenItemDetails = async (item: any) => {
    try {
      setSelectedItemForDetails(item);
      setLoadingItemDetails(true);
      const details = await api.reports.getItemPurchaseDetails(item.itemId, {
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setItemInwardDetails(details);
    } catch (err: any) {
      alert(err.message || 'Failed to fetch item purchase details');
    } finally {
      setLoadingItemDetails(false);
    }
  };

  // Unique Customer Places for filtering
  const customerPlaces = useMemo(() => {
    const set = new Set<string>();
    customerDues.forEach((c) => {
      if (c.place) set.add(c.place);
    });
    return Array.from(set).sort();
  }, [customerDues]);

  // CSV Export utility
  const handleExportCSV = () => {
    let rows: any[] = [];
    let headers: string[] = [];
    let filename = `ERP_Report_${activeTab}_${startDate || 'all'}_to_${endDate || 'today'}.csv`;

    if (activeTab === 'sales') {
      headers = ['Date', 'Invoices Count', 'Cash Billed (₹)', 'On-Account Billed (₹)', 'Total Billed (₹)'];
      rows = dailySales.map((r) => [r.billDate, r.invoicesCount, r.cashAmount, r.onAccountAmount, r.totalAmount]);
    } else if (activeTab === 'purchases') {
      headers = ['Product Name', 'SKU', 'Total Base Qty', 'Unit', 'Avg Purchase Rate (₹)', 'Total Spent (₹)', 'Freight (₹)'];
      rows = itemWisePurchases.map((r) => [r.itemName, r.sku, r.totalBaseQty, r.baseUnitName, r.avgCostPrice, r.totalSpent, r.totalFreightSpent]);
    } else if (activeTab === 'customers') {
      headers = ['Customer Name', 'Place', 'Total Billed (₹)', 'Total Paid (₹)', 'Pending Due Amount (₹)', 'Last Activity Date'];
      rows = customerDues.map((r) => [r.name, r.place, r.totalInvoiced, r.totalPaid, r.currentBalance, r.lastActivityDate || '-']);
    } else if (activeTab === 'vendors') {
      headers = ['Vendor Name', 'Place', 'Phone', 'Purchases in Period (₹)', 'Payments Made (₹)', 'Current Balance (₹)', 'Last Inward Date'];
      rows = vendorsReport.map((r) => [r.name, r.place || '-', r.phone || '-', r.purchasesInPeriod, r.paymentsInPeriod, r.currentBalance, r.lastTransactionDate || '-']);
    } else if (activeTab === 'transporters') {
      headers = ['Transporter Name', 'Trips Count', 'Freight Accrued (₹)', 'Payouts Made (₹)', 'Current Balance (₹)', 'Last Trip Date'];
      rows = transportersReport.map((r) => [r.name, r.tripsCount, r.freightAccruedInPeriod, r.payoutsInPeriod, r.currentBalance, r.lastTripDate || '-']);
    } else if (activeTab === 'audit') {
      headers = ['Timestamp', 'Staff Member', 'Role', 'Action Type', 'Entity', 'Amount (₹)', 'Description'];
      rows = auditData.logs.map((r) => [r.createdAt, r.userFullName, r.userRole, r.actionType, r.entityName || '-', r.amount || 0, `"${(r.description || '').replace(/"/g, '""')}"`]);
    }

    if (rows.length === 0) {
      alert('No data to export for this selection.');
      return;
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!canAccessAdmin) {
    return (
      <div className="bg-white rounded-2xl p-12 text-center max-w-xl mx-auto border border-slate-200 mt-12 shadow-sm">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-slate-800">Administrative Access Required</h2>
        <p className="text-sm text-slate-500 mt-2">
          Business financial reports, audit trails, and item cost analysis are restricted to Administrator accounts.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Header Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <BarChart3 className="w-7 h-7 text-sky-600" />
              <span>Business Reports & Audit Center</span>
            </h1>
            <span className="bg-emerald-100 text-emerald-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              Live Audits
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Complete executive business ledger: day-wise billing, item-wise purchase costs, customer receivables, vendor payables, and system-wide activity audit.
          </p>
        </div>

        {/* Global Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={fetchReportData}
            title="Refresh Report Data"
            className="flex items-center space-x-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-lg transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExportCSV}
            title="Export Active Report to CSV"
            className="flex items-center space-x-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition shadow-sm"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => window.print()}
            title="Print Current Report View"
            className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Date Range Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3 no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Preset Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1 mr-2">
              <Calendar className="w-3.5 h-3.5 text-sky-600" />
              <span>Date Filter:</span>
            </span>
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'this_week', label: 'This Week' },
                { id: 'this_month', label: 'This Month' },
                { id: 'last_month', label: 'Last Month' },
                { id: 'this_year', label: 'This Year' },
                { id: 'all', label: 'All Time' },
                { id: 'custom', label: 'Custom' },
              ] as { id: DatePreset; label: string }[]
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => setDatePreset(p.id)}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition ${
                  datePreset === p.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Active Range Preview & Inputs */}
          <div className="flex items-center gap-2 text-xs">
            <div className="flex items-center space-x-1">
              <span className="text-slate-400 font-medium">From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setDatePreset('custom');
                  setStartDate(e.target.value);
                }}
                className="border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 font-semibold bg-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>
            <div className="flex items-center space-x-1">
              <span className="text-slate-400 font-medium">To:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setDatePreset('custom');
                  setEndDate(e.target.value);
                }}
                className="border border-slate-200 rounded-lg px-2.5 py-1 text-slate-800 font-semibold bg-slate-50 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Top Overview KPI Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 no-print">
          {/* 1. Total Billed */}
          <div
            onClick={() => setActiveTab('sales')}
            className={`bg-white border rounded-xl p-3.5 cursor-pointer transition shadow-sm hover:shadow-md ${
              activeTab === 'sales' ? 'border-sky-500 ring-2 ring-sky-100 bg-sky-50/20' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Billed</span>
              <div className="p-1 rounded bg-sky-100 text-sky-700">
                <Receipt className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base font-extrabold text-slate-900">
              ₹{Number(summary.sales?.totalBilled || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-slate-500 mt-1 flex justify-between">
              <span>{summary.sales?.invoicesCount || 0} Bills</span>
              <span className="text-sky-600 font-semibold">Click to view</span>
            </div>
          </div>

          {/* 2. Total Purchase */}
          <div
            onClick={() => setActiveTab('purchases')}
            className={`bg-white border rounded-xl p-3.5 cursor-pointer transition shadow-sm hover:shadow-md ${
              activeTab === 'purchases' ? 'border-emerald-500 ring-2 ring-emerald-100 bg-emerald-50/20' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Purchases</span>
              <div className="p-1 rounded bg-emerald-100 text-emerald-700">
                <Package className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base font-extrabold text-emerald-700">
              ₹{Number(summary.purchase?.totalPurchase || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-slate-500 mt-1 flex justify-between">
              <span>{summary.purchase?.inwardCount || 0} Inwards</span>
              <span className="text-emerald-600 font-semibold">Item-wise ₹</span>
            </div>
          </div>

          {/* 3. Customer Due */}
          <div
            onClick={() => setActiveTab('customers')}
            className={`bg-white border rounded-xl p-3.5 cursor-pointer transition shadow-sm hover:shadow-md ${
              activeTab === 'customers' ? 'border-rose-500 ring-2 ring-rose-100 bg-rose-50/20' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Customer Due</span>
              <div className="p-1 rounded bg-rose-100 text-rose-700">
                <Users className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base font-extrabold text-rose-600">
              ₹{Number(summary.customerDues?.totalCustomerDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-slate-500 mt-1 flex justify-between">
              <span>{summary.customerDues?.customersWithDueCount || 0} Accounts</span>
              <span className="text-rose-600 font-semibold">Receivables</span>
            </div>
          </div>

          {/* 4. Vendor Payables */}
          <div
            onClick={() => setActiveTab('vendors')}
            className={`bg-white border rounded-xl p-3.5 cursor-pointer transition shadow-sm hover:shadow-md ${
              activeTab === 'vendors' ? 'border-purple-500 ring-2 ring-purple-100 bg-purple-50/20' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Vendor Due</span>
              <div className="p-1 rounded bg-purple-100 text-purple-700">
                <Store className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base font-extrabold text-purple-700">
              ₹{Number(summary.vendorPayables?.totalVendorDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-slate-500 mt-1 flex justify-between">
              <span>{summary.vendorPayables?.vendorsWithDueCount || 0} Vendors</span>
              <span className="text-purple-600 font-semibold">Payables</span>
            </div>
          </div>

          {/* 5. Transporter Due */}
          <div
            onClick={() => setActiveTab('transporters')}
            className={`bg-white border rounded-xl p-3.5 cursor-pointer transition shadow-sm hover:shadow-md ${
              activeTab === 'transporters' ? 'border-amber-500 ring-2 ring-amber-100 bg-amber-50/20' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Transporter</span>
              <div className="p-1 rounded bg-amber-100 text-amber-700">
                <Truck className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base font-extrabold text-amber-700">
              ₹{Number(summary.transporterPayables?.totalTransporterDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 0 })}
            </div>
            <div className="text-[10px] text-slate-500 mt-1 flex justify-between">
              <span>Freight Fare</span>
              <span className="text-amber-600 font-semibold">View trips</span>
            </div>
          </div>

          {/* 6. Audit Actions */}
          <div
            onClick={() => setActiveTab('audit')}
            className={`bg-white border rounded-xl p-3.5 cursor-pointer transition shadow-sm hover:shadow-md ${
              activeTab === 'audit' ? 'border-indigo-500 ring-2 ring-indigo-100 bg-indigo-50/20' : 'border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Audit Trail</span>
              <div className="p-1 rounded bg-indigo-100 text-indigo-700">
                <ShieldCheck className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-base font-extrabold text-indigo-700">
              {summary.audit?.totalAuditActions || 0}
            </div>
            <div className="text-[10px] text-slate-500 mt-1 flex justify-between">
              <span>Logged Events</span>
              <span className="text-indigo-600 font-semibold">Inspect</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Tab Navigation Header */}
      <div className="border-b border-slate-200 flex flex-wrap gap-2 pt-2 no-print">
        {[
          { id: 'sales', label: 'Sales & Day-Wise Billing', icon: Receipt },
          { id: 'purchases', label: 'Purchase (Item-Wise Breakdown)', icon: Package },
          { id: 'customers', label: 'Customer Pending Dues', icon: Users },
          { id: 'vendors', label: 'Vendor Purchases & Payables', icon: Store },
          { id: 'transporters', label: 'Transporter Freight Report', icon: Truck },
          { id: 'audit', label: 'Business Audit Trail', icon: ShieldCheck },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id as ActiveTab);
                setSearchQuery('');
              }}
              className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-bold rounded-t-xl transition border-b-2 -mb-[2px] ${
                isActive
                  ? 'border-sky-600 text-sky-700 bg-white shadow-sm'
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-100/70'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ======================================================== */}
      {/* TAB 1: SALES & DAY-WISE BILLING                           */}
      {/* ======================================================== */}
      {activeTab === 'sales' && (
        <div className="space-y-4">
          {/* Sales Sub-header summary */}
          <div className="bg-sky-50 border border-sky-100 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div>
                <span className="text-xs text-sky-800 font-semibold">Cash Sales in Period:</span>
                <p className="text-base font-black text-sky-950">
                  ₹{Number(summary?.sales?.cashBilled || 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="border-l border-sky-200 pl-6">
                <span className="text-xs text-sky-800 font-semibold">Credit (On-Account) Sales:</span>
                <p className="text-base font-black text-sky-950">
                  ₹{Number(summary?.sales?.onAccountBilled || 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="border-l border-sky-200 pl-6">
                <span className="text-xs text-sky-800 font-semibold">Total Invoices Generated:</span>
                <p className="text-base font-black text-sky-950">{summary?.sales?.invoicesCount || 0}</p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-xs font-bold uppercase tracking-wider text-sky-700">Total Period Billed</span>
              <p className="text-2xl font-black text-sky-900">
                ₹{Number(summary?.sales?.totalBilled || 0).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          {/* Day-Wise Table */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Day-Wise Billed Summary</h3>
                <p className="text-xs text-slate-500">
                  Daily aggregate billing report. Click on any date row to inspect individual customer bills.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Billing Date</th>
                    <th className="py-3 px-4 text-center">Invoices Count</th>
                    <th className="py-3 px-4 text-right">Cash Billed (₹)</th>
                    <th className="py-3 px-4 text-right">Credit / On-Account (₹)</th>
                    <th className="py-3 px-4 text-right">Total Billed Amount (₹)</th>
                    <th className="py-3 px-4 text-center no-print">Drill-Down Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailySales.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        No sales transactions recorded for this date range.
                      </td>
                    </tr>
                  ) : (
                    dailySales.map((day) => (
                      <tr
                        key={day.billDate}
                        onClick={() => handleOpenDayInvoices(day.billDate)}
                        className="hover:bg-sky-50/50 cursor-pointer transition"
                      >
                        <td className="py-3.5 px-4 font-bold text-slate-800 flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5 text-sky-600" />
                          <span>{day.billDate}</span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded-full font-bold">
                            {day.invoicesCount} bills
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-emerald-700 font-semibold">
                          ₹{day.cashAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right text-amber-700 font-semibold">
                          ₹{day.onAccountAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-slate-900 text-sm">
                          ₹{day.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-center no-print">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenDayInvoices(day.billDate);
                            }}
                            className="inline-flex items-center space-x-1 text-xs bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-md font-semibold transition"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View Invoices</span>
                          </button>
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

      {/* ======================================================== */}
      {/* TAB 2: PURCHASES & ITEM-WISE BREAKDOWN                    */}
      {/* ======================================================== */}
      {activeTab === 'purchases' && (
        <div className="space-y-4">
          {/* Purchase Banner */}
          <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs text-emerald-800 font-bold uppercase tracking-wider">
                Total Purchase Expenditure
              </span>
              <p className="text-2xl font-black text-emerald-950 mt-0.5">
                ₹{Number(summary?.purchase?.totalPurchase || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-emerald-700 mt-1">
                Total money invested to buy inventory products in this period across{' '}
                <span className="font-bold">{summary?.purchase?.inwardCount || 0} consignments</span>.
              </p>
            </div>
            <div className="flex items-center gap-6">
              <div className="bg-white/80 border border-emerald-200 rounded-lg p-2.5 px-4">
                <span className="text-[11px] text-slate-500 font-semibold block">Total Freight Charges:</span>
                <span className="text-sm font-extrabold text-amber-700">
                  ₹{Number(summary?.purchase?.totalFreight || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* Search bar */}
          <div className="flex items-center justify-between gap-3 no-print">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search purchased product name or SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <span className="text-xs text-slate-500 font-medium">
              Showing {itemWisePurchases.length} purchased products
            </span>
          </div>

          {/* Item-Wise Purchase Table */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                Item-Wise Purchase Cost & Quantity Breakdown
              </h3>
              <p className="text-xs text-slate-500">
                Shows exactly how much amount was spent to purchase each product item-wise. Click any item to inspect its inward entries.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Item Name & SKU</th>
                    <th className="py-3 px-4 text-center">Inwards Count</th>
                    <th className="py-3 px-4 text-right">Quantity Purchased</th>
                    <th className="py-3 px-4 text-right">Effective Rate (₹)</th>
                    <th className="py-3 px-4 text-right">Total Amount Spent (₹)</th>
                    <th className="py-3 px-4 text-right">Freight Charges (₹)</th>
                    <th className="py-3 px-4 text-center no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {itemWisePurchases.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No purchase inward entries found for this date selection.
                      </td>
                    </tr>
                  ) : (
                    itemWisePurchases.map((item) => (
                      <tr
                        key={item.itemId}
                        onClick={() => handleOpenItemDetails(item)}
                        className="hover:bg-emerald-50/40 cursor-pointer transition"
                      >
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{item.itemName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">{item.sku}</div>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full font-bold">
                            {item.inwardEntriesCount} inwards
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-extrabold text-slate-800">
                          {Number(item.totalBaseQty).toLocaleString('en-IN')}{' '}
                          <span className="text-[11px] text-slate-500 font-normal">
                            {item.baseUnitName}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-600">
                          ₹{Number(item.avgCostPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-emerald-800 text-sm">
                          ₹{Number(item.totalSpent).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right text-amber-700 font-medium">
                          ₹{Number(item.totalFreightSpent || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-center no-print">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenItemDetails(item);
                            }}
                            className="inline-flex items-center space-x-1 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-md font-semibold transition"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Details</span>
                          </button>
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

      {/* ======================================================== */}
      {/* TAB 3: CUSTOMER PENDING DUES                             */}
      {/* ======================================================== */}
      {activeTab === 'customers' && (
        <div className="space-y-4">
          {/* Header Banner */}
          <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs text-rose-800 font-bold uppercase tracking-wider">
                Total Outstanding Receivables
              </span>
              <p className="text-2xl font-black text-rose-950 mt-0.5">
                ₹{Number(summary?.customerDues?.totalCustomerDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-rose-700 mt-1">
                Outstanding pending amounts owed to the business by{' '}
                <span className="font-bold">{summary?.customerDues?.customersWithDueCount || 0} customer accounts</span>.
              </p>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex flex-wrap items-center gap-3 flex-1">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search customer or city..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              {customerPlaces.length > 0 && (
                <div className="flex items-center space-x-1.5 text-xs">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={customerPlaceFilter}
                    onChange={(e) => setCustomerPlaceFilter(e.target.value)}
                    className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 bg-white font-medium focus:outline-none focus:ring-1 focus:ring-rose-500"
                  >
                    <option value="">All Locations / Cities</option>
                    {customerPlaces.map((pl) => (
                      <option key={pl} value={pl}>
                        {pl}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <span className="text-xs text-slate-500 font-medium">
              Showing {customerDues.length} customers with pending balance
            </span>
          </div>

          {/* Customer Dues Table */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Customer Name</th>
                    <th className="py-3 px-4">Place / City</th>
                    <th className="py-3 px-4 text-right">Total Invoiced (₹)</th>
                    <th className="py-3 px-4 text-right">Total Paid (₹)</th>
                    <th className="py-3 px-4 text-right">Pending Balance (₹)</th>
                    <th className="py-3 px-4 text-center">Credit Rating</th>
                    <th className="py-3 px-4 text-center no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {customerDues.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No customers with pending dues found matching filters.
                      </td>
                    </tr>
                  ) : (
                    customerDues.map((cust) => (
                      <tr key={cust.id} className="hover:bg-rose-50/30 transition">
                        <td className="py-3.5 px-4 font-bold text-slate-900">{cust.name}</td>
                        <td className="py-3.5 px-4 text-slate-600">{cust.place}</td>
                        <td className="py-3.5 px-4 text-right text-slate-600">
                          ₹{Number(cust.totalInvoiced).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right text-emerald-700 font-medium">
                          ₹{Number(cust.totalPaid).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-rose-700 text-sm">
                          ₹{Number(cust.currentBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              cust.creditScore >= 4
                                ? 'bg-emerald-100 text-emerald-800'
                                : cust.creditScore >= 2
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            Score: {cust.creditScore || 1}/5
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center no-print">
                          <Link
                            href="/customers"
                            className="inline-flex items-center space-x-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-md font-semibold transition"
                          >
                            <span>Open Ledger</span>
                            <ExternalLink className="w-3 h-3 text-slate-500" />
                          </Link>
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

      {/* ======================================================== */}
      {/* TAB 4: VENDOR PURCHASES & PAYABLES                       */}
      {/* ======================================================== */}
      {activeTab === 'vendors' && (
        <div className="space-y-4">
          {/* Header Banner */}
          <div className="bg-purple-50 border border-purple-100 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs text-purple-800 font-bold uppercase tracking-wider">
                Total Outstanding Vendor Payables
              </span>
              <p className="text-2xl font-black text-purple-950 mt-0.5">
                ₹{Number(summary?.vendorPayables?.totalVendorDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-purple-700 mt-1">
                Net liability payable to suppliers and manufacturers across all vendor accounts.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="bg-white/80 border border-purple-200 rounded-lg p-2.5 px-4">
                <span className="text-[11px] text-slate-500 font-semibold block">Purchases in Period:</span>
                <span className="text-sm font-extrabold text-purple-800">
                  ₹{Number(summary?.vendorPayables?.vendorPurchasesInPeriod || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="bg-white/80 border border-purple-200 rounded-lg p-2.5 px-4">
                <span className="text-[11px] text-slate-500 font-semibold block">Payments Released:</span>
                <span className="text-sm font-extrabold text-emerald-700">
                  ₹{Number(summary?.vendorPayables?.vendorPaymentsInPeriod || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* Vendors Table */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Vendor Accounts & Payables Breakdown</h3>
                <p className="text-xs text-slate-500">
                  Consolidated purchases from each vendor, payouts made, and current pending balances.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Vendor Name</th>
                    <th className="py-3 px-4">City / Phone</th>
                    <th className="py-3 px-4 text-center">Inwards in Period</th>
                    <th className="py-3 px-4 text-right">Purchases in Period (₹)</th>
                    <th className="py-3 px-4 text-right">Payments Made (₹)</th>
                    <th className="py-3 px-4 text-right">Outstanding Payable (₹)</th>
                    <th className="py-3 px-4 text-center no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {vendorsReport.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No vendor records found.
                      </td>
                    </tr>
                  ) : (
                    vendorsReport.map((v) => (
                      <tr key={v.id} className="hover:bg-purple-50/30 transition">
                        <td className="py-3.5 px-4 font-bold text-slate-900">{v.name}</td>
                        <td className="py-3.5 px-4 text-slate-500">
                          {v.place || '-'} {v.phone ? `(${v.phone})` : ''}
                        </td>
                        <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                          {v.inwardCount}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-purple-900">
                          ₹{Number(v.purchasesInPeriod).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-emerald-700">
                          ₹{Number(v.paymentsInPeriod).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-purple-950 text-sm">
                          ₹{Number(v.currentBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-center no-print">
                          <Link
                            href="/vendors"
                            className="inline-flex items-center space-x-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-md font-semibold transition"
                          >
                            <span>Open Vendor</span>
                            <ExternalLink className="w-3 h-3 text-slate-500" />
                          </Link>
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

      {/* ======================================================== */}
      {/* TAB 5: TRANSPORTER FREIGHT REPORT                         */}
      {/* ======================================================== */}
      {activeTab === 'transporters' && (
        <div className="space-y-4">
          {/* Header Banner */}
          <div className="bg-amber-50 border border-amber-100 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs text-amber-800 font-bold uppercase tracking-wider">
                Total Transporter Balances
              </span>
              <p className="text-2xl font-black text-amber-950 mt-0.5">
                ₹{Number(summary?.transporterPayables?.totalTransporterDue || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </p>
              <p className="text-xs text-amber-700 mt-1">
                Outstanding logistics and freight liabilities across all transport providers.
              </p>
            </div>
            <div className="flex items-center gap-4">
              <div className="bg-white/80 border border-amber-200 rounded-lg p-2.5 px-4">
                <span className="text-[11px] text-slate-500 font-semibold block">Freight Accrued in Period:</span>
                <span className="text-sm font-extrabold text-amber-800">
                  ₹{Number(summary?.transporterPayables?.freightAccruedInPeriod || 0).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="bg-white/80 border border-amber-200 rounded-lg p-2.5 px-4">
                <span className="text-[11px] text-slate-500 font-semibold block">Payouts Released:</span>
                <span className="text-sm font-extrabold text-emerald-700">
                  ₹{Number(summary?.transporterPayables?.freightPayoutsInPeriod || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          </div>

          {/* Transporters Table */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Transporter Name</th>
                    <th className="py-3 px-4 text-center">Trips / Shipments</th>
                    <th className="py-3 px-4 text-right">Freight Charges Accrued (₹)</th>
                    <th className="py-3 px-4 text-right">Freight Payouts Released (₹)</th>
                    <th className="py-3 px-4 text-right">Kacha / Pakka Balance</th>
                    <th className="py-3 px-4 text-right">Net Payable Balance (₹)</th>
                    <th className="py-3 px-4 text-center no-print">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transportersReport.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No transporter records found.
                      </td>
                    </tr>
                  ) : (
                    transportersReport.map((t) => (
                      <tr key={t.id} className="hover:bg-amber-50/30 transition">
                        <td className="py-3.5 px-4 font-bold text-slate-900">{t.name}</td>
                        <td className="py-3.5 px-4 text-center font-bold text-slate-700">{t.tripsCount}</td>
                        <td className="py-3.5 px-4 text-right font-semibold text-amber-900">
                          ₹{Number(t.freightAccruedInPeriod).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right font-semibold text-emerald-700">
                          ₹{Number(t.payoutsInPeriod).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-right text-slate-500 font-mono text-[11px]">
                          K: ₹{Number(t.kachaBalance || 0).toLocaleString('en-IN')} | P: ₹{Number(t.pakkaBalance || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-amber-950 text-sm">
                          ₹{Number(t.currentBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-3.5 px-4 text-center no-print">
                          <Link
                            href="/transporters"
                            className="inline-flex items-center space-x-1 text-xs bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-md font-semibold transition"
                          >
                            <span>Open Transporter</span>
                            <ExternalLink className="w-3 h-3 text-slate-500" />
                          </Link>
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

      {/* ======================================================== */}
      {/* TAB 6: BUSINESS AUDIT TRAIL                              */}
      {/* ======================================================== */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          {/* Audit Trail Filters */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 no-print">
            <div className="flex flex-wrap items-center gap-3">
              {/* Staff Filter */}
              <div className="flex items-center space-x-1.5 text-xs">
                <Users className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-500 font-semibold">Staff:</span>
                <select
                  value={auditUserFilter}
                  onChange={(e) => setAuditUserFilter(e.target.value)}
                  className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 bg-slate-50 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="ALL">All Staff & Admins</option>
                  {auditData.usersList?.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.role})
                    </option>
                  ))}
                </select>
              </div>

              {/* Action Type Filter */}
              <div className="flex items-center space-x-1.5 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-500 font-semibold">Action Type:</span>
                <select
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-800 bg-slate-50 font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="ALL">All Business Actions</option>
                  {auditData.actionTypes?.map((act) => (
                    <option key={act} value={act}>
                      {act}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <span className="text-xs text-slate-500 font-medium">
              Showing {auditData.logs.length} of {auditData.totalCount} audit logs
            </span>
          </div>

          {/* Audit Logs Table */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Staff Member</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Entity / Target</th>
                    <th className="py-3 px-4 text-right">Financial Impact (₹)</th>
                    <th className="py-3 px-4">Description & Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditData.logs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400">
                        No audit events recorded for this selection.
                      </td>
                    </tr>
                  ) : (
                    auditData.logs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50 transition">
                        <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString('en-IN', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-slate-900">{log.userFullName}</div>
                          <span
                            className={`text-[9px] px-1.5 py-0.2 rounded font-semibold uppercase ${
                              log.userRole === 'ADMIN'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {log.userRole}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-slate-800 bg-slate-100 px-2 py-0.5 rounded text-[11px]">
                            {log.actionType}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-700">
                          {log.entityName || log.entityType || '-'}
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-slate-900">
                          {log.amount !== null && log.amount !== undefined ? (
                            `₹${Number(log.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                          ) : (
                            <span className="text-slate-300 font-normal">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate" title={log.description}>
                          {log.description}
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

      {/* ======================================================== */}
      {/* MODAL 1: DAY INVOICES DRILL-DOWN                         */}
      {/* ======================================================== */}
      {selectedDayDate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center space-x-2">
                <Receipt className="w-5 h-5 text-sky-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  Invoices Generated on {selectedDayDate}
                </h3>
              </div>
              <button
                onClick={() => setSelectedDayDate(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto flex-1">
              {loadingDayInvoices ? (
                <div className="py-16 text-center text-slate-500">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-sky-600" />
                  <p className="text-xs">Loading daily invoices...</p>
                </div>
              ) : selectedDayInvoices.length === 0 ? (
                <div className="py-12 text-center text-slate-400">No invoices found for this date.</div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-600 font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Invoice #</th>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Place</th>
                      <th className="py-2.5 px-3">Payment Mode</th>
                      <th className="py-2.5 px-3 text-center">Items Count</th>
                      <th className="py-2.5 px-3 text-right">Billed Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedDayInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-sky-700">{inv.invoiceNumber}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{inv.customerName}</td>
                        <td className="py-2.5 px-3 text-slate-500">{inv.customerPlace}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              inv.paymentType === 'CASH'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {inv.paymentType}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-bold text-slate-600">{inv.itemsCount}</td>
                        <td className="py-2.5 px-3 text-right font-black text-slate-900">
                          ₹{Number(inv.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center text-xs">
              <span className="text-slate-500">
                Total Bills: <span className="font-bold text-slate-800">{selectedDayInvoices.length}</span>
              </span>
              <button
                onClick={() => setSelectedDayDate(null)}
                className="bg-slate-800 hover:bg-slate-900 text-white font-semibold px-4 py-1.5 rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: ITEM INWARDS DRILL-DOWN                         */}
      {/* ======================================================== */}
      {selectedItemForDetails && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden border border-slate-200">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-emerald-50">
              <div className="flex items-center space-x-2">
                <Package className="w-5 h-5 text-emerald-700" />
                <div>
                  <h3 className="font-bold text-emerald-950 text-base">
                    {selectedItemForDetails.itemName}
                  </h3>
                  <p className="text-xs text-emerald-700">
                    SKU: {selectedItemForDetails.sku} | Inward shipments & purchase costs
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedItemForDetails(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-emerald-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 overflow-y-auto flex-1">
              {loadingItemDetails ? (
                <div className="py-16 text-center text-slate-500">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-600" />
                  <p className="text-xs">Loading inward consignments...</p>
                </div>
              ) : itemInwardDetails.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  No inward records found for this product.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-600 font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Entered Qty</th>
                      <th className="py-2.5 px-3 text-right">Base Qty</th>
                      <th className="py-2.5 px-3 text-right">Unit Rate (₹)</th>
                      <th className="py-2.5 px-3 text-right">Total Cost (₹)</th>
                      <th className="py-2.5 px-3">Supplier / Vendor</th>
                      <th className="py-2.5 px-3">Transporter</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {itemInwardDetails.map((det) => (
                      <tr key={det.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
                          {new Date(det.date).toLocaleDateString('en-IN', {
                            year: 'numeric',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          {det.enteredQty} {det.enteredUnitName}
                        </td>
                        <td className="py-2.5 px-3 text-right text-slate-700 font-bold">{det.baseQty}</td>
                        <td className="py-2.5 px-3 text-right text-slate-600">
                          ₹{Number(det.costPrice || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-emerald-800">
                          ₹{Number(det.totalCost).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{det.vendorName || '-'}</td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {det.transporterName || '-'}
                          {det.transporterAmount ? (
                            <span className="text-[10px] text-amber-700 block">
                              Fare: ₹{Number(det.transporterAmount).toLocaleString('en-IN')}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-slate-50 border-t border-slate-200 flex justify-between items-center text-xs">
              <span className="text-slate-500">
                Total Consignments: <span className="font-bold text-slate-800">{itemInwardDetails.length}</span>
              </span>
              <button
                onClick={() => setSelectedItemForDetails(null)}
                className="bg-slate-800 hover:bg-slate-900 text-white font-semibold px-4 py-1.5 rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
