import Svg, {Circle, Path, Rect} from 'react-native-svg';

import {palette} from '../design-system/theme/tokens';

/** Stroke icons copied from the mockups (24×24 viewBox, 2px stroke). */
export type IconName =
  | 'home'
  | 'members'
  | 'accounts'
  | 'packages'
  | 'chevronLeft'
  | 'chevronRight'
  | 'pencil'
  | 'lock'
  | 'history'
  | 'arrowRight'
  | 'plus'
  | 'minus'
  | 'search'
  | 'phone'
  | 'whatsapp'
  | 'clock'
  | 'bell'
  | 'calendar'
  | 'info'
  | 'download'
  | 'check'
  | 'pause'
  | 'play';

type IconProps = {name: IconName; size?: number; color?: string};

function shapes(name: IconName) {
  switch (name) {
    case 'home':
      return <Path d="M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />;
    case 'members':
      return (
        <>
          <Circle cx="9" cy="8" r="4" />
          <Path d="M1 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
          <Path d="M17 4a4 4 0 0 1 0 8" />
          <Path d="M23 21v-1a6 6 0 0 0-4-5.6" />
        </>
      );
    case 'accounts':
      return (
        <>
          <Rect x="2" y="6" width="20" height="14" rx="2" />
          <Path d="M2 10h20" />
          <Path d="M16 15h2" />
        </>
      );
    case 'packages':
      return <Path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />;
    case 'chevronLeft':
      return <Path d="M15 6l-6 6 6 6" />;
    case 'chevronRight':
      return <Path d="M9 6l6 6-6 6" />;
    case 'pencil':
      return <Path d="M4 20h4L19 9l-4-4L4 16z" />;
    case 'lock':
      return (
        <>
          <Rect x="4" y="11" width="16" height="10" rx="2" />
          <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </>
      );
    case 'history':
      return (
        <>
          <Path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
          <Path d="M3 3v5h5" />
          <Path d="M12 7v5l3 2" />
        </>
      );
    case 'arrowRight':
      return <Path d="M5 12h14M13 6l6 6-6 6" />;
    case 'plus':
      return <Path d="M12 5v14M5 12h14" />;
    case 'minus':
      return <Path d="M5 12h14" />;
    case 'search':
      return (
        <>
          <Circle cx="11" cy="11" r="7" />
          <Path d="M20 20l-3.5-3.5" />
        </>
      );
    case 'phone':
      return (
        <Path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
      );
    case 'whatsapp':
      return <Path d="M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z" />;
    case 'clock':
      return (
        <>
          <Circle cx="12" cy="12" r="9" />
          <Path d="M12 7v5l3 2" />
        </>
      );
    case 'bell':
      return (
        <>
          <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <Path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
        </>
      );
    case 'calendar':
      return (
        <>
          <Rect x="3" y="5" width="18" height="16" rx="2" />
          <Path d="M16 3v4M8 3v4M3 10h18" />
        </>
      );
    case 'download':
      return <Path d="M12 3v12M7 10l5 5 5-5M4 19h16" />;
    case 'info':
      return (
        <>
          <Circle cx="12" cy="12" r="9" />
          <Path d="M12 8v4M12 16h.01" />
        </>
      );
    case 'check':
      return <Path d="M20 6L9 17l-5-5" />;
    case 'pause':
      return <Path d="M9 5v14M15 5v14" />;
    case 'play':
      return <Path d="M7 4l13 8-13 8z" />;
  }
}

export function Icon({name, size = 22, color = palette.ink}: IconProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
      importantForAccessibility="no-hide-descendants">
      {shapes(name)}
    </Svg>
  );
}
