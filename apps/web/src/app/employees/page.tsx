'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../lib/api';
import ProfileCredentialsModal from '../../components/ui/ProfileCredentialsModal';
import {
  ShieldCheck,
  UserPlus,
  User,
  KeyRound,
  CheckCircle2,
  XCircle,
  X,
  AlertCircle,
  Edit,
  Loader2,
  Lock,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

export default function EmployeesPage() {
  const { user, isAdmin, isReadOnlyAdmin, canAccessAdmin, loading: authLoading } = useAuth();
  const router = useRouter();

  const [showAdminProfileModal, setShowAdminProfileModal] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal: Create Staff
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStaff, setNewStaff] = useState({
    username: '',
    password: '',
    fullName: '',
    role: 'EMPLOYEE' as 'EMPLOYEE' | 'READ_ONLY_ADMIN',
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Modal: Edit Staff (Username, Full Name, Role, Password, Status)
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingStaff, setEditingStaff] = useState<{
    id: string;
    username: string;
    fullName: string;
    role: 'EMPLOYEE' | 'READ_ONLY_ADMIN';
    isActive: boolean;
    newPassword: string;
  } | null>(null);
  const [editErrorMsg, setEditErrorMsg] = useState<string | null>(null);
  const [editSaving, setEditSaving] = useState(false);

  useEffect(() => {
    if (!authLoading && !canAccessAdmin) {
      router.push('/billing');
      return;
    }
    if (canAccessAdmin) {
      loadEmployees();
    }
  }, [authLoading, canAccessAdmin]);

  async function loadEmployees() {
    try {
      setLoading(true);
      const data = await api.auth.getEmployees();
      setEmployees(data);
    } catch (err) {
      console.error('Failed to load employees:', err);
    } finally {
      setLoading(false);
    }
  }

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      await api.auth.createEmployee(newStaff);
      setShowAddModal(false);
      setNewStaff({ username: '', password: '', fullName: '', role: 'EMPLOYEE' });
      loadEmployees();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create account');
    }
  };

  const openEditModal = (emp: any) => {
    setEditingStaff({
      id: emp.id,
      username: emp.username,
      fullName: emp.fullName,
      role: emp.role || 'EMPLOYEE',
      isActive: emp.isActive,
      newPassword: '',
    });
    setEditErrorMsg(null);
    setShowEditModal(true);
  };

  const handleSaveEditStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff) return;
    setEditErrorMsg(null);

    if (!editingStaff.username.trim() || editingStaff.username.trim().length < 3) {
      setEditErrorMsg('Username must be at least 3 characters long.');
      return;
    }

    if (editingStaff.newPassword && editingStaff.newPassword.length < 4) {
      setEditErrorMsg('New password must be at least 4 characters long.');
      return;
    }

    try {
      setEditSaving(true);
      const payload: any = {
        username: editingStaff.username.trim(),
        fullName: editingStaff.fullName.trim(),
        role: editingStaff.role,
        isActive: editingStaff.isActive,
      };
      if (editingStaff.newPassword) {
        payload.newPassword = editingStaff.newPassword;
      }

      await api.auth.updateEmployee(editingStaff.id, payload);
      setShowEditModal(false);
      setEditingStaff(null);
      loadEmployees();
    } catch (err: any) {
      setEditErrorMsg(err.message || 'Failed to update staff account');
    } finally {
      setEditSaving(false);
    }
  };

  const toggleActive = async (emp: any) => {
    if (isReadOnlyAdmin) {
      alert('Read-only admin accounts cannot modify staff statuses.');
      return;
    }
    try {
      await api.auth.updateEmployee(emp.id, { isActive: !emp.isActive });
      loadEmployees();
    } catch (err: any) {
      alert(err.message || 'Failed to update employee status');
    }
  };

  if (!canAccessAdmin) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-sky-600" />
            <span>Staff Account & Role Management</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage admin and staff login credentials, roles, and security credentials.
          </p>
        </div>

        {!isReadOnlyAdmin ? (
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center space-x-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold px-4 py-2 rounded-lg transition shadow-sm self-start md:self-auto cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add Staff User</span>
          </button>
        ) : (
          <div className="px-3 py-1.5 rounded-lg bg-purple-50 border border-purple-200 text-xs text-purple-700 font-medium">
            Read-Only Admin: User creation is disabled
          </div>
        )}
      </div>

      {/* Admin Profile & Login Credentials Card */}
      <div className="bg-gradient-to-r from-sky-50 via-indigo-50/60 to-white border border-sky-200 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-sky-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-sky-600/20 shrink-0">
            <ShieldCheck className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <div className="flex items-center space-x-2 flex-wrap">
              <h2 className="text-base font-bold text-slate-900 leading-tight">
                {user?.fullName}
              </h2>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                {isAdmin ? 'Full Administrator' : 'Read-Only Admin'}
              </span>
              <span className="text-[11px] font-semibold text-slate-500 bg-white/80 px-2 py-0.5 rounded border border-slate-200">
                You (Current Session)
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-1 flex items-center space-x-1">
              <span>Login Username:</span>
              <strong className="font-mono text-slate-900 bg-white/90 px-1.5 py-0.5 rounded border border-slate-200">
                @{user?.username}
              </strong>
            </p>
          </div>
        </div>

        <button
          onClick={() => setShowAdminProfileModal(true)}
          className="flex items-center space-x-2 px-4 py-2 text-xs font-bold text-sky-700 bg-white hover:bg-sky-50 border border-sky-300 rounded-xl shadow-xs hover:shadow transition cursor-pointer self-start sm:self-auto"
        >
          <KeyRound className="w-4 h-4 text-sky-600" />
          <span>Change My Username & Password</span>
        </button>
      </div>

      {/* Employees Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 text-sm">Staff & Sub-Administrator Accounts</h3>
          <span className="text-xs text-slate-500">{employees.length} Account(s)</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading staff accounts...</div>
        ) : employees.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No staff users added yet. Create accounts for your counter operators or read-only managers!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                  <th className="py-3 px-4 font-semibold">Full Name</th>
                  <th className="py-3 px-4 font-semibold">Login Username</th>
                  <th className="py-3 px-4 font-semibold">Role</th>
                  <th className="py-3 px-4 font-semibold text-center">Status</th>
                  <th className="py-3 px-4 font-semibold">Created Date</th>
                  <th className="py-3 px-4 font-semibold text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => {
                  const isReadOnlyUser = emp.role === 'READ_ONLY_ADMIN';
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50 transition">
                      <td className="py-3 px-4 font-bold text-slate-900 flex items-center space-x-2">
                        <User className={`w-4 h-4 ${isReadOnlyUser ? 'text-purple-500' : 'text-slate-400'}`} />
                        <span>{emp.fullName}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700 text-xs font-bold">@{emp.username}</td>
                      <td className="py-3 px-4">
                        {isReadOnlyUser ? (
                          <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-purple-100 text-purple-800 border border-purple-300">
                            Read-Only Admin
                          </span>
                        ) : (
                          <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold bg-sky-100 text-sky-800 border border-sky-300">
                            Staff Operator
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-bold inline-flex items-center space-x-1 ${
                            emp.isActive
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-rose-100 text-rose-800 border border-rose-300'
                          }`}
                        >
                          {emp.isActive ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Active</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3 text-rose-600" />
                              <span>Disabled</span>
                            </>
                          )}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 font-mono">
                        {new Date(emp.createdAt).toLocaleDateString('en-IN', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {!isReadOnlyAdmin ? (
                          <div className="flex items-center justify-center space-x-2">
                            <button
                              onClick={() => openEditModal(emp)}
                              className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-sky-200 text-sky-700 bg-sky-50 hover:bg-sky-100 transition flex items-center space-x-1 cursor-pointer"
                              title="Edit username, role, or reset password"
                            >
                              <KeyRound className="w-3.5 h-3.5 text-sky-600" />
                              <span>Edit / Password</span>
                            </button>

                            <button
                              onClick={() => toggleActive(emp)}
                              className={`text-xs font-semibold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                                emp.isActive
                                  ? 'border-rose-300 text-rose-700 hover:bg-rose-50'
                                  : 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {emp.isActive ? 'Deactivate' : 'Activate'}
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400 italic">Locked</span>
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

      {/* MODAL: Edit Staff User (Change username, password, role) */}
      {showEditModal && editingStaff && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden animate-in zoom-in-95">
            <div className="bg-gradient-to-r from-sky-600 to-indigo-600 px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <KeyRound className="w-5 h-5 text-white" />
                <h3 className="font-bold text-base">Edit Staff Credentials</h3>
              </div>
              <button
                onClick={() => setShowEditModal(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editErrorMsg && (
              <div className="mx-6 mt-4 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{editErrorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSaveEditStaff} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={editingStaff.fullName}
                  onChange={(e) => setEditingStaff({ ...editingStaff, fullName: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Login Username *
                </label>
                <input
                  type="text"
                  required
                  value={editingStaff.username}
                  onChange={(e) => setEditingStaff({ ...editingStaff, username: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm font-mono focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              {/* Role Selection */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                  Account Role *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingStaff({ ...editingStaff, role: 'EMPLOYEE' })}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      editingStaff.role === 'EMPLOYEE'
                        ? 'border-sky-500 bg-sky-50 text-sky-950 ring-2 ring-sky-500/20'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="font-bold text-xs text-sky-900">Staff Operator</div>
                    <p className="text-[10px] text-slate-500 mt-0.5">POS Billing & inwards</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingStaff({ ...editingStaff, role: 'READ_ONLY_ADMIN' })}
                    className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                      editingStaff.role === 'READ_ONLY_ADMIN'
                        ? 'border-purple-500 bg-purple-50 text-purple-950 ring-2 ring-purple-500/20'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="font-bold text-xs text-purple-900">Read-Only Admin</div>
                    <p className="text-[10px] text-slate-500 mt-0.5">Full view, read only</p>
                  </button>
                </div>
              </div>

              {/* Set New Password */}
              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Change Password <span className="font-normal text-slate-400 normal-case">(leave blank to keep unchanged)</span>
                </label>
                <input
                  type="password"
                  placeholder="Enter new password (optional)"
                  value={editingStaff.newPassword}
                  onChange={(e) => setEditingStaff({ ...editingStaff, newPassword: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              {/* Status toggle */}
              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="isActiveToggle"
                  checked={editingStaff.isActive}
                  onChange={(e) => setEditingStaff({ ...editingStaff, isActive: e.target.checked })}
                  className="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500"
                />
                <label htmlFor="isActiveToggle" className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Account is Active (can sign in)
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  disabled={editSaving}
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="flex items-center space-x-2 px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold shadow-md shadow-sky-600/20 transition disabled:opacity-50"
                >
                  {editSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>Save Changes</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Add Employee / Read-Only Admin */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="font-bold text-slate-900 text-lg">Create New Staff / Admin Account</h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center space-x-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleCreateEmployee} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Sunil Kumar"
                  value={newStaff.fullName}
                  onChange={(e) => setNewStaff({ ...newStaff, fullName: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Login Username *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., sunil"
                  value={newStaff.username}
                  onChange={(e) => setNewStaff({ ...newStaff, username: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Initial Password *
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={newStaff.password}
                  onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-sky-500 focus:outline-none"
                />
              </div>

              {/* Role Selection */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Account Role *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewStaff({ ...newStaff, role: 'EMPLOYEE' })}
                    className={`p-3 rounded-xl border text-left transition ${
                      newStaff.role === 'EMPLOYEE'
                        ? 'border-sky-500 bg-sky-50/70 text-sky-950 ring-2 ring-sky-500/20'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="font-semibold text-xs text-sky-900">Staff Operator</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">POS Billing & stock inward only</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setNewStaff({ ...newStaff, role: 'READ_ONLY_ADMIN' })}
                    className={`p-3 rounded-xl border text-left transition ${
                      newStaff.role === 'READ_ONLY_ADMIN'
                        ? 'border-purple-500 bg-purple-50/70 text-purple-950 ring-2 ring-purple-500/20'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700 bg-white'
                    }`}
                  >
                    <div className="font-semibold text-xs text-purple-900">Read-Only Admin</div>
                    <p className="text-[11px] text-slate-500 mt-0.5">View all dashboards & costs, cannot edit</p>
                  </button>
                </div>
              </div>

              {/* Permission description card */}
              {newStaff.role === 'READ_ONLY_ADMIN' ? (
                <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs text-purple-900 space-y-1">
                  <p className="font-bold flex items-center space-x-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
                    <span>Read-Only Administrator Privileges:</span>
                  </p>
                  <p>• Full visibility into Business Dashboard, Revenue, Profit & Loss</p>
                  <p>• Can view all Vendor, Transporter, Salary, and Customer ledgers</p>
                  <p>• Product purchase cost prices are completely unmasked</p>
                  <p className="font-semibold text-rose-700">• Strictly blocked from creating, editing, or deleting any records</p>
                </div>
              ) : (
                <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900 space-y-1">
                  <p className="font-bold flex items-center space-x-1">
                    <User className="w-3.5 h-3.5 text-sky-600" />
                    <span>Staff Operator Privileges:</span>
                  </p>
                  <p>• Can view & inward inventory (Product cost & margins are masked)</p>
                  <p>• Can generate cash and customer credit bills</p>
                  <p>• Cannot access Executive Dashboard, Transporters, or Salary panels</p>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-semibold shadow-sm transition"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Admin Profile Modal Fallback */}
      <ProfileCredentialsModal
        isOpen={showAdminProfileModal}
        onClose={() => setShowAdminProfileModal(false)}
      />
    </div>
  );
}
