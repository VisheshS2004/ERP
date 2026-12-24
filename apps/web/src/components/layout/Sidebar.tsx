'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Package,
  Receipt,
  Users,
  Truck,
  Store,
  Ticket,
  BadgeDollarSign,
  ShieldCheck,
  BarChart3,
  Cloud,
  CloudOff,
  RefreshCw,
  ArrowLeftRight,
  UserPlus,
} from 'lucide-react';
import { api } from '../../lib/api';

export default function Sidebar() {
  const pathname = usePathname();
  const {
    user,
    sessions,
    switchAccount,
    setShowAddAccountModal,
    isAdmin,
    isReadOnlyAdmin,
    canAccessAdmin,
  } = useAuth();
  const [syncStatus, setSyncStatus] = useState<any>(null);
  const [syncing, setSyncing] = useState(false);

  const otherSession = sessions.find((s) => s.id !== user?.id);

  useEffect(() => {
    async function fetchSync() {
      try {
        if (canAccessAdmin) {
          const status = await api.sync.getStatus();
          setSyncStatus(status);
        }
      } catch (e) {
        // silent
      }
    }
    fetchSync();
    const interval = setInterval(fetchSync, 15000);
    return () => clearInterval(interval);
  }, [canAccessAdmin]);

  const handleManualSync = async () => {
    try {
      setSyncing(true);
      const res = await api.sync.triggerSync();
      setSyncStatus(res.status);
    } catch (err: any) {
      alert(err.message || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const navItems: { name: string; href: string; icon: any; shortcut?: string }[] = [];

  // Business Dashboard is accessible by full Admin and Read-Only Admin
  if (canAccessAdmin) {
    navItems.push({ name: 'Dashboard', href: '/', icon: LayoutDashboard, shortcut: 'Alt+D' });
    navItems.push({ name: 'Reports & Audits', href: '/reports', icon: BarChart3, shortcut: 'Alt+R' });
  }

  navItems.push(
    { name: 'Billing & Invoices', href: '/billing', icon: Receipt, shortcut: 'Alt+B' },
    { name: 'Inventory & Stock', href: '/inventory', icon: Package, shortcut: 'Alt+I' },
    { name: 'Customer Accounts', href: '/customers', icon: Users, shortcut: 'Alt+C' },
    { name: 'DND & Coupons', href: '/dnd-coupons', icon: Ticket },
  );

  // Admin modules (Vendors, Transporters, Salary Credits, Staff) accessible to Admin & Read-Only Admin
  if (canAccessAdmin) {
    navItems.push(
      { name: 'Vendors', href: '/vendors', icon: Store, shortcut: 'Alt+V' },
      { name: 'Transporters', href: '/transporters', icon: Truck, shortcut: 'Alt+T' },
      { name: 'Salary Credits', href: '/salary-credits', icon: BadgeDollarSign },
      { name: 'Staff Management', href: '/employees', icon: ShieldCheck }
    );
  }

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col justify-between border-r border-slate-800 shrink-0 h-[calc(100vh-4rem)] sticky top-16 no-print">
      {/* Navigation Links */}
      <div className="p-4 space-y-1 overflow-y-auto">
        <p className="px-3 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Main Menu</p>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              tabIndex={-1}
              className={`flex items-center space-x-3 px-3.5 py-2 rounded-lg text-sm font-medium transition group ${
                isActive
                  ? 'bg-sky-600 text-white font-semibold shadow-sm'
                  : 'hover:bg-slate-800 hover:text-white text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1 truncate">{item.name}</span>
              {item.shortcut && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded border transition ${
                    isActive
                      ? 'bg-sky-700/80 border-sky-400/50 text-sky-100'
                      : 'bg-slate-800/80 border-slate-700/60 text-slate-400 group-hover:text-slate-200'
                  }`}
                >
                  {item.shortcut}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Bottom Area: Dual Account Switcher & Sync */}
      <div className="border-t border-slate-800 bg-slate-950/40">
        {/* Dual Account Quick Switch Section */}
        <div className="p-3 border-b border-slate-800/60">
          <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-2 flex items-center justify-between">
            <span>Dual Accounts</span>
            <kbd className="bg-slate-800 text-slate-300 px-1 py-0.5 rounded font-mono text-[9px] border border-slate-700">
              Alt+U
            </kbd>
          </div>

          {otherSession ? (
            <button
              onClick={() => switchAccount(otherSession.id)}
              tabIndex={-1}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg bg-indigo-950/70 hover:bg-indigo-900 border border-indigo-700/60 text-indigo-100 transition text-xs font-semibold group cursor-pointer"
              title={`Switch to ${otherSession.fullName} (${otherSession.role})`}
            >
              <div className="flex items-center space-x-2 truncate">
                <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-400 group-hover:rotate-180 transition-transform duration-300" />
                <span className="truncate">Switch: {otherSession.fullName.split(' ')[0]}</span>
              </div>
              <span className="text-[10px] bg-indigo-600/60 text-indigo-200 px-1.5 py-0.5 rounded font-mono">
                {otherSession.role === 'ADMIN' ? 'Admin' : 'Staff'}
              </span>
            </button>
          ) : (
            <button
              onClick={() => setShowAddAccountModal(true)}
              tabIndex={-1}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700/80 border border-slate-700 text-slate-200 transition text-xs font-medium cursor-pointer"
              title="Connect 2nd account to toggle instantly with Alt+U"
            >
              <div className="flex items-center space-x-2">
                <UserPlus className="w-3.5 h-3.5 text-sky-400" />
                <span>+ Connect 2nd Account</span>
              </div>
              <span className="text-[9px] font-mono bg-slate-900 px-1 py-0.5 rounded text-slate-400">
                Alt+U
              </span>
            </button>
          )}
        </div>

        {/* Offline & Cloud Sync Status (Admin / Read-Only Admin) */}
        {canAccessAdmin && (
          <div className="p-3 bg-slate-950/60">
            {isReadOnlyAdmin && (
              <div className="mb-2 px-2 py-0.5 rounded bg-purple-950/60 border border-purple-800/60 text-[10px] text-purple-300 flex items-center justify-between">
                <span className="font-semibold uppercase tracking-wider">Read-Only Mode</span>
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-pulse"></span>
              </div>
            )}

            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-400">Database Sync</span>
              <div className="flex items-center space-x-1">
                {syncStatus?.cloudConfigured ? (
                  <span className="flex items-center text-emerald-400 font-medium">
                    <Cloud className="w-3.5 h-3.5 mr-1" />
                    Online Sync
                  </span>
                ) : (
                  <span className="flex items-center text-amber-400 font-medium">
                    <CloudOff className="w-3.5 h-3.5 mr-1" />
                    Local Mode
                  </span>
                )}
              </div>
            </div>

            <div className="text-[11px] text-slate-400 mb-2 flex justify-between">
              <span>Pending Outbox:</span>
              <span className="font-semibold text-slate-200">{syncStatus?.pendingOutboxRecords ?? 0} events</span>
            </div>

            {syncStatus?.cloudConfigured && !isReadOnlyAdmin && (
              <button
                type="button"
                tabIndex={-1}
                onClick={handleManualSync}
                disabled={syncing}
                className="w-full text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded py-1.5 flex items-center justify-center space-x-1 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin text-sky-400' : ''}`} />
                <span>{syncing ? 'Syncing...' : 'Sync to Cloud Now'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
