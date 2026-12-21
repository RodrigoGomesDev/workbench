import { markFor, pencilPath } from '../../src/shared/pencil.ts';
import type { EventStatus } from '../../src/shared/types.ts';

/** A grease-pencil status mark drawn over a strip. The label carries the status for screen readers. */
export function Pencil({ status, seed, label }: { status: EventStatus | undefined; seed: string; label: string }) {
  const shape = markFor(status);
  if (!shape) return null;
  return (
    <svg className={`pencil pencil-${status}`} viewBox="0 0 24 24" role="img" aria-label={label}>
      <path d={pencilPath(shape, seed)} />
    </svg>
  );
}
