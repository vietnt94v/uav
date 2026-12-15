import type { UavModel } from '@uav/shared';

interface ModelCardProps {
  model: UavModel;
  selected: boolean;
  disabled: boolean;
  onPick: () => void;
}

/** UAV model with its main stats; click to pick it. */
export function ModelCard({ model, selected, disabled, onPick }: ModelCardProps) {
  return (
    <button
      onClick={onPick}
      disabled={disabled}
      className={`card text-left hover:border-sky-500 ${selected ? 'border-sky-500 ring-1 ring-sky-500' : ''}`}
    >
      <h3 className="font-semibold">{model.name}</h3>
      <dl className="mt-2 space-y-1 text-sm text-slate-300">
        <div className="flex justify-between gap-4">
          <dt>Max speed</dt>
          <dd>{model.maxSpeed} m/s</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Battery</dt>
          <dd>{Math.round(model.batteryCapacityS / 60)} min hover</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>Size</dt>
          <dd>
            {model.size.w} × {model.size.d} m
          </dd>
        </div>
      </dl>
    </button>
  );
}
