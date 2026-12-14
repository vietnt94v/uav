import { useToastStore } from '@/stores/toastStore';

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div className="fixed bottom-4 right-4 z-50 space-y-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`rounded-md px-4 py-2 text-sm shadow-lg ${t.kind === 'error' ? 'bg-red-600' : 'bg-slate-700'}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
