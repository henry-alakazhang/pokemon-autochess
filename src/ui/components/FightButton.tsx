import { ButtonHTMLAttributes } from 'react';
import './FightButton.css';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'>;

export function FightButton({ children, type = 'button', ...props }: Props) {
  return (
    <button type={type} className="fight-button" {...props}>
      <span className="fight-button__label">{children}</span>
    </button>
  );
}
