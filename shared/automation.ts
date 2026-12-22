export const HOOK_EVENTS = [
  'onConnected',
  'onNCConnected',
  'onDisconnected',
  'onSyncPullComplete',
  'onSyncPushComplete',
  'onScriptSaved',
  'onBackupComplete',
  'onPlayerJoined',
  'onPlayerLeft',
  'onChatReceived',
  'onPrivateMessage',
  'onServerOptionsChanged',
  'onFolderConfigChanged',
  'onServerFlagsChanged',
] as const;
export type HookEventName = (typeof HOOK_EVENTS)[number];

/** Shell commands to run per event. */
export interface HooksConfig extends Partial<Record<HookEventName, string[]>> {
  timeoutSeconds: number;
}

export interface AutomationConfig {
  hooks: HooksConfig;
}

/** The outcome of the most recent hook. All fields are null until one has run. */
export interface AutomationStatus {
  readonly lastEvent: HookEventName | null;
  readonly lastEventTime: number | null;
  readonly lastResult: 'success' | 'error' | null;
  readonly lastError: string | null;
}

export interface AutomationEvent {
  readonly status: AutomationStatus;
}
