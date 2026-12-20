import type { Env, StaffUser } from './types';

export class SupabaseClient {
  constructor(private env: Env) {}

  private headers(useServiceRole: boolean, userJwt?: string): Record<string, string> {
    const apiKey = useServiceRole ? this.env.SUPABASE_SERVICE_ROLE_KEY : this.env.SUPABASE_ANON_KEY;
    const authToken = userJwt || apiKey;
    return {
      apikey: apiKey,
      Authorization: `Bearer ${authToken}`,
      'Content-Type': 'application/json',
    };
  }

  async rest<T>(
    path: string,
    options: {
      method?: string;
      body?: unknown;
      serviceRole?: boolean;
      userJwt?: string;
      prefer?: string;
    } = {},
  ): Promise<T> {
    const { method = 'GET', body, serviceRole = true, userJwt, prefer } = options;
    const headers = this.headers(serviceRole, userJwt);
    if (prefer) headers['Prefer'] = prefer;

    const res = await fetch(`${this.env.SUPABASE_URL}/rest/v1/${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(text || `Supabase REST error ${res.status}`);
    }
    if (!text) return null as T;
    return JSON.parse(text) as T;
  }

  async rpc<T>(
    fnName: string,
    args: Record<string, unknown> = {},
    options: { serviceRole?: boolean; userJwt?: string } = {},
  ): Promise<T> {
    const { serviceRole = true, userJwt } = options;
    const res = await fetch(`${this.env.SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: this.headers(serviceRole, userJwt),
      body: JSON.stringify(args),
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(text || `Supabase RPC ${fnName} error ${res.status}`);
    }
    if (!text) return null as T;
    return JSON.parse(text) as T;
  }

  async authSignIn(email: string, password: string): Promise<{ access_token: string; refresh_token: string; user: { id: string; email: string } }> {
    const res = await fetch(`${this.env.SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: this.env.SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(String(data.error_description || data.msg || 'Sai email hoặc mật khẩu'));
    }
    return data as { access_token: string; refresh_token: string; user: { id: string; email: string } };
  }

  async verifyStaffToken(jwt: string): Promise<StaffUser | null> {
    if (!jwt) return null;
    const userRes = await fetch(`${this.env.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: this.env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${jwt}`,
      },
    });
    if (!userRes.ok) return null;
    const authUser = (await userRes.json()) as { id: string; email?: string };
    if (!authUser?.id) return null;

    const profiles = await this.rest<StaffUser[]>(
      `staff_profiles?user_id=eq.${encodeURIComponent(authUser.id)}&is_active=eq.true&select=user_id,email,full_name,role,is_active`,
      { serviceRole: true },
    );
    return profiles?.[0] || null;
  }

  async uploadStorageFile(bucket: string, filePath: string, bytes: ArrayBuffer, contentType: string): Promise<string> {
    const res = await fetch(`${this.env.SUPABASE_URL}/storage/v1/object/${bucket}/${filePath}`, {
      method: 'POST',
      headers: {
        apikey: this.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${this.env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': contentType,
        'x-upsert': 'true',
      },
      body: bytes,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Storage upload failed: ${errText}`);
    }
    return `${this.env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${filePath}`;
  }

  async createAuthUser(email: string, password: string): Promise<{ id: string; email: string }> {
    const res = await fetch(`${this.env.SUPABASE_URL}/auth/v1/admin/users`, {
      method: 'POST',
      headers: this.headers(true),
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
      }),
    });
    const data = (await res.json()) as Record<string, unknown>;
    if (!res.ok) {
      throw new Error(String(data.msg || data.message || 'Không thể tạo tài khoản'));
    }
    return { id: String(data.id), email: String(data.email) };
  }
}
