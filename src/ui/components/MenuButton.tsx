import { ButtonHTMLAttributes } from 'react';
import './MenuButton.css';

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'>;

export function MenuButton({ children, type = 'button', ...props }: Props) {
  return (
    <button type={type} className="menu-button" {...props}>
      <span className="bw-text">{children}</span>
    </button>
  );
}
