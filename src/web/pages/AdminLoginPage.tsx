import { useState } from 'react';
import { Lock } from 'lucide-react';
import { apiRequest, setAuthToken, type StaffProfile } from '../lib/api';

interface Props {
  onSuccess: (user: StaffProfile) => void;
}

export function AdminLoginPage({ onSuccess }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ access_token: string; user: StaffProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setAuthToken(res.access_token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm rounded-2xl border border-[#E7E2DA] bg-white p-6 shadow-sm">
        <div className="text-center pb-5 border-b border-[#E7E2DA]">
          <p className="text-[11px] uppercase tracking-[0.22em] text-[#9A7B56] font-medium">Quản trị nội bộ</p>
          <h1 className="font-serif-brand text-3xl font-semibold text-[#1C1917] mt-1">LINH STUDIO</h1>
          <p className="text-xs text-[#78716C] mt-1">Đăng nhập bằng tài khoản Chủ shop hoặc Nhân viên đóng gói</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#1C1917] mb-1">Email</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@linhstudio.vn"
              className="w-full h-11 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1C1917] mb-1">Mật khẩu</label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 px-3 rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] text-sm focus:outline-none focus:border-[#9A7B56]"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-800">{error}</div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-11 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-sm font-medium inline-flex items-center justify-center gap-2 hover:bg-[#9A7B56] transition disabled:opacity-50"
          >
            <Lock className="w-4 h-4" />
            {loading ? 'Đang xác thực...' : 'Đăng nhập'}
          </button>
        </form>

        <div className="mt-5 text-center">
          <a href="/" className="text-xs text-[#9A7B56] hover:underline">
            Quay về trang cửa hàng
          </a>
        </div>
      </div>
    </div>
  );
}
