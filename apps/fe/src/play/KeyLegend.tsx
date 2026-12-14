const KEYS: [string, string][] = [
  ['W / S', 'Forward / back'],
  ['A / D', 'Turn left / right'],
  ['Q / E', 'Strafe left / right'],
  ['Space', 'Up'],
  ['Shift', 'Down'],
];

export function KeyLegend() {
  return (
    <dl className="space-y-1 rounded-lg bg-slate-900/80 p-3 text-sm">
      {KEYS.map(([key, action]) => (
        <div key={key} className="flex justify-between gap-4">
          <dt className="font-mono text-slate-200">{key}</dt>
          <dd className="text-slate-400">{action}</dd>
        </div>
      ))}
    </dl>
  );
}
