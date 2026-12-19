"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { DisabledActionTooltip } from "@/component/disabled-action-tooltip";
import { useDailyUpdateStatus } from "@/module/scheduled-update/daily-update-status";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "disabled"> & {
  children: ReactNode;
  pending?: boolean;
  disabled?: boolean;
  runningOverride?: boolean;
  wrapperClassName?: string;
};

export function DailyUpdateGuardedButton({ children, pending = false, disabled = false, runningOverride = false, wrapperClassName = "", className = "outline-button", ...buttonProps }: Props) {
  const { isRunning } = useDailyUpdateStatus();
  const updateRunning = isRunning || runningOverride;
  const blocked = updateRunning || pending || disabled;
  function handleClick(event: React.MouseEvent<HTMLButtonElement>) {
    if (blocked) return;
    buttonProps.onClick?.(event);
  }
  return <DisabledActionTooltip active={updateRunning} className={wrapperClassName}>
    <button {...buttonProps} className={className} type={buttonProps.type ?? "button"} disabled={blocked} onClick={handleClick} data-daily-update-running={updateRunning || undefined}>{children}</button>
  </DisabledActionTooltip>;
}
