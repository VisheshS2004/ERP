'use client';

import React, { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '../../context/AuthContext';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import TransactionNotification from '../ui/TransactionNotification';
import AddAccountModal from '../ui/AddAccountModal';
import ProfileCredentialsModal from '../ui/ProfileCredentialsModal';

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const {
    loading,
    user,
    sessions,
    switchAccount,
    showAddAccountModal,
    setShowAddAccountModal,
    showProfileModal,
    setShowProfileModal,
  } = useAuth();

  // Global ERP shortcuts across all pages
  useEffect(() => {
    function handleGlobalKeys(e: KeyboardEvent) {
      if (e.altKey && !e.ctrlKey && !e.shiftKey) {
        const k = e.key.toLowerCase();
        if (k === 'u') {
          e.preventDefault();
          if (sessions.length >= 2) {
            switchAccount();
          } else {
            setShowAddAccountModal(true);
          }
        } else if (k === 'b') {
          e.preventDefault();
          router.push('/billing');
        } else if (k === 'i') {
          e.preventDefault();
          router.push('/inventory');
        } else if (k === 'c') {
          e.preventDefault();
          router.push('/customers');
        } else if (k === 'v') {
          e.preventDefault();
          router.push('/vendors');
        } else if (k === 't') {
          e.preventDefault();
          router.push('/transporters');
        } else if (k === 'r') {
          e.preventDefault();
          router.push('/reports');
        } else if (k === 'd') {
          e.preventDefault();
          router.push('/');
        }
      }
    }
    window.addEventListener('keydown', handleGlobalKeys);
    return () => window.removeEventListener('keydown', handleGlobalKeys);
  }, [router, sessions, switchAccount, setShowAddAccountModal]);

  if (pathname === '/login' || pathname === '/register') {
    return <>{children}</>;
  }

  if (loading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-sm font-medium text-slate-600">Loading ERP Environment...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <TransactionNotification />
      <AddAccountModal
        isOpen={showAddAccountModal}
        onClose={() => setShowAddAccountModal(false)}
      />
      <ProfileCredentialsModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
      />
      <Navbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 p-6 md:p-8 max-w-7xl mx-auto w-full overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
