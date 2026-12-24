import './globals.css';
import { AuthProvider } from '../context/AuthContext';
import AppShell from '../components/layout/AppShell';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Enterprise ERP Suite - Offline First',
  description: 'Enterprise ERP for wholesale, packaging hierarchy, billing and logistics management',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 min-h-screen antialiased">
        <AuthProvider>
          <AppShell>{children}</AppShell>
        </AuthProvider>
      </body>
    </html>
  );
}
