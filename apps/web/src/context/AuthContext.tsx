'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, setAuthToken, clearAuthToken, getAuthToken } from '../lib/api';
import { useRouter, usePathname } from 'next/navigation';
import { notifyTransactionSaved } from '../components/ui/TransactionNotification';

export interface User {
  id: string;
  username: string;
  fullName: string;
  role: 'ADMIN' | 'READ_ONLY_ADMIN' | 'EMPLOYEE';
}

export interface UserSession {
  id: string;
  username: string;
  fullName: string;
  role: 'ADMIN' | 'READ_ONLY_ADMIN' | 'EMPLOYEE';
  token: string;
  companyName: string;
}

interface AuthContextType {
  user: User | null;
  companyName: string;
  loading: boolean;
  sessions: UserSession[];
  showAddAccountModal: boolean;
  setShowAddAccountModal: (show: boolean) => void;
  showProfileModal: boolean;
  setShowProfileModal: (show: boolean) => void;
  login: (credentials: any) => Promise<void>;
  registerInitial: (data: any) => Promise<void>;
  logout: () => void;
  switchAccount: (userId?: string) => Promise<boolean>;
  addAccount: (credentials: any) => Promise<void>;
  updateProfile: (data: {
    username?: string;
    fullName?: string;
    newPassword?: string;
    currentPassword?: string;
  }) => Promise<void>;
  logoutSession: (userId: string) => void;
  isAdmin: boolean;
  isReadOnlyAdmin: boolean;
  canAccessAdmin: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function getStoredSessions(): UserSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem('erp_sessions');
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function setStoredSessions(sessions: UserSession[]) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('erp_sessions', JSON.stringify(sessions));
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [companyName, setCompanyName] = useState<string>('');
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  // Load sessions from storage once on client
  useEffect(() => {
    const stored = getStoredSessions();
    if (stored.length > 0) {
      setSessions(stored);
    }
  }, []);

  useEffect(() => {
    // If user is already authenticated, don't re-trigger loading or fetch on internal route switches
    if (user) {
      if (user.role === 'EMPLOYEE' && pathname === '/') {
        router.replace('/billing');
      }
      return;
    }

    async function loadUser() {
      const token = getAuthToken();
      const stored = getStoredSessions();

      if (!token) {
        setLoading(false);
        if (pathname !== '/login' && pathname !== '/register') {
          router.push('/login');
        }
        return;
      }

      try {
        const data = await api.auth.getMe();
        if (data.user) {
          setUser(data.user);
          const compName = data.company?.companyName || 'ERP System';
          setCompanyName(compName);

          // Synchronize sessions storage
          const currentSession: UserSession = {
            id: data.user.id,
            username: data.user.username,
            fullName: data.user.fullName,
            role: data.user.role,
            token,
            companyName: compName,
          };

          const remaining = stored.filter((s) => s.id !== currentSession.id);
          const merged = [currentSession, ...remaining];
          setSessions(merged);
          setStoredSessions(merged);

          if (data.user.role === 'EMPLOYEE' && pathname === '/') {
            router.replace('/billing');
          }
        } else {
          clearAuthToken();
          if (pathname !== '/login' && pathname !== '/register') {
            router.push('/login');
          }
        }
      } catch (err) {
        // If current token failed but another session exists, attempt fallback
        const other = stored.find((s) => s.token !== token);
        if (other) {
          setAuthToken(other.token);
          setUser({
            id: other.id,
            username: other.username,
            fullName: other.fullName,
            role: other.role,
          });
          setCompanyName(other.companyName);
          const reordered = [other, ...stored.filter((s) => s.id !== other.id)];
          setSessions(reordered);
          setStoredSessions(reordered);
        } else {
          clearAuthToken();
          if (pathname !== '/login' && pathname !== '/register') {
            router.push('/login');
          }
        }
      } finally {
        setLoading(false);
      }
    }

    loadUser();
  }, [user, pathname, router]);

  const login = async (credentials: any) => {
    const data = await api.auth.login(credentials);
    setAuthToken(data.token);
    setUser(data.user);
    const compName = data.companyName || 'ERP System';
    setCompanyName(compName);

    const newSession: UserSession = {
      id: data.user.id,
      username: data.user.username,
      fullName: data.user.fullName,
      role: data.user.role,
      token: data.token,
      companyName: compName,
    };

    const existing = getStoredSessions().filter((s) => s.id !== newSession.id);
    const merged = [newSession, ...existing];
    setSessions(merged);
    setStoredSessions(merged);

    if (data.user?.role === 'ADMIN' || data.user?.role === 'READ_ONLY_ADMIN') {
      router.push('/');
    } else {
      router.push('/billing');
    }
  };

  const addAccount = async (credentials: any) => {
    const data = await api.auth.login({
      companyName: credentials.companyName || companyName,
      ...credentials,
    });
    const compName = data.companyName || 'ERP System';

    const newSession: UserSession = {
      id: data.user.id,
      username: data.user.username,
      fullName: data.user.fullName,
      role: data.user.role,
      token: data.token,
      companyName: compName,
    };

    setAuthToken(data.token);
    setUser(data.user);
    setCompanyName(compName);

    const currentSessions = getStoredSessions();
    const existing = currentSessions.filter((s) => s.id !== newSession.id);
    const merged = [newSession, ...existing];
    setSessions(merged);
    setStoredSessions(merged);

    if (data.user.role === 'EMPLOYEE' && pathname === '/') {
      router.replace('/billing');
    }

    notifyTransactionSaved(
      `Logged in as ${newSession.fullName}`,
      `Operating as ${newSession.role}. Press Alt+U anytime to switch accounts.`
    );

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('erp:account-switched', { detail: newSession }));
    }
  };

  const switchAccount = useCallback(
    async (targetUserId?: string): Promise<boolean> => {
      const currentList = sessions.length > 0 ? sessions : getStoredSessions();

      if (currentList.length < 2 && !targetUserId) {
        setShowAddAccountModal(true);
        return false;
      }

      let target: UserSession | undefined;
      if (targetUserId) {
        target = currentList.find((s) => s.id === targetUserId);
      } else {
        // Toggle to the other account
        target = currentList.find((s) => s.id !== user?.id) || currentList[0];
      }

      if (!target) return false;

      // Set active credentials
      setAuthToken(target.token);
      setUser({
        id: target.id,
        username: target.username,
        fullName: target.fullName,
        role: target.role,
      });
      setCompanyName(target.companyName);

      // Reorder sessions so target is at index 0
      const reordered = [target, ...currentList.filter((s) => s.id !== target.id)];
      setSessions(reordered);
      setStoredSessions(reordered);

      // Security check for role routes
      const adminRestricted = ['/', '/reports', '/vendors', '/transporters', '/salary-credits', '/employees'];
      if (target.role === 'EMPLOYEE' && adminRestricted.includes(pathname)) {
        router.replace('/billing');
      }

      notifyTransactionSaved(
        `Switched to ${target.fullName}`,
        `Role: ${target.role} • Switch accounts anytime with Alt + U`
      );

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('erp:account-switched', { detail: target }));
      }

      return true;
    },
    [sessions, user, pathname, router]
  );

  const logoutSession = (userId: string) => {
    const currentList = sessions.length > 0 ? sessions : getStoredSessions();
    const remaining = currentList.filter((s) => s.id !== userId);
    setSessions(remaining);
    setStoredSessions(remaining);

    if (user?.id === userId) {
      if (remaining.length > 0) {
        switchAccount(remaining[0].id);
      } else {
        logout();
      }
    }
  };

  const registerInitial = async (data: any) => {
    const res = await api.auth.registerInitial(data);
    setAuthToken(res.token);
    setUser(res.user);
    const compName = res.company?.companyName || data.companyName;
    setCompanyName(compName);

    const session: UserSession = {
      id: res.user.id,
      username: res.user.username,
      fullName: res.user.fullName,
      role: res.user.role,
      token: res.token,
      companyName: compName,
    };
    setSessions([session]);
    setStoredSessions([session]);

    router.push('/');
  };

  const updateProfile = async (data: {
    username?: string;
    fullName?: string;
    newPassword?: string;
    currentPassword?: string;
  }) => {
    const res = await api.auth.updateProfile(data);
    if (res.token) {
      setAuthToken(res.token);
    }
    if (res.user) {
      setUser(res.user);
      const currentList = sessions.length > 0 ? sessions : getStoredSessions();
      const updated = currentList.map((s) =>
        s.id === res.user.id
          ? {
              ...s,
              username: res.user.username,
              fullName: res.user.fullName,
              token: res.token || s.token,
            }
          : s
      );
      setSessions(updated);
      setStoredSessions(updated);
    }
    notifyTransactionSaved('Credentials Updated', 'Your username and password have been saved.');
  };

  const logout = () => {
    clearAuthToken();
    if (typeof window !== 'undefined') {
      localStorage.removeItem('erp_sessions');
    }
    setUser(null);
    setSessions([]);
    router.push('/login');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        companyName,
        loading,
        sessions,
        showAddAccountModal,
        setShowAddAccountModal,
        showProfileModal,
        setShowProfileModal,
        login,
        registerInitial,
        logout,
        switchAccount,
        addAccount,
        updateProfile,
        logoutSession,
        isAdmin: user?.role === 'ADMIN',
        isReadOnlyAdmin: user?.role === 'READ_ONLY_ADMIN',
        canAccessAdmin: user?.role === 'ADMIN' || user?.role === 'READ_ONLY_ADMIN',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
