import { useMutation } from '@tanstack/react-query';
import type { AuthResponse } from '@uav/shared';
import { type FormEvent, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/authStore';

/** Same checks as the BE register schema, so most mistakes are caught before sending. */
function validate(mode: 'login' | 'register', username: string, password: string): string | null {
  if (mode === 'login') return username && password ? null : 'Enter username and password';
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) return 'Username: 3-20 letters, digits or _';
  if (password.length < 6) return 'Password: at least 6 characters';
  return null;
}

/** Login and register share one form; register only adds a display name. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  // Page the user wanted before being sent to login (e.g. an invite link)
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const loggedIn = useAuthStore((s) => s.accessToken !== null);
  const login = useAuthStore((s) => s.login);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const submit = useMutation({
    mutationFn: () =>
      api<AuthResponse>(`/auth/${mode}`, {
        method: 'POST',
        body: mode === 'login' ? { username, password } : { username, password, displayName: displayName || undefined },
      }),
    // Once logged in, the redirect below sends the user on
    onSuccess: login,
  });

  if (loggedIn) return <Navigate to={from} replace />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const error = validate(mode, username.trim(), password);
    setFormError(error);
    if (!error) submit.mutate();
  };

  const isLogin = mode === 'login';
  return (
    <div className="flex h-full items-center justify-center">
      <form onSubmit={onSubmit} className="card w-80 space-y-3">
        <h1 className="text-xl font-semibold">{isLogin ? 'Log in' : 'Create account'}</h1>
        <input className="input" placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} />
        {!isLogin && (
          <input
            className="input"
            placeholder="Display name (optional)"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
          />
        )}
        <input
          className="input"
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {formError && <p className="text-sm text-red-400">{formError}</p>}
        <button className="btn w-full" disabled={submit.isPending}>
          {isLogin ? 'Log in' : 'Register'}
        </button>
        <p className="text-center text-sm text-slate-400">
          {isLogin ? 'No account? ' : 'Have an account? '}
          <Link to={isLogin ? '/register' : '/login'} state={location.state} className="text-sky-400 hover:underline">
            {isLogin ? 'Register' : 'Log in'}
          </Link>
        </p>
      </form>
    </div>
  );
}
