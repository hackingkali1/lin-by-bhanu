import React from 'react';

export type LinIconName =
  | 'AddToQueue'
  | 'Album'
  | 'ArrowLeft'
  | 'Artist'
  | 'BarChart'
  | 'Check'
  | 'ChevronDown'
  | 'Close'
  | 'Download'
  | 'Driving'
  | 'Edit'
  | 'Equalizer'
  | 'GripHorizontal'
  | 'Heart'
  | 'HeartFilled'
  | 'Moon'
  | 'MoreVertical'
  | 'Offline'
  | 'Pause'
  | 'Pin'
  | 'Play'
  | 'PlayNext'
  | 'PlaylistAdd'
  | 'Plus'
  | 'RadioMix'
  | 'Repeat'
  | 'Search'
  | 'Settings'
  | 'Share'
  | 'Shuffle'
  | 'SkipBack'
  | 'SkipForward'
  | 'SleepTimer'
  | 'Sun'
  | 'Tag'
  | 'Trash';

interface IconSpec {
  d: string;
  filled?: boolean;
}

/**
 * Exact 24x24 vector path definitions extracted from LinIcons in app-debug.apk.
 */
const ICON_SPECS: Record<LinIconName, IconSpec> = {
  AddToQueue: { d: 'M4 6 L20 6 M4 12 L14 12 M4 18 L14 18 M19 12 L19 20 M15 16 L23 16' },
  Album: { d: 'M3 3 L21 3 L21 21 L3 21 Z M12 9 A3 3 0 1 1 11.99 9' },
  ArrowLeft: { d: 'M19 12 L5 12 M12 19 L5 12 L12 5' },
  Artist: { d: 'M12 4 A4 4 0 1 1 11.99 4 M4 20 L4 17 L8 15 L16 15 L20 17 L20 20' },
  BarChart: { d: 'M3 20 L21 20 M6 20 L6 12 M11 20 L11 6 M16 20 L16 9' },
  Check: { d: 'M4 12 L9 17 L20 6' },
  ChevronDown: { d: 'M6 9 L12 15 L18 9' },
  Close: { d: 'M18 6 L6 18 M6 6 L18 18' },
  Download: { d: 'M12 3 L12 15 M7 10 L12 15 L17 10 M4 19 L20 19' },
  Driving: {
    d: 'M12 3 A9 9 0 1 1 11.99 3 M12 10 A2 2 0 1 1 11.99 10 M5 11 L10 11 M14 11 L19 11 M12 14 L12 21',
  },
  Edit: { d: 'M12 20 L21 20 M16.5 3.5 L20.5 7.5 L7 21 L3 21 L3 17 Z' },
  Equalizer: { d: 'M4 20 L4 10 M9 20 L9 4 M14 20 L14 13 M19 20 L19 7' },
  GripHorizontal: {
    filled: true,
    d: 'M4 8 L6 8 L6 10 L4 10 Z M11 8 L13 8 L13 10 L11 10 Z M18 8 L20 8 L20 10 L18 10 Z M4 14 L6 14 L6 16 L4 16 Z M11 14 L13 14 L13 16 L11 16 Z M18 14 L20 14 L20 16 L18 16 Z',
  },
  Heart: { d: 'M12 20 L4 12 L4 7 L7 4 L10 4 L12 6 L14 4 L17 4 L20 7 L20 12 Z' },
  HeartFilled: {
    filled: true,
    d: 'M12 20 L4 12 L4 7 L7 4 L10 4 L12 6 L14 4 L17 4 L20 7 L20 12 Z',
  },
  Moon: { d: 'M21 12.79 A9 9 0 1 1 11.21 3 A7 7 0 0 0 21 12.79 Z' },
  MoreVertical: {
    filled: true,
    d: 'M11 4 L13 4 L13 6 L11 6 Z M11 11 L13 11 L13 13 L11 13 Z M11 18 L13 18 L13 20 L11 20 Z',
  },
  Offline: { d: 'M2 2 L22 22 M8.5 16.5 L12 20 L15.5 16.5 M5 13 L12 13 M16 9 L20 9' },
  Pause: { filled: true, d: 'M6 4 L10 4 L10 20 L6 20 Z M14 4 L18 4 L18 20 L14 20 Z' },
  Pin: { d: 'M12 17 L12 22 M9 4 L15 4 L14 11 L17 14 L17 17 L7 17 L7 14 L10 11 Z' },
  Play: { filled: true, d: 'M6 4 L20 12 L6 20 Z' },
  PlayNext: { d: 'M4 6 L16 6 M4 12 L16 12 M4 18 L12 18 M16 15 L21 18 L16 21 Z' },
  PlaylistAdd: { d: 'M3 6 L15 6 M3 12 L15 12 M3 18 L11 18 M18 14 L18 22 M14 18 L22 18' },
  Plus: { d: 'M12 4 L12 20 M4 12 L20 12' },
  RadioMix: { d: 'M12 10 A2 2 0 1 1 11.99 10 M7 7 L7 17 M17 7 L17 17 M3 4 L3 20 M21 4 L21 20' },
  Repeat: { d: 'M17 2 L21 6 L17 10 M3 11 L3 6 L21 6 M7 22 L3 18 L7 14 M21 13 L21 18 L3 18' },
  Search: { d: 'M11 3 A8 8 0 1 1 10.99 3 M21 21 L16.65 16.65' },
  Settings: { d: 'M4 6 L20 6 M4 12 L20 12 M4 18 L20 18 M9 4 L9 8 M15 10 L15 14 M10 16 L10 20' },
  Share: { d: 'M12 14 L12 3 M8 7 L12 3 L16 7 M4 14 L4 20 L20 20 L20 14' },
  Shuffle: { d: 'M16 4 L20 4 L20 8 M4 20 L20 4 M16 20 L20 20 L20 16 M14 14 L20 20 M4 4 L10 10' },
  SkipBack: { d: 'M19 20 L9 12 L19 4 Z M5 19 L5 5' },
  SkipForward: { d: 'M5 4 L15 12 L5 20 Z M19 5 L19 19' },
  SleepTimer: { d: 'M12 4 A8 8 0 1 1 11.99 4 M12 7 L12 12 L16 14' },
  Sun: {
    d: 'M12 7 A5 5 0 1 1 11.99 7 M12 1 L12 3 M12 21 L12 23 M4.22 4.22 L5.64 5.64 M18.36 18.36 L19.78 19.78 M1 12 L3 12 M21 12 L23 12 M4.22 19.78 L5.64 18.36 M18.36 5.64 L19.78 4.22',
  },
  Tag: { d: 'M4 9 L20 9 M4 15 L20 15 M10 3 L8 21 M16 3 L14 21' },
  Trash: { d: 'M3 6 L21 6 M19 6 L19 20 L5 20 L5 6 M9 6 L9 3 L15 3 L15 6' },
};

export interface LinIconProps {
  name: LinIconName;
  size?: number;
  className?: string;
  color?: string;
  strokeWidth?: number;
}

export const LinIcon: React.FC<LinIconProps> = ({
  name,
  size = 18,
  className = '',
  color = 'currentColor',
  strokeWidth = 2,
}) => {
  const spec = ICON_SPECS[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={spec.filled ? color : 'none'}
      stroke={spec.filled ? 'none' : color}
      strokeWidth={spec.filled ? 0 : strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={spec.d} />
    </svg>
  );
};
