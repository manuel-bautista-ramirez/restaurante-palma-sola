import * as LucideIcons from 'lucide-react';
import { getLucideIcon } from './IconMap';

interface IconProps {
  icon: string;
  className?: string;
  width?: number | string;
  height?: number | string;
  style?: React.CSSProperties;
}

export default function Icon({ icon, className = '', width = 24, height = 24, style }: IconProps) {
  const lucideIconName = getLucideIcon(icon);

  if (!lucideIconName) {
    console.warn(`Icon "${icon}" not found in icon map`);
    return null;
  }

  const LucideIcon = LucideIcons[lucideIconName] as React.ComponentType<{
    className?: string;
    width?: number | string;
    height?: number | string;
    style?: React.CSSProperties;
  }>;

  if (!LucideIcon) {
    console.warn(`Lucide icon component "${lucideIconName}" not found for icon "${icon}"`);
    return null;
  }

  return <LucideIcon className={className} width={width} height={height} style={style} />;
}
