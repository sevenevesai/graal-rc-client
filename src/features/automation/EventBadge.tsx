import React from 'react';
import type { HookEventName } from '../../../shared/automation';
import { HOOK_EVENT_INFO } from './hook-events';

/** The name of an event with its icon and color. */
export const EventBadge: React.FC<{ event: HookEventName; isSmall?: boolean }> = ({
  event,
  isSmall = false,
}) => {
  const { label, icon, badgeClass } = HOOK_EVENT_INFO[event];
  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 font-medium rounded whitespace-nowrap shrink-0 ${
        isSmall ? 'text-[10px]' : 'text-xs'
      } ${badgeClass}`}
    >
      <span className="material-icons-round" style={{ fontSize: isSmall ? '10px' : '12px' }}>
        {icon}
      </span>
      {label}
    </span>
  );
};
