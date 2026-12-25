import { ButtonHTMLAttributes } from 'react';
import './OctagonButton.css';

interface Props
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  /** Text colours, matching the BW button in that spot */
  tone?: 'bag' | 'pokemon';
}

export function OctagonButton({
  children,
  tone = 'pokemon',
  type = 'button',
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={`octagon-button octagon-button--${tone}`}
      {...props}
    >
      <span className="octagon-button__label">
        <span className="octagon-button__outline" aria-hidden>
          {children}
        </span>
        <span className="octagon-button__fill">{children}</span>
      </span>
    </button>
  );
}
