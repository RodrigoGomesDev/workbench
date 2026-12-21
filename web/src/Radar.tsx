import { seeded } from '../../src/shared/pencil.ts';

export type ScopeState = 'live' | 'stale' | 'loading' | 'error';

interface Props {
  state: ScopeState;
  /** Running events show as steady blips; events that just landed flash and fade. */
  steady: string[];
  flashes: string[];
}

const C = 36;

function blip(id: string): { x: number; y: number } {
  const rnd = seeded(id);
  const angle = rnd() * Math.PI * 2;
  const r = 8 + rnd() * 21;
  return { x: C + Math.cos(angle) * r, y: C + Math.sin(angle) * r };
}

/** The live signal: a small radar scope whose sweep turns while the feed is fresh and stops when it is not. */
export function Radar({ state, steady, flashes }: Props) {
  return (
    <svg className={`radar radar-${state}`} viewBox="0 0 72 72" aria-hidden="true">
      <circle className="radar-face" cx={C} cy={C} r={34} />
      <circle className="radar-ring" cx={C} cy={C} r={11.5} />
      <circle className="radar-ring" cx={C} cy={C} r={23} />
      <path className="radar-cross" d={`M${C} 3v66M3 ${C}h66`} />
      {state !== 'error' && (
        <g className="radar-sweep">
          <path className="radar-trail" d={`M${C} ${C}L${C} 2A34 34 0 0 0 ${C - 22} ${C - 26}Z`} />
          <path className="radar-beam" d={`M${C} ${C}L${C} 2`} />
        </g>
      )}
      {steady.map((id) => {
        const { x, y } = blip(id);
        return <circle key={id} className="radar-blip steady" cx={x} cy={y} r={2.2} />;
      })}
      {flashes.map((id) => {
        const { x, y } = blip(id);
        return <circle key={id} className="radar-blip flash" cx={x} cy={y} r={2.6} />;
      })}
      <circle className="radar-bezel" cx={C} cy={C} r={34} />
    </svg>
  );
}
