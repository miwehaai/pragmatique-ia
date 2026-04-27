import { useState, useEffect, useCallback, useRef } from "react";

interface UseSessionTimeoutOptions {
  timeoutMinutes: number;
  warningMinutes?: number; // Show warning X minutes before logout
  onTimeout: () => void;
  onWarning?: () => void;
  enabled?: boolean;
}

interface UseSessionTimeoutReturn {
  remainingSeconds: number;
  isWarningShown: boolean;
  resetTimer: () => void;
  extendSession: () => void;
}

export function useSessionTimeout({
  timeoutMinutes,
  warningMinutes = 2,
  onTimeout,
  onWarning,
  enabled = true,
}: UseSessionTimeoutOptions): UseSessionTimeoutReturn {
  const timeoutMs = timeoutMinutes * 60 * 1000;
  const warningMs = warningMinutes * 60 * 1000;
  
  const [remainingSeconds, setRemainingSeconds] = useState(timeoutMinutes * 60);
  const [isWarningShown, setIsWarningShown] = useState(false);
  
  const lastActivityRef = useRef(Date.now());
  const warningShownRef = useRef(false);
  const intervalRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    setRemainingSeconds(timeoutMinutes * 60);
    setIsWarningShown(false);
    warningShownRef.current = false;
  }, [timeoutMinutes]);

  const extendSession = useCallback(() => {
    resetTimer();
  }, [resetTimer]);

  // Track user activity
  useEffect(() => {
    if (!enabled) return;

    const activityEvents = [
      "mousedown",
      "mousemove",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    const handleActivity = () => {
      // Only reset if warning is not shown yet
      if (!warningShownRef.current) {
        lastActivityRef.current = Date.now();
      }
    };

    activityEvents.forEach((event) => {
      document.addEventListener(event, handleActivity, { passive: true });
    });

    return () => {
      activityEvents.forEach((event) => {
        document.removeEventListener(event, handleActivity);
      });
    };
  }, [enabled]);

  // Check timeout periodically
  useEffect(() => {
    if (!enabled) return;

    intervalRef.current = setInterval(() => {
      const now = Date.now();
      const elapsed = now - lastActivityRef.current;
      const remaining = Math.max(0, timeoutMs - elapsed);
      const remainingSecs = Math.ceil(remaining / 1000);
      
      setRemainingSeconds(remainingSecs);

      // Show warning when approaching timeout
      if (remaining <= warningMs && remaining > 0 && !warningShownRef.current) {
        warningShownRef.current = true;
        setIsWarningShown(true);
        onWarning?.();
      }

      // Trigger timeout
      if (remaining <= 0) {
        onTimeout();
        if (intervalRef.current) {
          clearInterval(intervalRef.current);
        }
      }
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [enabled, timeoutMs, warningMs, onTimeout, onWarning]);

  return {
    remainingSeconds,
    isWarningShown,
    resetTimer,
    extendSession,
  };
}
