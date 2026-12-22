import { expect, it } from 'vitest';
import { parseAutomationConfig } from '../../electron/services/automation/automation-config';

it('reads hooks saved under the names of older versions', () => {
  const { hooks } = parseAutomationConfig({
    hooks: { onSyncDownloadComplete: 'echo pull', onSyncUpload: ['echo push'], timeoutSeconds: 60 },
  });
  expect(hooks).toEqual({
    timeoutSeconds: 60,
    onSyncPullComplete: ['echo pull'],
    onSyncPushComplete: ['echo push'],
  });
});

it('prefers the current name when both are present', () => {
  const { hooks } = parseAutomationConfig({
    hooks: { onSyncUpload: ['old'], onSyncPushComplete: ['new'] },
  });
  expect(hooks.onSyncPushComplete).toEqual(['new']);
});

it('drops unknown events, blank commands and values of the wrong type', () => {
  const { hooks } = parseAutomationConfig({
    hooks: { onConnected: ['echo hi', '  ', 5], onDisconnected: [], onSomethingElse: ['x'] },
  });
  expect(hooks).toEqual({ timeoutSeconds: 30, onConnected: ['echo hi'] });
});

it.each([null, 'text', {}, { hooks: null }])('starts empty from %j', (raw) => {
  expect(parseAutomationConfig(raw)).toEqual({ hooks: { timeoutSeconds: 30 } });
});
