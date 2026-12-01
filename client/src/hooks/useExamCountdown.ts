import { useState, useEffect, useRef, useCallback } from 'react';

export interface UseExamCountdownOptions {
  deadline: Date | string | number | null | undefined;
  onExpire?: () => void;
  enabled?: boolean;
}

export interface UseExamCountdownResult {
  remainingSeconds: number;
  formattedTime: string;
  isWarning: boolean; // <= 300 seconds (5 minutes)
  isCritical: boolean; // <= 60 seconds (1 minute)
  isExpired: boolean; // 0 seconds
  recheck: () => void;
}

export function formatCountdownTime(totalSeconds: number): string {
  if (totalSeconds <= 0) return '00:00';
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours.toString().padStart(2, '0')}:${minutes
      .toString()
      .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

export function useExamCountdown({
  deadline,
  onExpire,
  enabled = true,
}: UseExamCountdownOptions): UseExamCountdownResult {
  const getRemainingSeconds = useCallback(() => {
    if (!deadline || !enabled) return 0;
    const deadlineMs = typeof deadline === 'object' ? deadline.getTime() : new Date(deadline).getTime();
    if (isNaN(deadlineMs)) return 0;
    const diffMs = deadlineMs - Date.now();
    return Math.max(0, Math.ceil(diffMs / 1000));
  }, [deadline, enabled]);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(getRemainingSeconds);
  const hasExpiredRef = useRef<boolean>(false);
  const onExpireRef = useRef(onExpire);

  // Keep latest onExpire callback
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  // Reset expiration tracker when deadline changes
  useEffect(() => {
    hasExpiredRef.current = false;
    setRemainingSeconds(getRemainingSeconds());
  }, [deadline, getRemainingSeconds]);

  const updateRemaining = useCallback(() => {
    const remaining = getRemainingSeconds();
    setRemainingSeconds(remaining);

    if (remaining <= 0 && !hasExpiredRef.current && deadline && enabled) {
      hasExpiredRef.current = true;
      if (onExpireRef.current) {
        onExpireRef.current();
      }
    }
  }, [getRemainingSeconds, deadline, enabled]);

  // Main countdown timer interval
  useEffect(() => {
    if (!enabled || !deadline) return;

    // Run initial check
    updateRemaining();

    const interval = setInterval(() => {
      updateRemaining();
    }, 1000);

    return () => clearInterval(interval);
  }, [enabled, deadline, updateRemaining]);

  // Tab visibility change recovery: sync clock immediately when user returns to tab
  useEffect(() => {
    if (!enabled || !deadline) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        updateRemaining();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
    };
  }, [enabled, deadline, updateRemaining]);

  const isWarning = remainingSeconds > 0 && remainingSeconds <= 300;
  const isCritical = remainingSeconds > 0 && remainingSeconds <= 60;
  const isExpired = remainingSeconds <= 0 && !!deadline && enabled;

  return {
    remainingSeconds,
    formattedTime: formatCountdownTime(remainingSeconds),
    isWarning,
    isCritical,
    isExpired,
    recheck: updateRemaining,
  };
}
