import React, { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from '../../lib/ipc';
import type { IpcResult } from '../../lib/ipc';
import { ClaudeIcon, CodexIcon, GeminiIcon } from './ai-tool-icons';
import { LoadingIndicator, SECONDARY_BUTTON_CLASS } from './SettingsControls';

type McpSetup = IpcResult<'mcp-get-status'>;

const TOOL_INFO: Record<string, { icon: React.FC<{ className?: string }>; description: string }> = {
  claude: { icon: ClaudeIcon, description: "Anthropic's CLI coding assistant" },
  gemini: { icon: GeminiIcon, description: "Google's CLI coding assistant" },
  codex: { icon: CodexIcon, description: "OpenAI's CLI coding assistant" },
};

/** One-click MCP server registration for the supported AI command-line tools. */
export const IntegrationsTab: React.FC = () => {
  const [setup, setSetup] = useState<McpSetup | null>(null);
  const [busyTool, setBusyTool] = useState<string | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const result = await invoke('mcp-get-status');
      if (isMountedRef.current) setSetup(result);
    } catch (e) {
      console.error('Failed to get MCP status:', e);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const runAction = async (tool: string, channel: 'mcp-configure' | 'mcp-remove') => {
    setBusyTool(tool);
    try {
      const result = await invoke(channel, { tool });
      if (!result.success) console.error(`${channel} failed:`, result.error);
      await refresh();
    } catch (e) {
      console.error(`${channel} failed:`, e);
    }
    if (isMountedRef.current) setBusyTool(null);
  };

  if (!setup) return <LoadingIndicator />;

  const { tools, mcpCommand } = setup;

  return (
    <div className="space-y-5">
      <div className="p-4 bg-inset-light dark:bg-inset-dark/50 rounded-lg">
        <div className="text-sm font-medium text-theme-text">MCP Server</div>
        <div className="text-xs text-theme-muted mt-1">
          Connect AI coding assistants to interact with RC chat and commands. The app must be
          running for MCP tools to work.
        </div>
      </div>

      <div className="p-3 bg-warning/10 border border-warning/30 rounded-lg flex gap-2">
        <span className="material-icons-round text-warning text-base flex-shrink-0 mt-0.5">
          info
        </span>
        <div className="text-xs text-warning leading-relaxed">
          <span className="font-medium">Project-level configs override this setting.</span> If a
          project directory contains a{' '}
          <code className="px-1 py-0.5 bg-warning/15 rounded font-mono text-[11px]">.mcp.json</code>{' '}
          with a{' '}
          <code className="px-1 py-0.5 bg-warning/15 rounded font-mono text-[11px]">graal-rc</code>{' '}
          entry, Claude Code uses that instead. Edit or remove those files manually and restart
          Claude Code in affected projects.
        </div>
      </div>

      {tools.map((status) => {
        const info = TOOL_INFO[status.tool];
        if (!info) return null;
        const busy = busyTool === status.tool;

        return (
          <div
            key={status.tool}
            className="border border-input-light dark:border-input-dark rounded-lg p-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <info.icon className="w-5 h-5 text-gray-600 dark:text-gray-300" />
                <div>
                  <div className="text-sm font-medium text-theme-text">{status.label}</div>
                  <div className="text-xs text-theme-muted">{info.description}</div>
                </div>
              </div>
              <div
                className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                  status.configured
                    ? 'bg-success/15 text-success'
                    : 'bg-gray-100 dark:bg-slate-600 text-theme-muted'
                }`}
              >
                {status.configured ? 'Configured' : 'Not configured'}
              </div>
            </div>

            <div
              className="mt-3 text-xs text-gray-400 dark:text-gray-500 font-mono truncate"
              title={status.configPath}
            >
              {status.configPath}
            </div>

            <div className="mt-3 flex gap-2">
              {status.configured ? (
                <>
                  <button
                    onClick={() => runAction(status.tool, 'mcp-configure')}
                    disabled={busy}
                    className={`px-3 py-1.5 text-xs disabled:opacity-50 ${SECONDARY_BUTTON_CLASS}`}
                  >
                    Reconfigure
                  </button>
                  <button
                    onClick={() => runAction(status.tool, 'mcp-remove')}
                    disabled={busy}
                    className="px-3 py-1.5 text-xs bg-danger/10 hover:bg-danger/15 border border-danger/30 rounded-lg text-danger transition-colors disabled:opacity-50"
                  >
                    Remove
                  </button>
                </>
              ) : (
                <button
                  onClick={() => runAction(status.tool, 'mcp-configure')}
                  disabled={busy}
                  className="px-4 py-1.5 text-xs bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  <span className="material-icons-round text-sm">add</span>
                  Set Up
                </button>
              )}
            </div>
          </div>
        );
      })}

      {mcpCommand && (
        <div className="border-t border-theme-border pt-4">
          <div className="text-xs text-theme-muted">
            <span className="font-medium">MCP Server:</span>
            <code className="ml-2 px-1.5 py-0.5 bg-inset-light dark:bg-inset-dark rounded text-xs font-mono break-all">
              {mcpCommand.command}
              {mcpCommand.args ? ' ' + mcpCommand.args.join(' ') : ''}
            </code>
          </div>
        </div>
      )}
    </div>
  );
};
