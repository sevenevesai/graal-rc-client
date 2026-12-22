import { HOOK_EVENTS, type AutomationConfig, type HookEventName } from '../../../shared/automation';

/** One configured command, as a row of the panel. */
export interface HookEntry {
  readonly id: number;
  readonly event: HookEventName;
  readonly command: string;
}

let nextId = 0;

export function createEntry(event: HookEventName, command: string): HookEntry {
  return { id: nextId++, event, command };
}

export function toEntries({ hooks }: AutomationConfig): HookEntry[] {
  return HOOK_EVENTS.flatMap((event) =>
    (hooks[event] ?? []).map((command) => createEntry(event, command)),
  );
}

export function toConfig(entries: readonly HookEntry[], timeoutSeconds: number): AutomationConfig {
  const hooks: AutomationConfig['hooks'] = { timeoutSeconds };
  for (const event of HOOK_EVENTS) {
    const commands = entries.filter((entry) => entry.event === event).map((entry) => entry.command);
    if (commands.length > 0) hooks[event] = commands;
  }
  return { hooks };
}
