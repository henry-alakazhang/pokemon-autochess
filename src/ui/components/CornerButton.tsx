import { ButtonHTMLAttributes } from 'react';
import './CornerButton.css';

interface Props
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  tone?: 'bag' | 'pokemon' | 'run';
  /** Which corner the button is in */
  corner?: 'bottom-left' | 'bottom-right';
}

export function CornerButtonLabel({ text }: { text: string }) {
  return (
    <span className="corner-button__label">
      <span className="corner-button__outline" aria-hidden>
        {text}
      </span>
      <span className="corner-button__fill">{text}</span>
    </span>
  );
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
      <span className="corner-button__content">{children}</span>
    </button>
  );
}
