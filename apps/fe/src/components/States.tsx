import type { ReactNode } from 'react';

export function Loading() {
  return <p className="py-8 text-center text-slate-400">Loading...</p>;
}

export function ErrorMessage({ error }: { error: Error }) {
  return <p className="py-8 text-center text-red-400">{error.message}</p>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-8 text-center text-slate-400">{children}</p>;
}
