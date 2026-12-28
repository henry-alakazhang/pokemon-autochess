import { ButtonHTMLAttributes } from 'react';
import './CornerButton.css';

interface Props
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  /** Text colours, matching the BW button in that spot */
  tone?: 'bag' | 'pokemon' | 'run';
  /** Which corner of its container the button sits in. The cut edge faces inwards. */
  corner?: 'bottom-left' | 'bottom-right';
}

export function CornerButton({
  children,
  tone = 'pokemon',
  corner = 'bottom-right',
  type = 'button',
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={`corner-button corner-button--${tone} corner-button--${corner}`}
      {...props}
    >
      <span className="corner-button__label">
        {typeof children === 'string' ? (
          <>
            <span className="corner-button__outline" aria-hidden>
              {children}
            </span>
            <span className="corner-button__fill">{children}</span>
          </>
        ) : (
          <span className="corner-button__content">{children}</span>
        )}
      </span>
    </button>
  );
}
