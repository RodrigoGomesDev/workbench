import { useLayoutEffect, useState, type RefObject } from 'react';
import type { Line } from '../../src/shared/tui.ts';

const MIN_COLS = 40;
const MAX_COLS = 132;

/** How many monospace cells fit across the element, re-measured on resize and once the font has loaded. */
export function useColumns(ref: RefObject<HTMLElement | null>): number {
  const [cols, setCols] = useState(100);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const probe = document.createElement('span');
    probe.textContent = '0'.repeat(100);
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre';
    el.appendChild(probe);
    const measure = () => {
      const cell = probe.getBoundingClientRect().width / 100;
      const style = getComputedStyle(el);
      const inner = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      if (cell > 0) setCols(Math.max(MIN_COLS, Math.min(MAX_COLS, Math.floor(inner / cell))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    void document.fonts.ready.then(measure);
    return () => {
      observer.disconnect();
      probe.remove();
    };
  }, [ref]);
  return cols;
}

interface Props {
  lines: Line[];
  onAct: (act: string) => void;
  ref: RefObject<HTMLPreElement | null>;
}

/** Draws the text grid. Links open in a new tab; segments with an action are buttons. */
export function Terminal({ lines, onAct, ref }: Props) {
  return (
    <pre
      ref={ref}
      className="term"
      aria-label="workbench"
      onClick={(ev) => {
        const target = (ev.target as HTMLElement).closest<HTMLElement>('[data-act]');
        if (target?.dataset.act) onAct(target.dataset.act);
      }}
    >
      {lines.map((line, i) => (
        <div key={i} className="row">
          {line.map((s, j) =>
            s.href ? (
              <a key={j} className={s.c} href={s.href} target="_blank" rel="noreferrer">
                {s.t}
              </a>
            ) : s.act ? (
              <button key={j} type="button" className={`act ${s.c ?? ''}`} data-act={s.act} tabIndex={s.act.startsWith('seek:') ? -1 : 0}>
                {s.t}
              </button>
            ) : s.c ? (
              <span key={j} className={s.c}>
                {s.t}
              </span>
            ) : (
              s.t
            ),
          )}
          {'\n'}
        </div>
      ))}
    </pre>
  );
}
