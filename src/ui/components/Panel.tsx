import { HTMLAttributes } from 'react';
import './Panel.css';

export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={className ? `panel ${className}` : 'panel'} {...props} />
  );
}
