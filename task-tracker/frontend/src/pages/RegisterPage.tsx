import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/AuthContext.tsx';
import { cn } from '@/shared/lib/cn.ts';

/**
 * Register sayfası — email, tam ad, parola.
 * Başarılı kayıt sonrası aynı credentials ile auto-login yapıp Dashboard'a yönlendirir.
 */
export function RegisterPage(): JSX.Element {
  const { register, login } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent): Promise<void> => {
    e.preventDefault();
    setError(null);

    // Client-side validation
    if (fullName.trim().length < 2) {
      setError('Ad Soyad en az 2 karakter olmalı');
      return;
    }
    if (password.length < 12) {
      setError('Parola en az 12 karakter olmalı');
      return;
    }
    if (password !== passwordConfirm) {
      setError('Parolalar eşleşmiyor');
      return;
    }

    setSubmitting(true);
    try {
      await register(email.trim(), password, fullName.trim());
      // Auto-login
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kayıt olurken bir hata oluştu';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-lg border bg-background p-8 shadow-sm">
        <h1 className="text-xl font-semibold">Task Tracker'a katıl</h1>
        <p className="mt-1 text-sm text-muted-foreground">Yeni bir hesap oluştur.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="fullName" className="mb-1 block text-sm font-medium">
              Ad Soyad
            </label>
            <input
              id="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              autoComplete="name"
              className="w-full rounded-md border bg-muted/40 px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-medium">
              E-posta
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              className="w-full rounded-md border bg-muted/40 px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1 block text-sm font-medium">
              Parola
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={12}
              autoComplete="new-password"
              className="w-full rounded-md border bg-muted/40 px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <p className="mt-1 text-xs text-muted-foreground">En az 12 karakter</p>
          </div>

          <div>
            <label htmlFor="passwordConfirm" className="mb-1 block text-sm font-medium">
              Parola (tekrar)
            </label>
            <input
              id="passwordConfirm"
              type="password"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              required
              minLength={12}
              autoComplete="new-password"
              className="w-full rounded-md border bg-muted/40 px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          {error && (
            <div className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={cn(
              'w-full rounded-md bg-primary py-2.5 text-sm font-medium text-primary-foreground',
              'transition hover:opacity-90',
              submitting && 'cursor-wait opacity-70',
            )}
          >
            {submitting ? 'Kaydediliyor…' : 'Kayıt ol'}
          </button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          Zaten hesabın var mı?{' '}
          <Link to="/login" className="font-medium text-primary hover:underline">
            Giriş yap
          </Link>
        </p>
      </div>
    </div>
  );
}
