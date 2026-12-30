import type { CSSProperties } from 'react';
import './ExpBar.css';

interface Props {
  value: number;
  max?: number;
  chunkSize?: number;
}

export function ExpBar({ value, max, chunkSize }: Props) {
  // note: do not round (we can have partial chunks)
  const chunks = max && chunkSize ? max / chunkSize : 1;
  const style = {
    '--chunks': chunks,
    '--filled': max ? Math.min(value / max, 1) : 1,
  } as CSSProperties;
  return (
    <span className="exp-bar" style={style}>
      <span className="exp-bar__track" />
    </span>
  );
}
