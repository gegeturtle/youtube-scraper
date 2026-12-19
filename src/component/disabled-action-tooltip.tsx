import type { ReactNode } from "react";
import { DAILY_UPDATE_BUSY_MESSAGE } from "@/module/scheduled-update/constants";

export function DisabledActionTooltip({ active, children, className = "" }: { active: boolean; children: ReactNode; className?: string }) {
  return <span className={`disabled-action-tooltip ${className}`} data-tooltip={active ? DAILY_UPDATE_BUSY_MESSAGE : undefined} title={active ? DAILY_UPDATE_BUSY_MESSAGE : undefined} tabIndex={active ? 0 : undefined}>
    {children}
  </span>;
}
