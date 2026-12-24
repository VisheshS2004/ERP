'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import {
  Package,
  Receipt,
  Users,
  Building2,
  TrendingUp,
  ShoppingCart,
  DollarSign,
  Wallet,
  ArrowUpRight,
  ArrowDownRight,
  Calendar,
  Filter,
  Clock,
  RefreshCw,
  Award,
  AlertCircle,
  Truck,
  ShieldCheck,
  Printer,
  UserCheck,
  FileText,
  CheckCircle2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

type DatePreset = 'all' | 'today' | 'this_week' | 'this_month' | 'last_month' | 'this_year' | 'custom';

// Helper to format date strings YYYY-MM-DD
const formatDateForInput = (d: Date) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAdmin, isReadOnlyAdmin, canAccessAdmin } = useAuth();

  // Redirect staff employees away from dashboard to billing
  useEffect(() => {
    if (user && !canAccessAdmin) {
      router.replace('/billing');
    }
  }, [user, canAccessAdmin, router]);

  // Date Filter State
  const [datePreset, setDatePreset] = useState<DatePreset>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Dashboard Metrics State
  const [metrics, setMetrics] = useState<any>({
    sales: { totalSale: 0, cashSale: 0, onAccountSale: 0, invoicesCount: 0 },
    profit: { totalProfit: 0, profitMargin: 0, totalSale: 0, totalCOGS: 0 },
    purchase: { totalPurchase: 0, inwardCount: 0, totalFreight: 0 },
    customerDue: { totalCustomerDue: 0, paymentsReceivedInPeriod: 0, newCreditSalesInPeriod: 0 },
    salaryDue: { totalSalaryDue: 0, salaryReceivedInPeriod: 0 },
    companyBalance: { companyBalance: 0, netCashFlow: 0, cashInflow: 0, cashOutflow: 0, totalTransporterPayable: 0 },
    topProfitableItems: [],
  });

  const [recentInvoices, setRecentInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Employee Daily Activity Report State
  const [activityData, setActivityData] = useState<{
    summary: {
      totalActions: number;
      totalBilled: number;
      invoiceCount: number;
      totalPaymentsCollected: number;
      stockInwardsCount: number;
    };
    employees: Array<{ id: string; fullName: string; username: string; role: string }>;
    logs: any[];
  }>({
    summary: {
      totalActions: 0,
      totalBilled: 0,
      invoiceCount: 0,
      totalPaymentsCollected: 0,
      stockInwardsCount: 0,
    },
    employees: [],
    logs: [],
  });
  const [selectedStaffId, setSelectedStaffId] = useState<string>('ALL');
  const [activityDatePreset, setActivityDatePreset] = useState<'all' | 'today' | 'yesterday' | 'this_week' | 'custom'>('all');
  const [activityStartDate, setActivityStartDate] = useState<string>('');
  const [activityEndDate, setActivityEndDate] = useState<string>('');
  const [showActivityModal, setShowActivityModal] = useState(false);

  const handlePresetSelect = (preset: DatePreset) => {
    setDatePreset(preset);
    const now = new Date();

    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
    } else if (preset === 'today') {
      const todayStr = formatDateForInput(now);
      setStartDate(todayStr);
      setEndDate(todayStr);
    } else if (preset === 'this_week') {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      const monday = new Date(now);
      monday.setDate(diff);
      setStartDate(formatDateForInput(monday));
      setEndDate(formatDateForInput(now));
    } else if (preset === 'this_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      setStartDate(formatDateForInput(firstDay));
      setEndDate(formatDateForInput(now));
    } else if (preset === 'last_month') {
      const firstDayPrev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastDayPrev = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(formatDateForInput(firstDayPrev));
      setEndDate(formatDateForInput(lastDayPrev));
    } else if (preset === 'this_year') {
      const firstDayYear = new Date(now.getFullYear(), 0, 1);
      setStartDate(formatDateForInput(firstDayYear));
      setEndDate(formatDateForInput(now));
    }
  };

  const loadDashboard = useCallback(async () => {
    if (!canAccessAdmin) return;
    try {
      setLoading(true);
      const [dashMetrics, invoices] = await Promise.all([
        api.billing.getBusinessDashboard({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
        api.billing.getInvoices({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        }),
      ]);

      let actReport: any = null;
      try {
        actReport = await api.billing.getEmployeeActivity({
          startDate: activityStartDate || undefined,
          endDate: activityEndDate || undefined,
          userId: selectedStaffId !== 'ALL' ? selectedStaffId : undefined,
        });
      } catch (errAct) {
        console.error('Failed to load employee activity:', errAct);
      }

      setMetrics(dashMetrics);
      setRecentInvoices(invoices?.slice(0, 6) || []);
      setActivityData({
        summary: actReport?.summary || {
          totalActions: 0,
          totalBilled: 0,
          invoiceCount: 0,
          totalPaymentsCollected: 0,
          stockInwardsCount: 0,
        },
        employees: actReport?.employees || actReport?.staffList || [],
        logs: actReport?.logs || [],
      });
    } catch (err) {
      console.error('Failed to load business dashboard:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [canAccessAdmin, startDate, endDate, activityStartDate, activityEndDate, selectedStaffId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadDashboard();
  };

  const staffMembers = activityData?.employees || (activityData as any)?.staffList || [];
  const activityLogs = activityData?.logs || [];
  const activitySummary = activityData?.summary || {
    totalActions: 0,
    totalBilled: 0,
    invoiceCount: 0,
    totalPaymentsCollected: 0,
    stockInwardsCount: 0,
  };

  // Group activity logs by date (newest date first)
  const groupedActivityLogs = useMemo(() => {
    const groups: { [dateStr: string]: { dateStr: string; displayDate: string; isToday: boolean; isYesterday: boolean; logs: any[]; totalAmount: number; totalBilled: number; totalCollected: number } } = {};
    const todayStr = formatDateForInput(new Date());
    const yest = new Date();
    yest.setDate(yest.getDate() - 1);
    const yesterdayStr = formatDateForInput(yest);

    for (const log of activityLogs) {
      const d = new Date(log.createdAt);
      const dateKey = formatDateForInput(d);
      if (!groups[dateKey]) {
        const isToday = dateKey === todayStr;
        const isYesterday = dateKey === yesterdayStr;
        const displayDate = d.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
        groups[dateKey] = {
          dateStr: dateKey,
          displayDate,
          isToday,
          isYesterday,
          logs: [],
          totalAmount: 0,
          totalBilled: 0,
          totalCollected: 0,
        };
      }
      groups[dateKey].logs.push(log);
      const amt = Number(log.amount || 0);
      groups[dateKey].totalAmount += amt;
      if (log.actionType === 'CREATE_INVOICE' || log.actionType === 'INVOICE_GENERATED') {
        groups[dateKey].totalBilled += amt;
      } else if (log.actionType === 'CUSTOMER_PAYMENT' || log.actionType === 'RECORD_PAYMENT') {
        groups[dateKey].totalCollected += amt;
      }
    }

    return Object.keys(groups)
      .sort((a, b) => b.localeCompare(a))
      .map((k) => groups[k]);
  }, [activityLogs]);

  const getActionBadge = (actionType: string) => {
    switch (actionType) {
      case 'CREATE_INVOICE':
      case 'INVOICE_GENERATED':
        return { label: 'Invoice Billed', bg: 'bg-emerald-100 text-emerald-800 border-emerald-300' };
      case 'CUSTOMER_PAYMENT':
      case 'RECORD_PAYMENT':
        return { label: 'Payment In', bg: 'bg-blue-100 text-blue-800 border-blue-300' };
      case 'CUSTOMER_TRANSACTION':
        return { label: 'Customer Tx', bg: 'bg-indigo-100 text-indigo-800 border-indigo-300' };
      case 'CUSTOMER_SETTLEMENT':
        return { label: 'Settlement', bg: 'bg-purple-100 text-purple-800 border-purple-300' };
      case 'STOCK_INWARD':
        return { label: 'Stock Inward', bg: 'bg-amber-100 text-amber-800 border-amber-300' };
      case 'VENDOR_PAYMENT':
        return { label: 'Vendor Payout', bg: 'bg-rose-100 text-rose-800 border-rose-300' };
      case 'VENDOR_TRANSACTION':
        return { label: 'Vendor Tx', bg: 'bg-cyan-100 text-cyan-800 border-cyan-300' };
      case 'VENDOR_SETTLEMENT':
        return { label: 'Vendor Settle', bg: 'bg-teal-100 text-teal-800 border-teal-300' };
      case 'EDIT_TRANSACTION':
        return { label: 'Tx Edited', bg: 'bg-amber-100 text-amber-900 border-amber-300' };
      case 'EDIT_INVOICE':
        return { label: 'Invoice Edited', bg: 'bg-orange-100 text-orange-900 border-orange-300' };
      default:
        return { label: actionType, bg: 'bg-slate-100 text-slate-800 border-slate-300' };
    }
  };

  if (!canAccessAdmin) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3 text-slate-500">
        <div className="w-8 h-8 border-4 border-sky-600 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-sm font-medium">Redirecting to Billing & Invoices...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Top Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">Business Executive Dashboard</h1>
            <span className="bg-sky-100 text-sky-800 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              Executive Suite
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Real-time business performance, profit margins, sales breakdown, salary dues, and company balance.
          </p>
        </div>

        {/* Quick Action Shortcuts */}
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/billing"
            className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-sm"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Generate Bill</span>
          </Link>
          <Link
            href="/inventory"
            className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-sm"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Inward Stock</span>
          </Link>
          <Link
            href="/salary-credits"
            className="flex items-center space-x-1.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold px-4 py-2 rounded-lg transition shadow-sm"
          >
            <Building2 className="w-3.5 h-3.5 text-indigo-600" />
            <span>Salary Dues</span>
          </Link>
        </div>
      </div>

      {/* Date Range Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Preset Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1 mr-2">
              <Calendar className="w-3.5 h-3.5" />
              <span>Date Filter:</span>
            </span>
            {(
              [
                { id: 'all', label: 'All Time' },
                { id: 'today', label: 'Today' },
                { id: 'this_week', label: 'This Week' },
                { id: 'this_month', label: 'This Month' },
                { id: 'last_month', label: 'Last Month' },
                { id: 'this_year', label: 'This Year' },
                { id: 'custom', label: 'Custom' },
              ] as { id: DatePreset; label: string }[]
            ).map((p) => (
              <button
                key={p.id}
                onClick={() => handlePresetSelect(p.id)}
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

          {/* Custom Date Pickers & Refresh */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-1.5">
              <span className="text-xs font-semibold text-slate-500">From</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setDatePreset('custom');
                  setStartDate(e.target.value);
                }}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="text-xs font-semibold text-slate-500">To</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setDatePreset('custom');
                  setEndDate(e.target.value);
                }}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <button
              onClick={handleRefresh}
              title="Refresh Metrics"
              disabled={loading || refreshing}
              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-sky-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* Active Filter Scope Indicator */}
        {(startDate || endDate) && (
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing business figures from{' '}
              <strong className="text-slate-800 font-semibold">{startDate || 'Genesis'}</strong> to{' '}
              <strong className="text-slate-800 font-semibold">{endDate || 'Now'}</strong>
            </span>
            <button
              onClick={() => handlePresetSelect('all')}
              className="text-sky-600 hover:text-sky-800 font-medium underline"
            >
              Reset to All Time
            </button>
          </div>
        )}
      </div>

      {/* 6 Core Business Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* CARD 1: PROFIT */}
        <div className="bg-gradient-to-br from-emerald-50 via-white to-white border border-emerald-200/80 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Net Profit</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline space-x-2">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                ₹ {Number(metrics.profit.totalProfit).toLocaleString('en-IN')}
              </span>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  metrics.profit.profitMargin >= 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-red-100 text-red-800'
                }`}
              >
                {metrics.profit.profitMargin}% Margin
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-500 flex items-center justify-between pt-2 border-t border-emerald-100">
              <span>Revenue: ₹{Number(metrics.profit.totalSale).toLocaleString('en-IN')}</span>
              <span className="text-slate-400">Fixed Cost: ₹{Number(metrics.profit.totalCOGS).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* CARD 2: PURCHASE */}
        <div className="bg-gradient-to-br from-indigo-50 via-white to-white border border-indigo-200/80 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-800">Total Purchases</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <ShoppingCart className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline space-x-2">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                ₹ {Number(metrics.purchase.totalPurchase).toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-semibold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full">
                {metrics.purchase.inwardCount} Inwards
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-500 flex items-center justify-between pt-2 border-t border-indigo-100">
              <span>Freight Liability: ₹{Number(metrics.purchase.totalFreight).toLocaleString('en-IN')}</span>
              <Link href="/inventory" className="text-indigo-600 font-semibold hover:underline">
                Inward Stock &rarr;
              </Link>
            </div>
          </div>
        </div>

        {/* CARD 3: SALE */}
        <div className="bg-gradient-to-br from-sky-50 via-white to-white border border-sky-200/80 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-800">Total Sales</span>
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-sm">
              <Receipt className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline space-x-2">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                ₹ {Number(metrics.sales.totalSale).toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-semibold text-sky-700 bg-sky-100 px-2 py-0.5 rounded-full">
                {metrics.sales.invoicesCount} Invoices
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-500 flex items-center justify-between pt-2 border-t border-sky-100">
              <span className="text-emerald-700 font-medium">
                Cash: ₹{Number(metrics.sales.cashSale).toLocaleString('en-IN')}
              </span>
              <span className="text-amber-700 font-medium">
                Credit: ₹{Number(metrics.sales.onAccountSale).toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* CARD 4: COMPANY BALANCE */}
        <div className="bg-gradient-to-br from-teal-50 via-white to-white border border-teal-200/80 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-800">Company Balance</span>
            <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
              <Wallet className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline space-x-2">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                ₹ {Number(metrics.companyBalance.companyBalance).toLocaleString('en-IN')}
              </span>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  metrics.companyBalance.netCashFlow >= 0
                    ? 'bg-teal-100 text-teal-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                Flow: ₹{Number(metrics.companyBalance.netCashFlow).toLocaleString('en-IN')}
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-500 flex items-center justify-between pt-2 border-t border-teal-100">
              <span className="text-emerald-600">In: ₹{Number(metrics.companyBalance.cashInflow).toLocaleString('en-IN')}</span>
              <span className="text-rose-600">Out: ₹{Number(metrics.companyBalance.cashOutflow).toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>

        {/* CARD 5: SALARY DUE */}
        <div className="bg-gradient-to-br from-purple-50 via-white to-white border border-purple-200/80 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-800">Salary Due</span>
            <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-sm">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline space-x-2">
              <span className="text-3xl font-extrabold text-purple-900 tracking-tight">
                ₹ {Number(metrics.salaryDue.totalSalaryDue).toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-semibold text-purple-700 bg-purple-100 px-2 py-0.5 rounded-full">
                Receivable
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-500 flex items-center justify-between pt-2 border-t border-purple-100">
              <span>Collected in Period: ₹{Number(metrics.salaryDue.salaryReceivedInPeriod).toLocaleString('en-IN')}</span>
              <Link href="/salary-credits" className="text-purple-600 font-semibold hover:underline">
                Track Salaries &rarr;
              </Link>
            </div>
          </div>
        </div>

        {/* CARD 6: CUSTOMER DUE */}
        <div className="bg-gradient-to-br from-rose-50 via-white to-white border border-rose-200/80 rounded-2xl p-5 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-800">Customer Due</span>
            <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shadow-sm">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline space-x-2">
              <span className="text-3xl font-extrabold text-slate-900 tracking-tight">
                ₹ {Number(metrics.customerDue.totalCustomerDue).toLocaleString('en-IN')}
              </span>
              <span className="text-xs font-semibold text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full">
                Ledger Debt
              </span>
            </div>
            <div className="mt-2 text-xs text-slate-500 flex items-center justify-between pt-2 border-t border-rose-100">
              <span>Paid in Period: ₹{Number(metrics.customerDue.paymentsReceivedInPeriod).toLocaleString('en-IN')}</span>
              <Link href="/customers" className="text-rose-600 font-semibold hover:underline">
                Customer Ledger &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Admin Advanced Analysis: Top Profitable Products */}
      {canAccessAdmin && metrics.topProfitableItems && metrics.topProfitableItems.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/50">
            <div className="flex items-center space-x-2">
              <Award className="w-5 h-5 text-amber-500" />
              <div>
                <h2 className="font-bold text-slate-900 text-sm">Top Profitable Products (In Selected Period)</h2>
                <p className="text-xs text-slate-500">
                  Gross profit calculated using fixed purchase cost price vs actual dynamic sale price.
                </p>
              </div>
            </div>
            <Link href="/inventory" className="text-xs font-semibold text-sky-600 hover:text-sky-700">
              Manage Products &rarr;
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">SKU / Product</th>
                  <th className="py-3 px-4 font-semibold text-right">Units Sold</th>
                  <th className="py-3 px-4 font-semibold text-right">Revenue</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Profit</th>
                  <th className="py-3 px-4 font-semibold text-right">Margin %</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {metrics.topProfitableItems.map((item: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4 font-medium text-slate-900">{item.name}</td>
                    <td className="py-3 px-4 text-right text-slate-600 font-mono text-xs">{item.unitsSold}</td>
                    <td className="py-3 px-4 text-right text-slate-700 font-mono text-xs font-semibold">
                      ₹ {Number(item.revenue).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs font-bold text-emerald-600">
                      ₹ {Number(item.profit).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        {item.margin}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION: Employee Daily Action & Audit Report */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-sky-50/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-sky-600/10 border border-sky-200 flex items-center justify-center text-sky-700 shadow-xs">
              <UserCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="font-bold text-slate-900 text-base">Employee Daily Activity & Audit Report</h2>
                <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 border border-sky-200">
                  Live Audit Trail
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Track and review daily actions performed by employees — POS bills generated, cash & credit collected, inwards, and settlements.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            {/* Quick Date Presets */}
            <div className="flex items-center bg-slate-100 p-1 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  const today = formatDateForInput(new Date());
                  setActivityDatePreset('today');
                  setActivityStartDate(today);
                  setActivityEndDate(today);
                }}
                className={`px-2.5 py-1 rounded transition ${
                  activityDatePreset === 'today'
                    ? 'bg-white text-sky-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Today
              </button>

              <button
                type="button"
                onClick={() => {
                  const y = new Date();
                  y.setDate(y.getDate() - 1);
                  const yStr = formatDateForInput(y);
                  setActivityDatePreset('yesterday');
                  setActivityStartDate(yStr);
                  setActivityEndDate(yStr);
                }}
                className={`px-2.5 py-1 rounded transition ${
                  activityDatePreset === 'yesterday'
                    ? 'bg-white text-sky-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Yesterday
              </button>

              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const day = now.getDay();
                  const diff = now.getDate() - day + (day === 0 ? -6 : 1);
                  const monday = new Date(now);
                  monday.setDate(diff);
                  setActivityDatePreset('this_week');
                  setActivityStartDate(formatDateForInput(monday));
                  setActivityEndDate(formatDateForInput(now));
                }}
                className={`px-2.5 py-1 rounded transition ${
                  activityDatePreset === 'this_week'
                    ? 'bg-white text-sky-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                This Week
              </button>

              <button
                type="button"
                onClick={() => {
                  setActivityDatePreset('all');
                  setActivityStartDate('');
                  setActivityEndDate('');
                }}
                className={`px-2.5 py-1 rounded transition ${
                  activityDatePreset === 'all'
                    ? 'bg-white text-sky-800 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All
              </button>
            </div>

            {/* Custom Date Pickers */}
            <div className="flex items-center space-x-1.5 bg-white border border-slate-300 rounded-lg px-2.5 py-1 text-xs shadow-xs">
              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="date"
                value={activityStartDate}
                onChange={(e) => {
                  setActivityDatePreset('custom');
                  setActivityStartDate(e.target.value);
                  if (!activityEndDate) setActivityEndDate(e.target.value);
                }}
                className="bg-transparent text-slate-700 text-xs focus:outline-none"
              />
              <span className="text-slate-400 text-xs">to</span>
              <input
                type="date"
                value={activityEndDate}
                onChange={(e) => {
                  setActivityDatePreset('custom');
                  setActivityEndDate(e.target.value);
                }}
                className="bg-transparent text-slate-700 text-xs focus:outline-none"
              />
            </div>

            {/* Employee Filter */}
            <div className="flex items-center space-x-1.5 bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs shadow-xs">
              <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <select
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                className="bg-transparent font-medium text-slate-700 focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Staff Members</option>
                {staffMembers.map((emp: any) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.fullName} ({emp.role === 'READ_ONLY_ADMIN' ? 'Read-Only Admin' : 'Staff'})
                  </option>
                ))}
              </select>
            </div>

            {/* Print / Export Report Button */}
            <button
              onClick={() => setShowActivityModal(true)}
              className="flex items-center space-x-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition shadow-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Audit Sheet</span>
            </button>
          </div>
        </div>

        {/* 4 Summary KPI Cards for Employee Activity */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 p-5 bg-slate-50/50 border-b border-slate-200">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Total Staff Actions</span>
              <div className="w-7 h-7 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-bold text-slate-900 mt-2 font-mono">
              {activitySummary.totalActions.toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Logged in selected period</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Total Billed by Staff</span>
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-bold text-emerald-600 mt-2 font-mono">
              ₹ {activitySummary.totalBilled.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{activitySummary.invoiceCount} invoices generated</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Payments Collected</span>
              <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Wallet className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-bold text-blue-600 mt-2 font-mono">
              ₹ {activitySummary.totalPaymentsCollected.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Cash / bank credits received</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Stock Inwards Done</span>
              <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                <Package className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xl font-bold text-amber-600 mt-2 font-mono">
              {(activitySummary.stockInwardsCount ?? (activitySummary as any).inwardCount ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">Inward batches verified</p>
          </div>
        </div>

        {/* Activity Logs Table */}
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading employee activity records...</div>
        ) : activityLogs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 space-y-1">
            <p className="font-semibold text-slate-700">No employee actions logged for the selected filter & period.</p>
            <p className="text-xs text-slate-400">
              When employees generate invoices, collect payments, inward stock, or record ledger transactions, details appear here in real-time.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Timestamp</th>
                  <th className="py-3 px-4 font-semibold">Employee / Operator</th>
                  <th className="py-3 px-4 font-semibold">Action</th>
                  <th className="py-3 px-4 font-semibold">Activity Description</th>
                  <th className="py-3 px-4 font-semibold text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groupedActivityLogs.map((group) => (
                  <React.Fragment key={group.dateStr}>
                    {/* Date Section Header */}
                    <tr className="bg-slate-100/90 border-y border-slate-300 font-bold text-xs text-slate-800">
                      <td colSpan={5} className="py-2 px-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center space-x-2">
                            <Calendar className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            <span className="font-bold text-slate-900">{group.displayDate}</span>
                            {group.isToday && (
                              <span className="bg-emerald-100 text-emerald-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-emerald-300">
                                TODAY
                              </span>
                            )}
                            {group.isYesterday && (
                              <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full border border-amber-300">
                                YESTERDAY
                              </span>
                            )}
                            <span className="text-slate-500 font-medium text-[11px]">
                              ({group.logs.length} actions)
                            </span>
                          </div>
                          <div className="flex items-center space-x-3 text-[11px] font-mono">
                            {group.totalBilled > 0 && (
                              <span className="text-emerald-700">
                                Billed: <strong>₹{group.totalBilled.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                              </span>
                            )}
                            {group.totalCollected > 0 && (
                              <span className="text-blue-700">
                                Collected: <strong>₹{group.totalCollected.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>

                    {/* Actions for this date */}
                    {group.logs.map((log: any) => {
                      const badge = getActionBadge(log.actionType);
                      const isReadOnlyUser = log.userRole === 'READ_ONLY_ADMIN';
                      return (
                        <tr key={log.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-2.5 px-4 text-xs font-mono text-slate-500 whitespace-nowrap">
                            <div className="font-semibold text-slate-700">
                              {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                second: '2-digit',
                                hour12: true,
                              })}
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-semibold text-slate-900 text-xs">
                              {log.userFullName || log.username}
                            </div>
                            <div className="flex items-center space-x-1 mt-0.5">
                              <span className="font-mono text-[10px] text-slate-400">@{log.username}</span>
                              <span
                                className={`text-[9px] px-1.5 py-0.2 rounded font-semibold uppercase tracking-wider ${
                                  isReadOnlyUser
                                    ? 'bg-purple-100 text-purple-800'
                                    : log.userRole === 'ADMIN'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-sky-100 text-sky-800'
                                }`}
                              >
                                {isReadOnlyUser ? 'Read-Only Admin' : log.userRole === 'ADMIN' ? 'Admin' : 'Staff'}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-4">
                            <span
                              className={`text-xs px-2.5 py-0.5 rounded-md font-semibold border inline-block ${badge.bg}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 text-xs max-w-md">
                            <p className="font-medium text-slate-800">{log.description}</p>
                            {log.entityName && log.entityName !== log.description && (
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                Target: <span className="font-semibold text-slate-600">{log.entityName}</span>
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold whitespace-nowrap">
                            {log.amount !== null && log.amount !== undefined ? (
                              <span className={Number(log.amount) > 0 ? 'text-slate-900 font-bold' : 'text-slate-500'}>
                                ₹ {Number(log.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Invoices Table */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-slate-500" />
            <h2 className="font-bold text-slate-900 text-sm">Recent Invoices Generated</h2>
          </div>
          <Link href="/billing" className="text-xs font-semibold text-sky-600 hover:text-sky-700">
            View All Invoices &rarr;
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading metrics and invoices...</div>
        ) : recentInvoices.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No invoices found in the selected date range. Create a new bill!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Invoice #</th>
                  <th className="py-3 px-4 font-semibold">Customer</th>
                  <th className="py-3 px-4 font-semibold">Payment Mode</th>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold text-right">Total Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-4 font-medium text-sky-600">{inv.invoiceNumber}</td>
                    <td className="py-3 px-4 text-slate-800">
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
                    <td className="py-3 px-4 text-slate-500 text-xs">
                      {new Date(inv.date).toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-4 text-right font-bold text-slate-900">
                      ₹ {Number(inv.totalAmount).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL: Printable Daily Audit Sheet */}
      {showActivityModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50 no-print">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5 text-sky-600" />
                <h3 className="font-bold text-slate-900 text-base">Print Employee Daily Activity Report</h3>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Now</span>
                </button>
                <button
                  onClick={() => setShowActivityModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-200 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Content Body */}
            <div className="p-8 overflow-y-auto space-y-6">
              <div className="border-b-2 border-slate-900 pb-4 flex justify-between items-start">
                <div>
                  <h1 className="text-2xl font-black text-slate-900 tracking-tight">EMPLOYEE DAILY ACTIVITY REPORT</h1>
                  <p className="text-xs text-slate-500 mt-1">Audit trail of actions, sales billing, inwards, and financial transactions.</p>
                </div>
                <div className="text-right text-xs text-slate-600">
                  <p className="font-semibold text-slate-800">
                    Period: {activityStartDate ? `${activityStartDate} to ${activityEndDate || 'Today'}` : 'All Recorded History'}
                  </p>
                  <p>
                    Staff Filter:{' '}
                    <span className="font-bold">
                      {selectedStaffId === 'ALL'
                        ? 'All Staff Members'
                        : staffMembers.find((e: any) => e.id === selectedStaffId)?.fullName || selectedStaffId}
                    </span>
                  </p>
                  <p className="text-slate-400 text-[11px] mt-0.5">
                    Generated on {new Date().toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              {/* Summary KPIs Box */}
              <div className="grid grid-cols-4 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Actions</p>
                  <p className="text-xl font-bold text-slate-900 mt-1">{activitySummary.totalActions}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Total Billed</p>
                  <p className="text-xl font-bold text-emerald-600 mt-1">
                    ₹{activitySummary.totalBilled.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Collected</p>
                  <p className="text-xl font-bold text-blue-600 mt-1">
                    ₹{activitySummary.totalPaymentsCollected.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-slate-500">Inwards</p>
                  <p className="text-xl font-bold text-amber-600 mt-1">
                    {(activitySummary.stockInwardsCount ?? (activitySummary as any).inwardCount ?? 0).toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Items Table */}
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b-2 border-slate-300 bg-slate-100 text-slate-700 uppercase font-semibold">
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Description</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {groupedActivityLogs.map((group) => (
                    <React.Fragment key={group.dateStr}>
                      <tr className="bg-slate-100 font-bold border-y border-slate-300">
                        <td colSpan={5} className="py-2 px-3 text-slate-900">
                          <div className="flex justify-between items-center">
                            <span>{group.displayDate} {group.isToday ? '(Today)' : group.isYesterday ? '(Yesterday)' : ''} — {group.logs.length} Actions</span>
                            <span className="font-mono text-[11px]">
                              {group.totalBilled > 0 && `Billed: ₹${group.totalBilled.toLocaleString('en-IN', { minimumFractionDigits: 2 })}  `}
                              {group.totalCollected > 0 && `• Collected: ₹${group.totalCollected.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`}
                            </span>
                          </div>
                        </td>
                      </tr>
                      {group.logs.map((log: any) => (
                        <tr key={log.id}>
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleTimeString('en-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: true,
                            })}
                          </td>
                          <td className="py-2 px-3 font-semibold text-slate-800">
                            {log.userFullName || log.username}
                          </td>
                          <td className="py-2 px-3">
                            <span className="font-semibold text-slate-700">{getActionBadge(log.actionType).label}</span>
                          </td>
                          <td className="py-2 px-3 text-slate-700">{log.description}</td>
                          <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                            {log.amount !== null && log.amount !== undefined ? (
                              `₹ ${Number(log.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                            ) : (
                              '—'
                            )}
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>

              <div className="pt-6 border-t border-slate-200 flex justify-between text-xs text-slate-400">
                <p>Confidential ERP Audit Document</p>
                <p>Page 1 of 1</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
