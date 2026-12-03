'use client';
import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, ApiError } from '@/lib/api';
import { Button, Field, Input, ErrorNote } from '@/components/ui';

// Only same-origin paths: browsers resolve "/\evil.com" (and "//evil.com") to another host.
function safeNext(next) {
  if (!next) return '/dashboard';
  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}${url.hash}` : '/dashboard';
  } catch {
    return '/dashboard';
  }
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const [waking, setWaking] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    // A sleeping backend can take ~1 min to start; the proxy times out meanwhile, so retry a few times.
    for (let attempt = 0; ; attempt++) {
      try {
        await api('/auth/login', { method: 'POST', body: { email, password } });
        router.replace(safeNext(params.get('next')));
        return;
      } catch (err) {
        const unreachable = !(err instanceof ApiError) || err.status >= 502;
        if (unreachable && attempt < 4) {
          setWaking(true);
          await new Promise((r) => setTimeout(r, 5000));
          continue;
        }
        setWaking(false);
        setError(unreachable ? new Error('The server is not responding. Please try again in a minute.') : err);
        setLoading(false);
        return;
      }
    }
  };

  return (
    <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-line bg-white p-6 shadow-card">
      <div className="mb-6 flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 text-[13px] font-bold text-white">CP</span>
        <div>
          <h1 className="text-[16px] font-semibold">Sign in to CallPilot</h1>
          <p className="text-[12px] text-ink-3">AI bulk calling dashboard</p>
        </div>
      </div>
      <div className="space-y-4">
        <Field label="Email">
          <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Password">
          <Input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <ErrorNote error={error} />
        {waking && loading && (
          <p className="text-[12px] text-ink-3" role="status">
            Server is starting up, this can take up to a minute…
          </p>
        )}
        <Button type="submit" variant="primary" className="w-full" loading={loading}>
          Sign in
        </Button>
      </div>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Suspense>
        <LoginForm />
      </Suspense>
    </div>
  );
}
