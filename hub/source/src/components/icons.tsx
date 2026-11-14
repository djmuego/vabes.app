/**
 * Small inline icon set (16×16 grid, 1.6 stroke, currentColor). No icon font, no network.
 * Status icons have distinct shapes so a status never depends on colour alone.
 */
import type { ReactNode, SVGProps } from 'react';
import type { StatusKey } from '../adapter/types';

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 16, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export const IconWorking = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.2 3.6v8.8l7-4.4z" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconIdle = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.6" />
    <path d="M8 5.1v3.1l2 1.3" />
  </Svg>
);
export const IconPaused = (p: IconProps) => (
  <Svg {...p} strokeWidth={2.2}>
    <path d="M5.6 4.2v7.6M10.4 4.2v7.6" />
  </Svg>
);
export const IconLimit = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.7 11.4a5.6 5.6 0 1 1 10.6 0" />
    <path d="M8 9.2l3.5-2.6" />
    <circle cx="8" cy="9.4" r=".9" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconHelp = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2.5 14.2 13.2H1.8z" />
    <path d="M8 6.5v3.1" />
    <circle cx="8" cy="11.4" r=".75" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconOff = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 2.4v5.2" />
    <path d="M4.5 4.6a5 5 0 1 0 7 0" />
  </Svg>
);
export const IconNoData = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.6" strokeDasharray="2.2 2" />
    <path d="M6.5 6.5a1.6 1.6 0 1 1 2.2 1.5c-.5.2-.7.5-.7 1" />
    <circle cx="8" cy="11" r=".7" fill="currentColor" stroke="none" />
  </Svg>
);

const STATUS_ICONS: Record<StatusKey, (p: IconProps) => JSX.Element> = {
  working: IconWorking,
  idle: IconIdle,
  paused: IconPaused,
  limit: IconLimit,
  help: IconHelp,
  off: IconOff,
  nodata: IconNoData,
};

export function StatusIcon({ status, ...rest }: IconProps & { status: StatusKey }) {
  const Icon = STATUS_ICONS[status];
  return <Icon {...rest} />;
}

export const IconInfo = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="5.8" />
    <path d="M8 7.3v3.6" />
    <circle cx="8" cy="5.2" r=".75" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconTerminal = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.8" y="2.8" width="12.4" height="10.4" rx="2" />
    <path d="M4.6 6.2 6.6 8l-2 1.8M8.4 10h3" />
  </Svg>
);
export const IconPin = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 2.5h4l-.6 3.6 2.3 2.3H4.3l2.3-2.3z" />
    <path d="M8 8.4v5.1" />
  </Svg>
);
export const IconUnpin = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 2.5h4l-.6 3.6 2.3 2.3H4.3l2.3-2.3z" />
    <path d="M8 8.4v5.1M2.5 2.5l11 11" />
  </Svg>
);
export const IconEyeOff = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.2 8s2.2-4.2 5.8-4.2c1.1 0 2 .3 2.9.8M13.8 8s-.8 1.6-2.3 2.8c-1 .8-2.2 1.4-3.5 1.4-1.2 0-2.2-.4-3-.9" />
    <path d="M6.6 9.4a2 2 0 0 0 2.8-2.8M2.5 13.5l11-11" />
  </Svg>
);
export const IconPlay = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.2 3.6v8.8l7-4.4z" />
  </Svg>
);
export const IconPause = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.8 4v8M10.2 4v8" />
  </Svg>
);
export const IconRestart = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13 8a5 5 0 1 1-1.5-3.6" />
    <path d="M11.8 2.3v2.4H9.4" />
  </Svg>
);
export const IconClose = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 4l8 8M12 4l-8 8" />
  </Svg>
);
export const IconSun = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="2.8" />
    <path d="M8 1.6v1.5M8 12.9v1.5M1.6 8h1.5M12.9 8h1.5M3.5 3.5l1 1M11.5 11.5l1 1M3.5 12.5l1-1M11.5 4.5l1-1" />
  </Svg>
);
export const IconMoon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8z" />
  </Svg>
);
export const IconFit = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.5 5.5v-3h3M10.5 2.5h3v3M13.5 10.5v3h-3M5.5 13.5h-3v-3" />
    <rect x="5.5" y="5.5" width="5" height="5" rx="1" />
  </Svg>
);
export const IconReset = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 8a5 5 0 1 0 1.5-3.6" />
    <path d="M4.2 2.3v2.4h2.4" />
    <circle cx="8" cy="8" r="1" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconMap = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="3.6" r="1.6" />
    <circle cx="3.6" cy="12" r="1.6" />
    <circle cx="12.4" cy="12" r="1.6" />
    <path d="M7.2 5 4.4 10.6M8.8 5l2.8 5.6" />
  </Svg>
);
export const IconList = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.6 4h8M5.6 8h8M5.6 12h8" />
    <circle cx="2.6" cy="4" r=".8" fill="currentColor" stroke="none" />
    <circle cx="2.6" cy="8" r=".8" fill="currentColor" stroke="none" />
    <circle cx="2.6" cy="12" r=".8" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconChevron = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 10 8 6.5l3.5 3.5" />
  </Svg>
);
export const IconMemory = (p: IconProps) => (
  <Svg {...p}>
    <rect x="1.8" y="4.4" width="12.4" height="7" rx="1.4" />
    <path d="M4.6 7v1.8M7 7v1.8M9.4 7v1.8M11.8 7v1.8M4 11.4v1.4M12 11.4v1.4" />
  </Svg>
);
export const IconCpu = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="4" width="8" height="8" rx="1.4" />
    <path d="M6.5 1.8V4M9.5 1.8V4M6.5 12v2.2M9.5 12v2.2M1.8 6.5H4M1.8 9.5H4M12 6.5h2.2M12 9.5h2.2" />
  </Svg>
);
export const IconRelease = (p: IconProps) => (
  <Svg {...p}>
    <path d="M8 10.6V2.8M5 5.6 8 2.6l3 3" />
    <path d="M2.8 10.2v1.6c0 .9.7 1.6 1.6 1.6h7.2c.9 0 1.6-.7 1.6-1.6v-1.6" />
  </Svg>
);
export const IconStar = (p: IconProps) => (
  <Svg {...p}>
    <path d="m8 2.3 1.7 3.6 3.9.5-2.9 2.7.8 3.9L8 11.1 4.5 13l.8-3.9-2.9-2.7 3.9-.5z" fill="currentColor" strokeWidth={1} />
  </Svg>
);
export const IconStop = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4.2" y="4.2" width="7.6" height="7.6" rx="1.4" />
  </Svg>
);
export const IconSnapshot = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2.4 5.6c0-.9.7-1.6 1.6-1.6h1.4l1.1-1.4h3l1.1 1.4H12c.9 0 1.6.7 1.6 1.6v5.8c0 .9-.7 1.6-1.6 1.6H4c-.9 0-1.6-.7-1.6-1.6z" />
    <circle cx="8" cy="8.3" r="2.3" />
  </Svg>
);
export const IconLive = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none" />
    <path d="M5.2 5.2a4 4 0 0 0 0 5.6M10.8 5.2a4 4 0 0 1 0 5.6M3.2 3.2a6.8 6.8 0 0 0 0 9.6M12.8 3.2a6.8 6.8 0 0 1 0 9.6" />
  </Svg>
);
export const IconEye = (p: IconProps) => (
  <Svg {...p}>
    <path d="M1.8 8S4 3.8 8 3.8 14.2 8 14.2 8 12 12.2 8 12.2 1.8 8 1.8 8z" />
    <circle cx="8" cy="8" r="2" />
  </Svg>
);
export const IconLegend = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.2" y="2.6" width="11.6" height="10.8" rx="2" />
    <path d="M5 6h1M8 6h3M5 8.6h1M8 8.6h3M5 11.1h1M8 11.1h3" />
  </Svg>
);
export const IconLock = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.4" y="7" width="9.2" height="6.6" rx="1.6" />
    <path d="M5.4 7V5.2a2.6 2.6 0 0 1 5.2 0V7" />
  </Svg>
);
export const IconArrowRight = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 8h9.5M9.2 4.7 12.5 8l-3.3 3.3" />
  </Svg>
);
