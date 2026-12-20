import { useEffect, useState } from 'react';
import { apiRequest, getAuthToken, setAuthToken, type StaffProfile } from './lib/api';
import { StorefrontPage } from './pages/StorefrontPage';
import { OrderLookupPage } from './pages/OrderLookupPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { PackerDashboard } from './pages/PackerDashboard';
import { OwnerDashboard } from './pages/OwnerDashboard';

function AdminApp() {
  const [user, setUser] = useState<StaffProfile | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setChecking(false);
      return;
    }
    apiRequest<{ user: StaffProfile }>('/api/auth/me', {}, true)
      .then((res) => setUser(res.user))
      .catch(() => setAuthToken(''))
      .finally(() => setChecking(false));
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center text-sm text-[#78716C]">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (!user) {
    return <AdminLoginPage onSuccess={setUser} />;
  }

  const handleLogout = () => {
    setAuthToken('');
    setUser(null);
  };

  if (user.role === 'packer') {
    return <PackerDashboard user={user} onLogout={handleLogout} />;
  }

  return <OwnerDashboard user={user} onLogout={handleLogout} />;
}

export function App() {
  const pathname = window.location.pathname;

  if (pathname.startsWith('/admin')) {
    return <AdminApp />;
  }

  const orderMatch = pathname.match(/^\/order\/([a-f0-9]+)$/i);
  if (orderMatch) {
    return <OrderLookupPage token={orderMatch[1]} />;
  }

  return <StorefrontPage />;
}
