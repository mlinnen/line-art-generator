import type { StyleId } from '../lib/styles';

interface StyleIconProps {
  styleId: StyleId;
  size?: number;
}

export function StyleIcon({ styleId, size = 32 }: StyleIconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 40 40',
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (styleId) {
    case 'bold-kids':
      return (
        <svg {...common}>
          <circle cx="20" cy="20" r="10" strokeWidth="3.2" />
          <path d="M20 4v4M20 32v4M4 20h4M32 20h4M8.7 8.7l2.8 2.8M28.5 28.5l2.8 2.8M31.3 8.7l-2.8 2.8M11.5 28.5l-2.8 2.8" strokeWidth="3" />
        </svg>
      );
    case 'classic-book':
      return (
        <svg {...common}>
          <path d="M20 33V17" strokeWidth="1.9" />
          <path d="M20 17c-6 0-10-4.2-10-9.5 4.8 0 9.5 2.5 10 9.5Z" strokeWidth="1.9" />
          <path d="M20 17c6 0 10-4.2 10-9.5-4.8 0-9.5 2.5-10 9.5Z" strokeWidth="1.9" />
          <path d="M20 26c-4.5 0-8-2.8-8-6.8 4 0 7.5 1.8 8 6.8Z" strokeWidth="1.9" />
          <path d="M20 26c4.5 0 8-2.8 8-6.8-4 0-7.5 1.8-8 6.8Z" strokeWidth="1.9" />
          <path d="M12 33h16" strokeWidth="1.9" />
        </svg>
      );
    case 'kawaii-cute':
      return (
        <svg {...common}>
          <path d="M10 17l-1.5-8 7.5 4.2a12.5 12.5 0 0 1 8 0L31.5 9 30 17a11.5 11.5 0 0 1-20 11.5A11.5 11.5 0 0 1 10 17Z" strokeWidth="2.1" />
          <circle cx="15.5" cy="21" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="24.5" cy="21" r="1.6" fill="currentColor" stroke="none" />
          <path d="M18 24.5c.8 1.1 3.2 1.1 4 0" strokeWidth="1.8" />
        </svg>
      );
    case 'mandala-zentangle':
      return (
        <svg {...common}>
          <circle cx="20" cy="20" r="14" strokeWidth="1.4" />
          <circle cx="20" cy="20" r="5" strokeWidth="1.4" />
          <path d="M20 6c3.2 4 3.2 8 0 9-3.2-1-3.2-5 0-9Z" strokeWidth="1.3" />
          <path d="M20 34c3.2-4 3.2-8 0-9-3.2 1-3.2 5 0 9Z" strokeWidth="1.3" />
          <path d="M6 20c4-3.2 8-3.2 9 0-1 3.2-5 3.2-9 0Z" strokeWidth="1.3" />
          <path d="M34 20c-4-3.2-8-3.2-9 0 1 3.2 5 3.2 9 0Z" strokeWidth="1.3" />
          <path d="M10.1 10.1c4.5 1.1 6.7 3.3 6.2 6.2-2.9.5-5.1-1.7-6.2-6.2Z" strokeWidth="1.3" />
          <path d="M29.9 29.9c-4.5-1.1-6.7-3.3-6.2-6.2 2.9-.5 5.1 1.7 6.2 6.2Z" strokeWidth="1.3" />
          <path d="M29.9 10.1c-1.1 4.5-3.3 6.7-6.2 6.2-.5-2.9 1.7-5.1 6.2-6.2Z" strokeWidth="1.3" />
          <path d="M10.1 29.9c1.1-4.5 3.3-6.7 6.2-6.2.5 2.9-1.7 5.1-6.2 6.2Z" strokeWidth="1.3" />
        </svg>
      );
    case 'stained-glass':
      return (
        <svg {...common}>
          <path d="M9 34V18a11 11 0 0 1 22 0v16H9Z" strokeWidth="2.3" />
          <path d="M20 7v27M9 20h22M11.5 12l8.5 8 8.5-8M9 30l11-10 11 10" strokeWidth="1.6" />
        </svg>
      );
    case 'whimsical-storybook':
      return (
        <svg {...common}>
          <path d="M25.5 24.5A10 10 0 1 1 15.5 8.5a8.2 8.2 0 0 0 10 16Z" strokeWidth="1.8" />
          <path d="M29 10l1.1 2.7L33 13.8l-2.9 1.1L29 17.6l-1.1-2.7-2.9-1.1 2.9-1.1L29 10Z" strokeWidth="1.5" />
          <circle cx="31.5" cy="24" r="1.4" strokeWidth="1.4" />
          <path d="M12 33c3-2.5 7-2.5 10 0s7 2.5 10 0" strokeWidth="1.6" />
        </svg>
      );
    case 'botanical-ink':
      return (
        <svg {...common}>
          <path d="M10 32C11 16 19 8 31 8c-1 13-9 22-21 24Z" strokeWidth="1.6" />
          <path d="M10 32c6-6 13-13 21-24" strokeWidth="1.4" />
          <path d="M15 26l-1.5-6.5M20 21l-1-6M20 21l6 1M15 26l6.5.5" strokeWidth="1.2" />
        </svg>
      );
    case 'comic-manga':
      return (
        <svg {...common}>
          <path d="M20 6l3.4 9.1L33 12l-5.6 8 6.6 7-9.6-1.4L20 34l-3.6-8.4L6.8 27l6.6-7L7.8 12l9.6 3.1L20 6Z" strokeWidth="2.1" />
        </svg>
      );
  }
}
