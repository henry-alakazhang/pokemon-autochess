import { ButtonHTMLAttributes, useId } from 'react';
import './PartySlot.css';

/** Size of the corner cut on the outside edge */
const CUT = 10;

/** Points of the slot's octagon, inset `inset` px from the outside edge */
function octagon(width: number, height: number, inset: number) {
  // moving a 45 degree corner in by `inset` shortens it by inset * (2 - sqrt 2) along each side
  const c = CUT - inset * (2 - Math.SQRT2);
  const [l, t, r, b] = [inset, inset, width - inset, height - inset];
  return [
    [l + c, t],
    [r - c, t],
    [r, t + c],
    [r, b - c],
    [r - c, b],
    [l + c, b],
    [l, b - c],
    [l, t + c],
  ]
    .map((point) => point.join(','))
    .join(' ');
}

interface Props
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  width: number;
  height: number;
  /** Uses the lighter highlighted fill */
  selected?: boolean;
}

/**
 * A Pokemon slot from the BW party screen: an octagon with three edge lines
 * around a see-through fill and a diagonal sheen.
 */
export function PartySlot({
  width,
  height,
  selected,
  children,
  type = 'button',
  style,
  ...props
}: Props) {
  const sheenId = `party-slot-sheen-${useId().replace(/[^\w-]/g, '')}`;
  const fill = octagon(width, height, 6);

  return (
    <button
      type={type}
      className={selected ? 'party-slot party-slot--selected' : 'party-slot'}
      style={{ ...style, width, height }}
      {...props}
    >
      <svg
        className="party-slot__frame"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        shapeRendering="crispEdges"
        aria-hidden
      >
        <defs>
          <linearGradient id={sheenId} x1="0" y1="0" x2="1" y2="0.45">
            <stop offset="0.58" className="party-slot__sheen-clear" />
            <stop offset="0.58" className="party-slot__sheen" />
            <stop offset="0.72" className="party-slot__sheen" />
            <stop offset="0.72" className="party-slot__sheen-clear" />
          </linearGradient>
        </defs>
        <polygon className="party-slot__fill" points={fill} />
        <polygon fill={`url(#${sheenId})`} points={fill} />
        <polygon
          className="party-slot__line party-slot__line--outline"
          points={octagon(width, height, 1)}
        />
        <polygon
          className="party-slot__line party-slot__line--edge"
          points={octagon(width, height, 3)}
        />
        <polygon
          className="party-slot__line party-slot__line--inner"
          points={octagon(width, height, 5)}
        />
      </svg>
      <span className="party-slot__content">{children}</span>
    </button>
  );
}
