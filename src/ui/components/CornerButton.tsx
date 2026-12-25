import { ButtonHTMLAttributes } from 'react';
import './CornerButton.css';

interface Props
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  /** Text colours, matching the BW button in that spot */
  tone?: 'bag' | 'pokemon';
}

export function CornerButton({
  children,
  tone = 'pokemon',
  type = 'button',
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={`corner-button corner-button--${tone}`}
      {...props}
    >
      <span className="corner-button__label">
        <span className="corner-button__outline" aria-hidden>
          {children}
        </span>
        <span className="corner-button__fill">{children}</span>
      </span>
    </button>
  );
}
