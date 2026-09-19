import type { ReactNode } from 'react';
import Header from './Header';

interface LayoutProps {
  children: ReactNode;
  userName?: string;
  userRole?: string;
  onLogout?: () => void;
}

export default function Layout({ children, userName, userRole, onLogout }: LayoutProps) {
  return (
    <div className="min-h-screen bg-gray-100">
      <Header userName={userName} userRole={userRole} onLogout={onLogout} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  );
}