export interface GameTypeBadgeStyle {
  label: string;
  background: string;
  color: string;
}

export interface GameTypeLabels {
  hardcore?: string;
  creative?: string;
  survival?: string;
}

export const getGameTypeBadge = (
  hardcore?: boolean,
  gameType?: number,
  labels?: GameTypeLabels,
): GameTypeBadgeStyle => {
  if (hardcore) {
    return {
      label: labels?.hardcore ?? 'Hardcore',
      background: 'rgba(239, 68, 68, 0.2)',
      color: 'var(--danger)',
    };
  }
  if (gameType === 1) {
    return {
      label: labels?.creative ?? 'Creativo',
      background: 'rgba(56, 189, 248, 0.2)',
      color: 'var(--accent-text)',
    };
  }
  return {
    label: labels?.survival ?? 'Supervivencia',
    background: 'rgba(34, 197, 94, 0.2)',
    color: 'var(--success)',
  };
};
