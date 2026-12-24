'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Building2,
  LogOut,
  ShieldCheck,
  User as UserIcon,
  ArrowLeftRight,
  UserPlus,
  ChevronDown,
  Check,
  X,
  KeyRound,
} from 'lucide-react';

export default function Navbar() {
  const {
    user,
    companyName,
    logout,
    isAdmin,
    sessions,
    switchAccount,
    logoutSession,
    setShowAddAccountModal,
    setShowProfileModal,
  } = useAuth();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const otherSession = sessions.find((s) => s.id !== user?.id);

  // Close menu on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="h-16 border-b border-slate-200 bg-white px-6 flex items-center justify-between sticky top-0 z-30 shadow-sm no-print">
      {/* Left: Company & Date */}
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-2 text-slate-800 font-semibold text-lg tracking-tight">
          <div className="w-9 h-9 rounded-lg bg-sky-600 flex items-center justify-center text-white shadow-sm">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <span className="font-bold text-slate-900">{companyName || 'Enterprise ERP'}</span>
            <p className="text-xs text-slate-500 font-normal">{todayStr}</p>
          </div>
        </div>
      </div>

      {/* Right: Dual Account Controls & User Profile */}
      {user && (
        <div className="flex items-center space-x-3">
          {/* Quick Switch Shortcut Pill */}
          {otherSession ? (
            <button
              onClick={() => switchAccount(otherSession.id)}
              className="group flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20 active:scale-95 transition cursor-pointer"
              title={`Switch to ${otherSession.fullName} (${otherSession.role}) [Alt + U]`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 group-hover:rotate-180 transition-transform duration-300" />
              <span>
                Switch: <strong>{otherSession.fullName.split(' ')[0]}</strong>
              </span>
              <kbd className="text-[10px] bg-indigo-800/90 text-indigo-100 px-1.5 py-0.5 rounded font-mono font-bold border border-indigo-400/40">
                Alt+U
              </kbd>
            </button>
          ) : (
            <button
              onClick={() => setShowAddAccountModal(true)}
              className="group flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs shadow-md shadow-sky-600/20 active:scale-95 transition cursor-pointer"
              title="Log into a second account without logging out [Alt + U]"
            >
              <UserPlus className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
              <span>+ Connect 2nd Account</span>
              <kbd className="text-[10px] bg-sky-800/90 text-sky-100 px-1.5 py-0.5 rounded font-mono font-bold border border-sky-400/40">
                Alt+U
              </kbd>
            </button>
          )}

          {/* User Profile Pill & Accounts Dropdown */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200/80 border border-slate-200 transition text-left cursor-pointer"
            >
              {isAdmin ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : user.role === 'READ_ONLY_ADMIN' ? (
                <ShieldCheck className="w-4 h-4 text-purple-600 shrink-0" />
              ) : (
                <UserIcon className="w-4 h-4 text-sky-600 shrink-0" />
              )}
              <span className="text-sm font-semibold text-slate-800 truncate max-w-[120px]">
                {user.fullName}
              </span>
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-bold ${
                  isAdmin
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : user.role === 'READ_ONLY_ADMIN'
                    ? 'bg-purple-100 text-purple-800 border border-purple-300'
                    : 'bg-sky-100 text-sky-800 border border-sky-300'
                }`}
              >
                {isAdmin ? 'Admin' : user.role === 'READ_ONLY_ADMIN' ? 'Read-Only' : 'Employee'}
              </span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {/* Dropdown Menu */}
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-2 border-b border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Logged-In Accounts
                    </span>
                    <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">
                      Alt+U to Toggle
                    </span>
                  </div>
                </div>

                {/* Session List */}
                <div className="py-1 space-y-1">
                  {sessions.map((s) => {
                    const isActive = s.id === user.id;
                    return (
                      <div
                        key={s.id}
                        className={`flex items-center justify-between p-2 rounded-xl transition ${
                          isActive
                            ? 'bg-sky-50/80 border border-sky-200/80 text-sky-950'
                            : 'hover:bg-slate-50 border border-transparent'
                        }`}
                      >
                        <div
                          className="flex items-center space-x-2.5 flex-1 min-w-0 cursor-pointer"
                          onClick={() => {
                            if (!isActive) switchAccount(s.id);
                            setMenuOpen(false);
                          }}
                        >
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                              isActive
                                ? 'bg-sky-600 text-white shadow-sm'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {isActive ? <Check className="w-4 h-4 stroke-[3]" /> : s.fullName.charAt(0)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold truncate text-slate-900 leading-tight">
                              {s.fullName}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {s.role} {isActive && '• Active'}
                            </p>
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex items-center space-x-1 pl-2">
                          {!isActive ? (
                            <button
                              onClick={() => {
                                switchAccount(s.id);
                                setMenuOpen(false);
                              }}
                              className="px-2 py-1 text-[11px] font-bold text-sky-700 bg-sky-100 hover:bg-sky-200 rounded-md transition"
                            >
                              Switch
                            </button>
                          ) : null}
                          {sessions.length > 1 && (
                            <button
                              onClick={() => logoutSession(s.id)}
                              title="Sign out of this account"
                              className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Dropdown Actions */}
                <div className="pt-1.5 mt-1 border-t border-slate-100 space-y-1">
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      if (typeof setShowProfileModal === 'function') {
                        setShowProfileModal(true);
                      }
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-sky-700 hover:bg-sky-50 rounded-xl transition text-left cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 text-sky-600" />
                    <span>Change Username & Password</span>
                  </button>

                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setShowAddAccountModal(true);
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 text-xs font-semibold text-slate-700 hover:text-sky-700 hover:bg-sky-50 rounded-xl transition text-left cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4 text-sky-600" />
                    <span>Connect Another Account</span>
                  </button>

                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center space-x-2 px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition text-left cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 text-rose-500" />
                    <span>Sign Out of All Accounts</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick Sign Out Button */}
          <button
            tabIndex={-1}
            onClick={logout}
            title="Sign Out of All Accounts"
            className="flex items-center space-x-1 text-xs font-medium text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-lg transition"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      )}
    </header>
  );
}
