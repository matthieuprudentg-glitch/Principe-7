import { useCallback } from 'react';
import { useWebHaptics } from 'web-haptics/react';

export type HapticKind = 'tap' | 'selection' | 'success' | 'error' | 'warning' | 'heavy';

/**
 * Centralized haptic feedback hook (zero sound anywhere in the app).
 * Wraps `web-haptics/react` and respects the user's `hapticsEnabled` setting.
 */
export function useAppHaptics(enabled: boolean): {
  fire: (kind?: HapticKind) => void;
} {
  const { trigger } = useWebHaptics();

  const fire = useCallback(
    (kind: HapticKind = 'tap') => {
      if (!enabled) return;
      try {
        switch (kind) {
          case 'success':
            trigger('success');
            break;
          case 'error':
            trigger('error');
            break;
          case 'warning':
            trigger('warning');
            break;
          case 'heavy':
            trigger('heavy');
            break;
          case 'selection':
            trigger('selection');
            break;
          case 'tap':
          default:
            trigger('light');
            break;
        }
      } catch {
        // Graceful no-op on unsupported browsers/devices
      }
    },
    [enabled, trigger]
  );

  return { fire };
}
