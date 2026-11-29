import { useMemo, type CSSProperties } from 'react';
import { useTelegramSDK } from '@/hooks/useTelegramSDK';

// SDK signals follow safe_area_changed, content_safe_area_changed and viewport_changed.
// Portals need these values too: they do not inherit the event root's variables.
export function useSnowViewport(): CSSProperties {
  const {
    isTelegramWebApp,
    safeAreaInset,
    contentSafeAreaInset,
    viewportHeight,
    viewportStableHeight,
  } = useTelegramSDK();
  return useMemo(() => {
    const styles: Record<string, string> = {};
    for (const edge of ['top', 'right', 'bottom', 'left'] as const) {
      const device = isTelegramWebApp ? Math.max(0, safeAreaInset[edge]) : 0;
      const content = isTelegramWebApp ? Math.max(0, contentSafeAreaInset[edge]) : 0;
      // Content insets are inside the device-safe rectangle. env is a fallback
      // for the same device inset, so it must not be added a second time.
      styles[`--sm-safe-${edge}`] =
        `calc(max(env(safe-area-inset-${edge}, 0px), ${device}px) + ${content}px)`;
    }
    styles['--sm-viewport'] =
      isTelegramWebApp && (viewportHeight || viewportStableHeight) > 0
        ? `${viewportHeight || viewportStableHeight}px`
        : '100dvh';
    return styles as CSSProperties;
  }, [isTelegramWebApp, safeAreaInset, contentSafeAreaInset, viewportHeight, viewportStableHeight]);
}
