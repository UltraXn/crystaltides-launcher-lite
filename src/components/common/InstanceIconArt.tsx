import React, { useEffect, useState } from 'react';
import { Box, Feather, Flame, Shield, Sparkles, Sword } from '../icons';
import { getBlockImage } from '../../services/blockTextureService';
import { BLOCK_ICONS, getLoaderIcon, isCustomIcon, type BlockIcon } from '../../utils/instanceIcon';
import { LoaderLogo } from './LoaderIcons';

const FALLBACK_ICONS = {
  cube: Box,
  sword: Sword,
  shield: Shield,
  crystal: Sparkles,
  flame: Flame,
  feather: Feather,
};

const toBlockIcon = (icon: string): BlockIcon =>
  BLOCK_ICONS.find((block) => block === icon) ?? 'cube';

const BlockArt: React.FC<{ icon: BlockIcon; size: number }> = ({ icon, size }) => {
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getBlockImage(icon).then((image) => {
      if (active) setSrc(image);
    });
    return () => {
      active = false;
    };
  }, [icon]);

  if (src) return <img src={src} alt="" width={size} height={size} draggable={false} />;
  const Fallback = FALLBACK_ICONS[icon];
  return <Fallback size={Math.round(size * 0.75)} aria-hidden="true" />;
};

interface InstanceIconArtProps {
  icon: string;
  size: number;
}

export const InstanceIconArt: React.FC<InstanceIconArtProps> = ({ icon, size }) => {
  const loader = getLoaderIcon(icon);
  const renderArt = () => {
    if (isCustomIcon(icon)) {
      return <img src={icon} alt="" className="instance-icon-custom" draggable={false} />;
    }
    if (loader) return <LoaderLogo type={loader} size={size} />;
    return <BlockArt icon={toBlockIcon(icon)} size={size} />;
  };
  return (
    <span className="instance-icon-art" style={{ width: size, height: size }}>
      {renderArt()}
    </span>
  );
};
