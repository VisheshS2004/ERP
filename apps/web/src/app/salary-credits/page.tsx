'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import {
  BadgeDollarSign,
  Plus,
  CheckCircle2,
  Clock,
  Calendar,
  Filter,
  X,
  Building2,
  Users,
  UserCheck,
  AlertTriangle,
  Search,
  Check,
  ChevronRight,
  ChevronDown,
  Trash2,
  Edit2,
  RefreshCw,
  ArrowRight,
  TrendingDown,
  Sparkles,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { notifyTransactionSaved } from '../../components/ui/TransactionNotification';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function SalaryCreditsPage() {
  const { isAdmin, isReadOnlyAdmin, canAccessAdmin, loading: authLoading } = useAuth();
  const router = useRouter();

  // Active Tab: 'ledger' | 'companies' | 'summary'
  const [activeTab, setActiveTab] = useState<'ledger' | 'companies' | 'summary'>('ledger');

  // Core Data
  const [salaries, setSalaries] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('');

  // Filters for Monthly Ledger
  const [filterSearch, setFilterSearch] = useState('');
  const [filterCompany, setFilterCompany] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState(new Date().getFullYear().toString());
  const [filterStatus, setFilterStatus] = useState(''); // '' | 'credited' | 'pending' | 'overdue'

  // Modals
  const [showAddCompanyModal, setShowAddCompanyModal] = useState(false);
  const [newCompany, setNewCompany] = useState({ name: '', contactPerson: '', notes: '' });

  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [newEmployee, setNewEmployee] = useState({
    companyId: '',
    name: '',
    designation: '',
    monthlySalary: '',
  });

  const [showEditEmployeeModal, setShowEditEmployeeModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<any>(null);

  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generateParams, setGenerateParams] = useState({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    companyId: '',
  });

  const [showSettleModal, setShowSettleModal] = useState(false);
  const [settleTarget, setSettleTarget] = useState<any>(null); // single record or company bulk
  const [settleForm, setSettleForm] = useState({
    creditedDate: new Date().toISOString().split('T')[0],
    remarks: 'Salary received via bank transfer',
  });

  const [showAddCustomSalaryModal, setShowAddCustomSalaryModal] = useState(false);
  const [customSalary, setCustomSalary] = useState({
    companyId: '',
    companyName: '',
    employeeName: '',
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    salaryAmount: '',
    isCredited: false,
    remarks: '',
  });

  const [actionLoading, setActionLoading] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!authLoading && !canAccessAdmin) {
      router.push('/');
      return;
    }
    if (canAccessAdmin) {
      loadAllData();
    }
  }, [authLoading, canAccessAdmin]);

  async function loadAllData() {
    try {
      setLoading(true);
      const [salData, compData, empData] = await Promise.all([
        api.salary.getSalaries(),
        api.salary.getCompanies(),
        api.salary.getEmployees(),
      ]);
      setSalaries(salData || []);
      setCompanies(compData || []);
      setEmployees(empData || []);
    } catch (err) {
      console.error('Failed to load salary data:', err);
    } finally {
      setLoading(false);
    }
  }

  function showNotification(type: 'success' | 'error', text: string) {
    setFeedbackMsg({ type, text });
    if (type === 'success') {
      notifyTransactionSaved('Salary Record Saved', text);
    }
    setTimeout(() => setFeedbackMsg(null), 5000);
  }

  // --- Handlers: Company ---
  const handleCreateCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompany.name.trim()) return;
    try {
      setActionLoading(true);
      await api.salary.createCompany(newCompany);
      showNotification('success', `Company "${newCompany.name}" added successfully.`);
      setNewCompany({ name: '', contactPerson: '', notes: '' });
      setShowAddCompanyModal(false);
      await loadAllData();
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to add company');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteCompany = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove "${name}" and all its assigned employees?`)) return;
    try {
      setActionLoading(true);
      await api.salary.deleteCompany(id);
      showNotification('success', `Company "${name}" removed.`);
      await loadAllData();
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to remove company');
    } finally {
      setActionLoading(false);
    }
  };

  // --- Handlers: Employee ---
  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmployee.companyId || !newEmployee.name.trim() || !newEmployee.monthlySalary) return;
    try {
      setActionLoading(true);
      await api.salary.createEmployee({
        companyId: newEmployee.companyId,
        name: newEmployee.name.trim(),
        designation: newEmployee.designation.trim() || undefined,
        monthlySalary: Number(newEmployee.monthlySalary),
      });
      showNotification('success', `Employee "${newEmployee.name}" added.`);
      setNewEmployee({ companyId: '', name: '', designation: '', monthlySalary: '' });
      setShowAddEmployeeModal(false);
      await loadAllData();
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to add employee');
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    try {
      setActionLoading(true);
      await api.salary.updateEmployee(editingEmployee.id, {
        name: editingEmployee.name,
        designation: editingEmployee.designation,
        monthlySalary: Number(editingEmployee.monthlySalary),
        isActive: editingEmployee.isActive,
      });
      showNotification('success', `Employee "${editingEmployee.name}" updated.`);
      setShowEditEmployeeModal(false);
      setEditingEmployee(null);
      await loadAllData();
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to update employee');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteEmployee = async (id: string, name: string) => {
    if (!confirm(`Remove employee "${name}"? Existing salary history will be preserved.`)) return;
    try {
      setActionLoading(true);
      await api.salary.deleteEmployee(id);
      showNotification('success', `Employee "${name}" removed.`);
      await loadAllData();
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to delete employee');
    } finally {
      setActionLoading(false);
    }
  };

  // --- Handlers: Monthly Dues Generation ---
  const handleGenerateDues = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setActionLoading(true);
      const res = await api.salary.generateDues({
        month: Number(generateParams.month),
        year: Number(generateParams.year),
        companyId: generateParams.companyId || undefined,
      });
      showNotification(
        'success',
        `Generated ${res.generatedCount} monthly salary dues for ${MONTH_NAMES[generateParams.month - 1]} ${generateParams.year} (${res.skippedCount} already existed).`
      );
      setShowGenerateModal(false);
      await loadAllData();
      setActiveTab('ledger');
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to generate monthly dues');
    } finally {
      setActionLoading(false);
    }
  };

  // --- Handlers: Settle / Mark Received ---
  const handleSettleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    try {
      setActionLoading(true);
      if (settleTarget.type === 'single') {
        await api.salary.updateStatus(settleTarget.record.id, {
          isCredited: true,
          creditedDate: settleForm.creditedDate,
          remarks: settleForm.remarks,
        });
        showNotification('success', `Marked salary for "${settleTarget.record.employeeName}" as received.`);
      } else if (settleTarget.type === 'bulk') {
        const res = await api.salary.settleDues({
          companyId: settleTarget.companyId,
          companyName: settleTarget.companyName,
          month: settleTarget.month,
          year: settleTarget.year,
          creditedDate: settleForm.creditedDate,
          remarks: settleForm.remarks,
        });
        showNotification('success', `Settled ${res.settledCount} salary records from "${settleTarget.companyName}".`);
      }
      setShowSettleModal(false);
      setSettleTarget(null);
      await loadAllData();
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to record salary credit');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleStatus = async (record: any) => {
    if (!record.isCredited) {
      // Open settle modal to capture date and remarks
      setSettleTarget({ type: 'single', record });
      setSettleForm({
        creditedDate: new Date().toISOString().split('T')[0],
        remarks: 'Salary received from company',
      });
      setShowSettleModal(true);
    } else {
      // Undo back to pending
      if (!confirm(`Revert salary for "${record.employeeName}" to pending?`)) return;
      try {
        setActionLoading(true);
        await api.salary.updateStatus(record.id, {
          isCredited: false,
          creditedDate: undefined,
          remarks: record.remarks || '',
        });
        showNotification('success', `Reverted to pending.`);
        await loadAllData();
      } catch (err: any) {
        showNotification('error', err.message || 'Failed to update status');
      } finally {
        setActionLoading(false);
      }
    }
  };

  // --- Handlers: Custom Ad-Hoc Salary ---
  const handleCreateCustomSalary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSalary.employeeName || !customSalary.companyName || !customSalary.salaryAmount) return;
    try {
      setActionLoading(true);
      await api.salary.createSalary({
        employeeName: customSalary.employeeName.trim(),
        companyName: customSalary.companyName.trim(),
        companyId: customSalary.companyId || undefined,
        month: Number(customSalary.month),
        year: Number(customSalary.year),
        salaryAmount: Number(customSalary.salaryAmount),
        isCredited: customSalary.isCredited,
        remarks: customSalary.remarks || undefined,
      });
      showNotification('success', 'Custom salary entry recorded.');
      setShowAddCustomSalaryModal(false);
      setCustomSalary({
        companyId: '',
        companyName: '',
        employeeName: '',
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
        salaryAmount: '',
        isCredited: false,
        remarks: '',
      });
      await loadAllData();
    } catch (err: any) {
      showNotification('error', err.message || 'Failed to add custom salary');
    } finally {
      setActionLoading(false);
    }
  };

  // --- Calculations for Metrics & Aging ---
  const totalPendingAmount = salaries
    .filter((s) => !s.isCredited)
    .reduce((sum, s) => sum + Number(s.salaryAmount), 0);

  const overdueRecords = salaries.filter((s) => !s.isCredited && s.isOverdue);
  const totalOverdueAmount = overdueRecords.reduce((sum, s) => sum + Number(s.salaryAmount), 0);

  const totalCreditedAmount = salaries
    .filter((s) => s.isCredited)
    .reduce((sum, s) => sum + Number(s.salaryAmount), 0);

  // Filtered Salaries for Ledger View
  const filteredSalaries = salaries.filter((s) => {
    if (filterCompany && s.companyId !== filterCompany && s.companyName !== filterCompany) return false;
    if (filterMonth && Number(s.month) !== Number(filterMonth)) return false;
    if (filterYear && Number(s.year) !== Number(filterYear)) return false;
    if (filterStatus === 'credited' && !s.isCredited) return false;
    if (filterStatus === 'pending' && s.isCredited) return false;
    if (filterStatus === 'overdue' && (s.isCredited || !s.isOverdue)) return false;
    if (filterSearch) {
      const q = filterSearch.toLowerCase().trim();
      const matchEmp = s.employeeName?.toLowerCase().includes(q);
      const matchComp = s.companyName?.toLowerCase().includes(q);
      if (!matchEmp && !matchComp) return false;
    }
    return true;
  });

  if (!canAccessAdmin) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {feedbackMsg && (
        <div
          className={`p-4 rounded-xl text-sm font-medium border flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-2 duration-200 ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
              : 'bg-rose-50 text-rose-900 border-rose-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            {feedbackMsg.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600" />
            )}
            <span>{feedbackMsg.text}</span>
          </div>
          <button onClick={() => setFeedbackMsg(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center font-bold shadow-sm">
              <BadgeDollarSign className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Salary Credit & Manpower Dues</h1>
              <p className="text-xs text-slate-500">
                Track contract companies, staff rosters, and monitor monthly salary collections with overdue alerts.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowAddEmployeeModal(true)}
            className="flex items-center space-x-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2.5 rounded-lg transition shadow-sm"
          >
            <Users className="w-4 h-4 text-sky-600" />
            <span>Add Employee</span>
          </button>

          <button
            onClick={() => setShowAddCompanyModal(true)}
            className="flex items-center space-x-1.5 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-semibold px-3.5 py-2.5 rounded-lg transition shadow-sm"
          >
            <Building2 className="w-4 h-4 text-sky-600" />
            <span>Add Company</span>
          </button>
        </div>
      </div>

      {/* KPI & Overdue Alert Banner */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Pending from Companies</p>
          <p className="text-2xl font-black text-slate-900 mt-1">₹ {totalPendingAmount.toLocaleString('en-IN')}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {salaries.filter((s) => !s.isCredited).length} unpaid employee months
          </p>
        </div>

        <div
          className={`rounded-xl p-4 shadow-sm border ${
            overdueRecords.length > 0
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">Delayed & Overdue (&gt;1 Month)</p>
            {overdueRecords.length > 0 && <AlertTriangle className="w-4 h-4 text-rose-600 animate-pulse" />}
          </div>
          <p className="text-2xl font-black text-rose-700 mt-1">₹ {totalOverdueAmount.toLocaleString('en-IN')}</p>
          <p className="text-[11px] text-rose-600 mt-0.5">
            {overdueRecords.length} salaries waiting over a month!
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Received / Settled</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">₹ {totalCreditedAmount.toLocaleString('en-IN')}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {salaries.filter((s) => s.isCredited).length} successfully credited records
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Contract Companies & Staff</p>
          <p className="text-2xl font-black text-slate-900 mt-1">
            {companies.length} <span className="text-sm font-normal text-slate-500">Companies</span> / {employees.length}{' '}
            <span className="text-sm font-normal text-slate-500">Staff</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Committed: ₹ {employees.reduce((sum, e) => sum + (e.isActive ? Number(e.monthlySalary) : 0), 0).toLocaleString('en-IN')} / mo
          </p>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="border-b border-slate-200 flex items-center space-x-6 text-sm">
        <button
          onClick={() => setActiveTab('ledger')}
          className={`pb-3 font-semibold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'ledger'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Monthly Tracking & Overdue Ledger</span>
          {overdueRecords.length > 0 && (
            <span className="bg-rose-100 text-rose-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
              {overdueRecords.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('companies')}
          className={`pb-3 font-semibold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'companies'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Companies & Staff Roster</span>
          <span className="bg-slate-100 text-slate-600 text-[10px] font-bold px-1.5 py-0.5 rounded-full">
            {companies.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('summary')}
          className={`pb-3 font-semibold transition border-b-2 flex items-center space-x-2 ${
            activeTab === 'summary'
              ? 'border-sky-600 text-sky-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingDown className="w-4 h-4" />
          <span>Company Aging & Bulk Settlement</span>
        </button>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: MONTHLY TRACKING & OVERDUE LEDGER                  */}
      {/* ========================================================= */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              {/* Search input */}
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  placeholder="Search employee or company..."
                  value={filterSearch}
                  onChange={(e) => setFilterSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg text-slate-800 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                />
              </div>

              {/* Company dropdown filter */}
              <select
                value={filterCompany}
                onChange={(e) => setFilterCompany(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-800 bg-slate-50"
              >
                <option value="">All Companies</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              {/* Month */}
              <select
                value={filterMonth}
                onChange={(e) => setFilterMonth(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-800 bg-slate-50"
              >
                <option value="">All Months</option>
                {MONTH_NAMES.map((m, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    {m}
                  </option>
                ))}
              </select>

              {/* Year */}
              <input
                type="number"
                placeholder="Year"
                value={filterYear}
                onChange={(e) => setFilterYear(e.target.value)}
                className="w-20 px-2 py-1.5 border border-slate-300 rounded-lg text-slate-800 bg-slate-50"
              />

              {/* Status */}
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-slate-800 bg-slate-50 font-medium"
              >
                <option value="">All Statuses</option>
                <option value="overdue">🚨 Delayed / Overdue Only</option>
                <option value="pending">⏳ Pending Collection</option>
                <option value="credited">✅ Received / Credited</option>
              </select>

              {(filterSearch || filterCompany || filterMonth || filterStatus) && (
                <button
                  onClick={() => {
                    setFilterSearch('');
                    setFilterCompany('');
                    setFilterMonth('');
                    setFilterStatus('');
                  }}
                  className="text-sky-600 hover:text-sky-800 underline font-medium"
                >
                  Reset
                </button>
              )}
            </div>

            <div className="text-slate-500 font-medium shrink-0">
              Showing <span className="font-bold text-slate-800">{filteredSalaries.length}</span> records
            </div>
          </div>

          {/* Table */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-sm text-slate-500">Loading monthly salary credits...</div>
            ) : filteredSalaries.length === 0 ? (
              <div className="p-12 text-center">
                <p className="text-slate-600 font-medium text-base">No salary records match your filter criteria.</p>
                <p className="text-xs text-slate-400 mt-1">
                  Adjust your filters or click "Reset" to clear filters.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                      <th className="py-3 px-4 font-semibold">Employee & Company</th>
                      <th className="py-3 px-4 font-semibold">Billing Month</th>
                      <th className="py-3 px-4 font-semibold text-right">Salary Due</th>
                      <th className="py-3 px-4 font-semibold text-center">Receipt Status</th>
                      <th className="py-3 px-4 font-semibold">Overdue / Aging</th>
                      <th className="py-3 px-4 font-semibold">Payment Date & Remarks</th>
                      <th className="py-3 px-4 font-semibold text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredSalaries.map((s) => {
                      const isOverdue = !s.isCredited && s.isOverdue;
                      const monthsOverdue = s.monthsOverdue || 0;

                      return (
                        <tr
                          key={s.id}
                          className={`hover:bg-slate-50 transition ${
                            isOverdue ? 'bg-rose-50/40' : ''
                          }`}
                        >
                          {/* Employee & Company */}
                          <td className="py-3.5 px-4">
                            <p className="font-bold text-slate-900 flex items-center space-x-1.5">
                              <span>{s.employeeName}</span>
                            </p>
                            <p className="text-xs text-slate-500 flex items-center space-x-1 mt-0.5">
                              <Building2 className="w-3 h-3 text-slate-400" />
                              <span className="font-medium text-slate-700">{s.companyName}</span>
                            </p>
                          </td>

                          {/* Month / Year */}
                          <td className="py-3.5 px-4 text-slate-800 font-medium">
                            {MONTH_NAMES[s.month - 1]} {s.year}
                          </td>

                          {/* Salary Amount */}
                          <td className="py-3.5 px-4 text-right font-black text-slate-900">
                            ₹ {Number(s.salaryAmount).toLocaleString('en-IN')}
                          </td>

                          {/* Status */}
                          <td className="py-3.5 px-4 text-center">
                            {s.isCredited ? (
                              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Received</span>
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                                  isOverdue
                                    ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                                }`}
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>Pending from Co.</span>
                              </span>
                            )}
                          </td>

                          {/* Overdue / Aging Indicator */}
                          <td className="py-3.5 px-4">
                            {s.isCredited ? (
                              <span className="text-xs text-slate-400">Settled</span>
                            ) : isOverdue ? (
                              <span className="inline-flex items-center space-x-1 font-bold text-xs text-rose-700 bg-rose-100/80 px-2 py-0.5 rounded">
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                                <span>
                                  Delayed {monthsOverdue} month{monthsOverdue > 1 ? 's' : ''}!
                                </span>
                              </span>
                            ) : (
                              <span className="text-xs text-slate-500 font-medium">Current Month Due</span>
                            )}
                          </td>

                          {/* Remarks */}
                          <td className="py-3.5 px-4 text-xs text-slate-600">
                            {s.creditedDate && (
                              <p className="font-semibold text-slate-800">
                                Recv: {new Date(s.creditedDate).toLocaleDateString('en-IN')}
                              </p>
                            )}
                            <p className="text-slate-500 italic mt-0.5">{s.remarks || '—'}</p>
                          </td>

                          {/* Action Button */}
                          <td className="py-3.5 px-4 text-center">
                            {s.isCredited ? (
                              <button
                                onClick={() => handleToggleStatus(s)}
                                className="text-xs font-medium text-slate-400 hover:text-rose-600 underline"
                              >
                                Undo
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleStatus(s)}
                                className="inline-flex items-center space-x-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm transition"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Mark Received</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: COMPANIES & STAFF ROSTER                          */}
      {/* ========================================================= */}
      {activeTab === 'companies' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-600 font-medium">
              Manage client companies and employees assigned to each company on their agreed monthly salaries.
            </p>
            <button
              onClick={() => setShowAddCompanyModal(true)}
              className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Company</span>
            </button>
          </div>

          {companies.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
              <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-700 font-bold text-base">No client companies added yet.</p>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Add the companies you supply staff/manpower to, then add employees under each company with their specific salary.
              </p>
              <button
                onClick={() => setShowAddCompanyModal(true)}
                className="mt-4 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition"
              >
                Add First Company
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {companies.map((comp) => {
                const compEmployees = employees.filter((e) => e.companyId === comp.id);
                const isExpanded = selectedCompanyId === comp.id;

                return (
                  <div key={comp.id} className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
                    {/* Company Header Row */}
                    <div
                      onClick={() => setSelectedCompanyId(isExpanded ? '' : comp.id)}
                      className="p-4 cursor-pointer hover:bg-slate-50/80 transition flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100"
                    >
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center font-bold">
                          <Building2 className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <h3 className="font-bold text-slate-900 text-base">{comp.name}</h3>
                            {comp.overdueCount > 0 && (
                              <span className="inline-flex items-center space-x-1 text-[11px] font-bold bg-rose-100 text-rose-800 px-2 py-0.5 rounded-full">
                                <AlertTriangle className="w-3 h-3 text-rose-600" />
                                <span>{comp.overdueCount} Overdue</span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {comp.contactPerson ? `Contact: ${comp.contactPerson} • ` : ''}
                            {comp.notes ? `Note: ${comp.notes}` : 'No notes'}
                          </p>
                        </div>
                      </div>

                      {/* Summary Metrics */}
                      <div className="flex items-center space-x-6 text-xs text-right">
                        <div>
                          <p className="text-slate-400 font-semibold uppercase text-[10px]">Staff Roster</p>
                          <p className="font-bold text-slate-800 text-sm mt-0.5">
                            {compEmployees.length} Employee{compEmployees.length !== 1 ? 's' : ''}
                          </p>
                        </div>

                        <div>
                          <p className="text-slate-400 font-semibold uppercase text-[10px]">Monthly Salary</p>
                          <p className="font-black text-slate-900 text-sm mt-0.5">
                            ₹ {Number(comp.totalMonthlySalary || 0).toLocaleString('en-IN')}
                          </p>
                        </div>

                        <div>
                          <p className="text-slate-400 font-semibold uppercase text-[10px]">Pending to Collect</p>
                          <p
                            className={`font-black text-sm mt-0.5 ${
                              Number(comp.totalPendingDues || 0) > 0 ? 'text-rose-600' : 'text-emerald-600'
                            }`}
                          >
                            ₹ {Number(comp.totalPendingDues || 0).toLocaleString('en-IN')}
                          </p>
                        </div>

                        <div className="flex items-center space-x-2 pl-2 border-l border-slate-200">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setNewEmployee({
                                companyId: comp.id,
                                name: '',
                                designation: '',
                                monthlySalary: '',
                              });
                              setShowAddEmployeeModal(true);
                            }}
                            className="bg-sky-50 text-sky-700 hover:bg-sky-100 font-bold px-2.5 py-1.5 rounded text-xs transition flex items-center space-x-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Staff</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteCompany(comp.id, comp.name);
                            }}
                            title="Remove Company"
                            className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-slate-100 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>

                          {isExpanded ? (
                            <ChevronDown className="w-5 h-5 text-slate-400" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Expandable Staff Roster */}
                    {isExpanded && (
                      <div className="bg-slate-50/60 p-4 border-t border-slate-100">
                        <div className="flex items-center justify-between mb-3">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center space-x-1.5">
                            <Users className="w-4 h-4 text-sky-600" />
                            <span>Staff Working for {comp.name}</span>
                          </h4>
                          <button
                            onClick={() => {
                              setGenerateParams({
                                month: new Date().getMonth() + 1,
                                year: new Date().getFullYear(),
                                companyId: comp.id,
                              });
                              setShowGenerateModal(true);
                            }}
                            className="text-xs font-semibold text-sky-700 hover:text-sky-900 bg-sky-100/80 px-2.5 py-1 rounded-md transition"
                          >
                            Generate Dues for this Company
                          </button>
                        </div>

                        {compEmployees.length === 0 ? (
                          <div className="p-6 text-center text-xs text-slate-400 bg-white rounded-lg border border-dashed border-slate-200">
                            No employees currently assigned to this company. Click "Add Staff" to register workers and their monthly salaries.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {compEmployees.map((emp) => (
                              <div
                                key={emp.id}
                                className="bg-white border border-slate-200 rounded-lg p-3 shadow-2xs flex items-center justify-between"
                              >
                                <div>
                                  <p className="font-bold text-slate-900 text-sm">{emp.name}</p>
                                  <p className="text-xs text-slate-500">
                                    {emp.designation || 'Staff'} •{' '}
                                    <span className={emp.isActive ? 'text-emerald-600 font-semibold' : 'text-slate-400'}>
                                      {emp.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                  </p>
                                  <p className="text-xs font-extrabold text-sky-800 mt-1">
                                    Salary: ₹ {Number(emp.monthlySalary).toLocaleString('en-IN')} / mo
                                  </p>
                                </div>

                                <div className="flex items-center space-x-1">
                                  <button
                                    onClick={() => {
                                      setEditingEmployee(emp);
                                      setShowEditEmployeeModal(true);
                                    }}
                                    className="p-1.5 text-slate-400 hover:text-sky-600 rounded hover:bg-slate-100"
                                    title="Edit employee"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded hover:bg-slate-100"
                                    title="Delete employee"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 3: COMPANY AGING & BULK SETTLEMENT                    */}
      {/* ========================================================= */}
      {activeTab === 'summary' && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600 font-medium">
            Overview of pending salary dues by company. When a client company pays for a billing cycle (even after several months delay), you can settle the entire month in 1-click.
          </p>

          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <th className="py-3 px-4 font-semibold">Company Name</th>
                    <th className="py-3 px-4 font-semibold text-center">Active Staff</th>
                    <th className="py-3 px-4 font-semibold text-right">Monthly Payroll Rate</th>
                    <th className="py-3 px-4 font-semibold text-right">Total Outstanding Pending</th>
                    <th className="py-3 px-4 font-semibold">Pending Billing Cycles</th>
                    <th className="py-3 px-4 font-semibold text-center">Quick Settle Month</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companies.map((comp) => {
                    const compSalaries = salaries.filter(
                      (s) => (s.companyId === comp.id || s.companyName === comp.name) && !s.isCredited
                    );
                    // Group unpaid by month/year
                    const pendingCyclesMap: { [key: string]: { month: number; year: number; amount: number; count: number; isOverdue: boolean } } = {};
                    compSalaries.forEach((s) => {
                      const key = `${s.year}-${s.month}`;
                      if (!pendingCyclesMap[key]) {
                        pendingCyclesMap[key] = {
                          month: s.month,
                          year: s.year,
                          amount: 0,
                          count: 0,
                          isOverdue: s.isOverdue || false,
                        };
                      }
                      pendingCyclesMap[key].amount += Number(s.salaryAmount);
                      pendingCyclesMap[key].count++;
                    });
                    const pendingCycles = Object.values(pendingCyclesMap);

                    return (
                      <tr key={comp.id} className="hover:bg-slate-50 transition">
                        <td className="py-4 px-4">
                          <p className="font-bold text-slate-900 text-base">{comp.name}</p>
                          <p className="text-xs text-slate-500">{comp.contactPerson || 'Direct Company Account'}</p>
                        </td>

                        <td className="py-4 px-4 text-center font-bold text-slate-700">
                          {comp.activeEmployeesCount || 0}
                        </td>

                        <td className="py-4 px-4 text-right font-semibold text-slate-800">
                          ₹ {Number(comp.totalMonthlySalary || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-4 px-4 text-right font-black text-rose-600 text-base">
                          ₹ {Number(comp.totalPendingDues || 0).toLocaleString('en-IN')}
                        </td>

                        <td className="py-4 px-4">
                          {pendingCycles.length === 0 ? (
                            <span className="inline-flex items-center space-x-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>All Salaries Received!</span>
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {pendingCycles.map((cycle) => (
                                <span
                                  key={`${cycle.year}-${cycle.month}`}
                                  className={`inline-flex items-center space-x-1 text-xs px-2 py-0.5 rounded font-bold ${
                                    cycle.isOverdue
                                      ? 'bg-rose-100 text-rose-800 border border-rose-200'
                                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                                  }`}
                                >
                                  <span>
                                    {MONTH_NAMES[cycle.month - 1].slice(0, 3)} {cycle.year}: ₹{' '}
                                    {cycle.amount.toLocaleString('en-IN')}
                                  </span>
                                </span>
                              ))}
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-4 text-center">
                          {pendingCycles.length > 0 ? (
                            <button
                              onClick={() => {
                                const oldestCycle = pendingCycles[0];
                                setSettleTarget({
                                  type: 'bulk',
                                  companyId: comp.id,
                                  companyName: comp.name,
                                  month: oldestCycle.month,
                                  year: oldestCycle.year,
                                  amount: oldestCycle.amount,
                                });
                                setSettleForm({
                                  creditedDate: new Date().toISOString().split('T')[0],
                                  remarks: `Received payment from ${comp.name} for ${MONTH_NAMES[oldestCycle.month - 1]} ${oldestCycle.year}`,
                                });
                                setShowSettleModal(true);
                              }}
                              className="bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs px-3 py-1.5 rounded-lg shadow-sm transition inline-flex items-center space-x-1"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Settle Month Dues</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">Up to date</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ADD COMPANY                                        */}
      {/* ========================================================= */}
      {showAddCompanyModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <Building2 className="w-5 h-5 text-sky-600" />
                <span>Add Contract Company</span>
              </h3>
              <button
                onClick={() => setShowAddCompanyModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCompany} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Logistics, Tata Steels"
                  value={newCompany.name}
                  onChange={(e) => setNewCompany({ ...newCompany, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Contact Person
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mr. Sharma (HR Head)"
                  value={newCompany.contactPerson}
                  onChange={(e) => setNewCompany({ ...newCompany, contactPerson: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Notes / Terms
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Monthly salary payout by 7th of next month"
                  value={newCompany.notes}
                  onChange={(e) => setNewCompany({ ...newCompany, notes: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddCompanyModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Add Company'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: ADD EMPLOYEE TO COMPANY                            */}
      {/* ========================================================= */}
      {showAddEmployeeModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <Users className="w-5 h-5 text-sky-600" />
                <span>Add Employee to Company</span>
              </h3>
              <button
                onClick={() => setShowAddEmployeeModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEmployee} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Contract Company <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={newEmployee.companyId}
                  onChange={(e) => setNewEmployee({ ...newEmployee, companyId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">-- Select Target Company --</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Employee Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar"
                  value={newEmployee.name}
                  onChange={(e) => setNewEmployee({ ...newEmployee, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Designation / Role
                </label>
                <input
                  type="text"
                  placeholder="e.g. Senior Driver, Dispatcher, Helper"
                  value={newEmployee.designation}
                  onChange={(e) => setNewEmployee({ ...newEmployee, designation: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Agreed Specific Monthly Salary (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  placeholder="e.g. 25000"
                  value={newEmployee.monthlySalary}
                  onChange={(e) => setNewEmployee({ ...newEmployee, monthlySalary: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-slate-900 focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddEmployeeModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Add Employee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: EDIT EMPLOYEE                                      */}
      {/* ========================================================= */}
      {showEditEmployeeModal && editingEmployee && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <Edit2 className="w-5 h-5 text-sky-600" />
                <span>Edit Employee & Salary</span>
              </h3>
              <button
                onClick={() => setShowEditEmployeeModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateEmployee} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Company Name
                </label>
                <input
                  type="text"
                  disabled
                  value={editingEmployee.companyName}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm bg-slate-100 text-slate-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Employee Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editingEmployee.name}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Designation / Role
                </label>
                <input
                  type="text"
                  value={editingEmployee.designation || ''}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, designation: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Monthly Salary Rate (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  value={editingEmployee.monthlySalary}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, monthlySalary: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-slate-900 focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="isActiveCheck"
                  checked={editingEmployee.isActive}
                  onChange={(e) => setEditingEmployee({ ...editingEmployee, isActive: e.target.checked })}
                  className="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500"
                />
                <label htmlFor="isActiveCheck" className="text-sm text-slate-700 font-medium cursor-pointer">
                  Active Employee (eligible for monthly dues generation)
                </label>
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditEmployeeModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {actionLoading ? 'Updating...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: GENERATE MONTHLY DUES                              */}
      {/* ========================================================= */}
      {showGenerateModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <Sparkles className="w-5 h-5 text-sky-600" />
                <span>Generate Monthly Salary Dues</span>
              </h3>
              <button
                onClick={() => setShowGenerateModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4 bg-sky-50 border border-sky-100 rounded-lg p-3">
              This will automatically create pending salary receivables for each active employee under the selected company (or all companies) at their agreed monthly salary rate.
            </p>

            <form onSubmit={handleGenerateDues} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Target Company
                </label>
                <select
                  value={generateParams.companyId}
                  onChange={(e) => setGenerateParams({ ...generateParams, companyId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">-- All Companies ({companies.length} Companies) --</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Month
                  </label>
                  <select
                    value={generateParams.month}
                    onChange={(e) => setGenerateParams({ ...generateParams, month: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
                  >
                    {MONTH_NAMES.map((m, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Year
                  </label>
                  <input
                    type="number"
                    required
                    value={generateParams.year}
                    onChange={(e) => setGenerateParams({ ...generateParams, year: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {actionLoading ? 'Generating...' : 'Generate Dues Now'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: SETTLE / MARK SALARY RECEIVED                      */}
      {/* ========================================================= */}
      {showSettleModal && settleTarget && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <span>
                  {settleTarget.type === 'bulk' ? 'Settle Company Month Dues' : 'Mark Salary as Received'}
                </span>
              </h3>
              <button
                onClick={() => {
                  setShowSettleModal(false);
                  setSettleTarget(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-3 text-xs text-emerald-950 mb-4">
              {settleTarget.type === 'single' ? (
                <div>
                  <p className="font-bold">{settleTarget.record.employeeName}</p>
                  <p className="text-emerald-800">
                    Company: {settleTarget.record.companyName} • Month:{' '}
                    {MONTH_NAMES[settleTarget.record.month - 1]} {settleTarget.record.year}
                  </p>
                  <p className="font-black text-sm text-emerald-900 mt-1">
                    Amount: ₹ {Number(settleTarget.record.salaryAmount).toLocaleString('en-IN')}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="font-bold">{settleTarget.companyName}</p>
                  <p className="text-emerald-800">
                    Billing Cycle: {MONTH_NAMES[settleTarget.month - 1]} {settleTarget.year}
                  </p>
                  <p className="font-black text-sm text-emerald-900 mt-1">
                    Total Settle Amount: ₹ {Number(settleTarget.amount).toLocaleString('en-IN')}
                  </p>
                </div>
              )}
            </div>

            <form onSubmit={handleSettleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Receipt / Credit Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={settleForm.creditedDate}
                  onChange={(e) => setSettleForm({ ...settleForm, creditedDate: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Remarks / Payment Ref #
                </label>
                <input
                  type="text"
                  placeholder="e.g. Received via NEFT / Cheque #10294"
                  value={settleForm.remarks}
                  onChange={(e) => setSettleForm({ ...settleForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowSettleModal(false);
                    setSettleTarget(null);
                  }}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {actionLoading ? 'Recording...' : 'Confirm Received'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CUSTOM AD-HOC SALARY ENTRY                         */}
      {/* ========================================================= */}
      {showAddCustomSalaryModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center space-x-2">
                <Plus className="w-5 h-5 text-sky-600" />
                <span>Add Custom Salary Entry</span>
              </h3>
              <button
                onClick={() => setShowAddCustomSalaryModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomSalary} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Contract Company <span className="text-rose-500">*</span>
                </label>
                <select
                  value={customSalary.companyId}
                  onChange={(e) => {
                    const comp = companies.find((c) => c.id === e.target.value);
                    setCustomSalary({
                      ...customSalary,
                      companyId: e.target.value,
                      companyName: comp ? comp.name : '',
                    });
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
                >
                  <option value="">-- Choose Existing Company or type below --</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {!customSalary.companyId && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Or Type Company Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Acme Corp"
                    value={customSalary.companyName}
                    onChange={(e) => setCustomSalary({ ...customSalary, companyName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Employee Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Rahul Verma"
                  value={customSalary.employeeName}
                  onChange={(e) => setCustomSalary({ ...customSalary, employeeName: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Month
                  </label>
                  <select
                    value={customSalary.month}
                    onChange={(e) => setCustomSalary({ ...customSalary, month: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-sky-500"
                  >
                    {MONTH_NAMES.map((m, idx) => (
                      <option key={idx + 1} value={idx + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                    Year
                  </label>
                  <input
                    type="number"
                    required
                    value={customSalary.year}
                    onChange={(e) => setCustomSalary({ ...customSalary, year: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Salary Amount (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="0"
                  step="any"
                  placeholder="e.g. 22000"
                  value={customSalary.salaryAmount}
                  onChange={(e) => setCustomSalary({ ...customSalary, salaryAmount: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-bold text-slate-900 focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Remarks / Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mid-month joinee or special allowance"
                  value={customSalary.remarks}
                  onChange={(e) => setCustomSalary({ ...customSalary, remarks: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddCustomSalaryModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Add Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
