import React, { useState } from 'react';
import { User } from '../icons';

interface AccountAvatarProps {
  account: { skinUrl?: string; uuid?: string; username: string; type?: string };
  /** Resolución que se pide al servicio de avatares. */
  resolution: number;
  iconSize: number;
}

const EMPTY_UUID = '00000000-0000-0000-0000-000000000000';

const resolveAvatarUrl = (
  { skinUrl, uuid, username, type }: AccountAvatarProps['account'],
  resolution: number,
): string | null => {
  if (skinUrl) return skinUrl;
  // El UUID de una cuenta sin conexión se genera aquí y el servicio no lo conoce.
  if (type === 'guest') {
    return `https://mc-heads.net/avatar/${encodeURIComponent(username)}/${resolution}`;
  }
  if (uuid && uuid !== EMPTY_UUID) return `https://mc-heads.net/avatar/${uuid}/${resolution}`;
  return null;
};

/** Cara de la skin; si no carga (sin internet, por ejemplo) muestra un icono. */
export const AccountAvatar: React.FC<AccountAvatarProps> = ({ account, resolution, iconSize }) => {
  const url = resolveAvatarUrl(account, resolution);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (!url || url === failedUrl) {
    return <User size={iconSize} color="var(--text-secondary)" />;
  }
  return (
    <img
      src={url}
      alt={account.username}
      className="skin-head-img"
      onError={() => setFailedUrl(url)}
    />
  );
};
