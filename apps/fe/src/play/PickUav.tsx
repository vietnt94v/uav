import { ModelCard } from '@/components/ModelCard';
import { ErrorMessage } from '@/components/States';
import { useUavModels } from '@/lib/rooms';

/** Shown to a player who joined after the match started: pick a UAV to take over a bot. */
interface Props {
  onPick: (modelId: string) => void;
  onLeave: () => void;
  disabled: boolean;
}

export function PickUav({ onPick, onLeave, disabled }: Props) {
  const models = useUavModels();
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
      <div className="card max-w-3xl space-y-4">
        <h2 className="text-xl font-semibold">Match in progress: pick a UAV to join</h2>
        {models.error && <ErrorMessage error={models.error} />}
        <div className="grid gap-4 md:grid-cols-3">
          {models.data?.map((model) => (
            <ModelCard key={model.id} model={model} selected={false} disabled={disabled} onPick={() => onPick(model.id)} />
          ))}
        </div>
        <button className="btn-secondary" onClick={onLeave}>
          Leave match
        </button>
      </div>
    </div>
  );
}
