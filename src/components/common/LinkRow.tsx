import React from 'react';
import { ExternalLink } from '../icons';

interface LinkRowProps {
  href: string;
  title: string;
  description?: string;
  icon?: React.ReactNode;
}

/** Fila que abre una página en el navegador. */
export const LinkRow: React.FC<LinkRowProps> = ({ href, title, description, icon }) => (
  <a className="ui-row" href={href} target="_blank" rel="noopener noreferrer">
    {icon}
    <div className="ui-row-text">
      <h3>{title}</h3>
      {description && <p>{description}</p>}
    </div>
    <ExternalLink size={18} />
  </a>
);
