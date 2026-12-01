import React from 'react';
import { Clock, AlertTriangle, AlertOctagon } from 'lucide-react';
import { useExamCountdown } from '../../hooks/useExamCountdown';

export interface ExamCountdownTimerProps {
  deadline: Date | string | number | null | undefined;
  onExpire?: () => void;
  enabled?: boolean;
  className?: string;
  showIcon?: boolean;
  label?: string;
}

export const ExamCountdownTimer: React.FC<ExamCountdownTimerProps> = ({
  deadline,
  onExpire,
  enabled = true,
  className = '',
  showIcon = true,
  label,
}) => {
  const { formattedTime, isWarning, isCritical, isExpired } = useExamCountdown({
    deadline,
    onExpire,
    enabled,
  });

  // Dynamic visual styling based on remaining duration
  let colorStyles = 'bg-slate-100 text-slate-700 border-slate-200';
  let IconComponent = Clock;

  if (isExpired) {
    colorStyles = 'bg-red-100 text-red-800 border-red-300 font-bold';
    IconComponent = AlertOctagon;
  } else if (isCritical) {
    colorStyles = 'bg-red-50 text-red-700 border-red-300 animate-pulse font-bold shadow-sm';
    IconComponent = AlertOctagon;
  } else if (isWarning) {
    colorStyles = 'bg-amber-50 text-amber-800 border-amber-300 font-semibold';
    IconComponent = AlertTriangle;
  }

  const ariaLabel = isExpired
    ? 'Exam time expired'
    : isCritical
    ? `Critical time remaining: ${formattedTime}`
    : isWarning
    ? `Warning, time remaining: ${formattedTime}`
    : `Time remaining: ${formattedTime}`;

  return (
    <div
      role="timer"
      aria-live="polite"
      aria-atomic="true"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-mono tracking-tight transition-colors duration-200 ${colorStyles} ${className}`}
    >
      {showIcon && <IconComponent className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isCritical ? 'text-red-600' : ''}`} />}
      {label && <span className="font-sans font-medium text-[11px] sm:text-xs mr-0.5">{label}</span>}
      <span className="font-semibold">{formattedTime}</span>
      {isCritical && !isExpired && (
        <span className="inline-block w-2 h-2 rounded-full bg-red-600 animate-ping ml-0.5" />
      )}
    </div>
  );
};
