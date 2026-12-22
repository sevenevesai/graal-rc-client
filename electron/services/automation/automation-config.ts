import {
  HOOK_EVENTS,
  type AutomationConfig,
  type HookEventName,
  type HooksConfig,
} from '../../../shared/automation';

const DEFAULT_TIMEOUT_SECONDS = 30;

/** Event names that older config files use. Hooks saved under them keep working. */
const LEGACY_EVENT_NAMES: Partial<Record<HookEventName, string>> = {
  onSyncPullComplete: 'onSyncDownloadComplete',
  onSyncPushComplete: 'onSyncUpload',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Older config files store a single command as a plain string. */
function parseCommands(value: unknown): string[] {
  const commands: unknown[] = Array.isArray(value) ? value : [value];
  return commands.filter(
    (command): command is string => typeof command === 'string' && command.trim() !== '',
  );
}

/** Read a config file's content, dropping whatever is not a known hook. */
export function parseAutomationConfig(raw: unknown): AutomationConfig {
  const saved = isRecord(raw) && isRecord(raw.hooks) ? raw.hooks : {};
  const timeout = saved.timeoutSeconds;
  const hooks: HooksConfig = {
    timeoutSeconds: typeof timeout === 'number' && timeout > 0 ? timeout : DEFAULT_TIMEOUT_SECONDS,
  };
  for (const event of HOOK_EVENTS) {
    const legacyName = LEGACY_EVENT_NAMES[event];
    const commands = parseCommands(saved[event] ?? (legacyName && saved[legacyName]));
    if (commands.length > 0) hooks[event] = commands;
  }
  return { hooks };
}
