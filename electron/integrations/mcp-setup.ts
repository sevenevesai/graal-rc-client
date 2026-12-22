/**
 * One-click setup of the bundled MCP server for Claude Code, Gemini CLI and Codex CLI. Each
 * tool's own settings file is merged in place, so its other entries are left alone.
 */

import { app } from 'electron';
import * as TOML from 'smol-toml';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { log } from '../logger';

const SERVER_NAME = 'graal-rc';

type JsonObject = Record<string, unknown>;

/** How a tool stores its MCP servers: the file syntax and the table that holds them. */
interface ConfigFormat {
  parse: (text: string) => JsonObject;
  stringify: (config: JsonObject) => string;
  serversKey: string;
}

const JSON_FORMAT: ConfigFormat = {
  parse: (text) => JSON.parse(text) as JsonObject,
  stringify: (config) => JSON.stringify(config, null, 2),
  serversKey: 'mcpServers',
};

const TOML_FORMAT: ConfigFormat = {
  parse: (text) => TOML.parse(text) as JsonObject,
  stringify: (config) => TOML.stringify(config),
  serversKey: 'mcp_servers',
};

interface McpToolConfig {
  name: string;
  label: string;
  configPath: string;
  format: ConfigFormat;
}

interface McpStatus {
  tool: string;
  label: string;
  configPath: string;
  configured: boolean;
  configExists: boolean;
  currentCommand?: string;
}

function getToolConfigs(): McpToolConfig[] {
  const home = os.homedir();
  return [
    {
      name: 'claude',
      label: 'Claude Code',
      configPath: path.join(home, '.claude.json'),
      format: JSON_FORMAT,
    },
    {
      name: 'gemini',
      label: 'Gemini CLI',
      configPath: path.join(home, '.gemini', 'settings.json'),
      format: JSON_FORMAT,
    },
    {
      name: 'codex',
      label: 'Codex CLI',
      configPath: path.join(home, '.codex', 'config.toml'),
      format: TOML_FORMAT,
    },
  ];
}

function getMcpCommand(): { command: string; args?: string[] } {
  if (app.isPackaged) {
    const serverDir = path.join(process.resourcesPath, 'mcp-server');
    return process.platform === 'win32'
      ? { command: path.join(serverDir, 'graal-rc-mcp.exe') }
      : { command: 'node', args: [path.join(serverDir, 'index.js')] };
  }
  return { command: 'node', args: [path.resolve(__dirname, '..', 'mcp-server', 'index.js')] };
}

function readConfig(tool: McpToolConfig): JsonObject {
  return tool.format.parse(fs.readFileSync(tool.configPath, 'utf8'));
}

function servers(tool: McpToolConfig, config: JsonObject): JsonObject | undefined {
  return config[tool.format.serversKey] as JsonObject | undefined;
}

function checkToolStatus(tool: McpToolConfig): McpStatus {
  const status: McpStatus = {
    tool: tool.name,
    label: tool.label,
    configPath: tool.configPath,
    configured: false,
    configExists: false,
  };
  try {
    if (!fs.existsSync(tool.configPath)) return status;
    status.configExists = true;
    const entry = servers(tool, readConfig(tool))?.[SERVER_NAME] as JsonObject | undefined;
    if (entry) {
      status.configured = true;
      status.currentCommand = entry.command as string | undefined;
    }
  } catch (error) {
    log(`[MCP-Setup] Error checking ${tool.name} status: ${error}`);
  }
  return status;
}

function configureTool(tool: McpToolConfig): { success: boolean; error?: string } {
  try {
    let config: JsonObject = {};
    if (fs.existsSync(tool.configPath)) config = readConfig(tool);
    else fs.mkdirSync(path.dirname(tool.configPath), { recursive: true });

    const { serversKey } = tool.format;
    const table = (config[serversKey] ?? {}) as JsonObject;
    const { command, args } = getMcpCommand();
    table[SERVER_NAME] = args ? { command, args } : { command };
    config[serversKey] = table;

    fs.writeFileSync(tool.configPath, tool.format.stringify(config), 'utf8');
    log(`[MCP-Setup] Configured ${tool.name} at ${tool.configPath}`);
    return { success: true };
  } catch (error) {
    log(`[MCP-Setup] Error configuring ${tool.name}: ${error}`);
    return { success: false, error: String(error) };
  }
}

function removeTool(tool: McpToolConfig): { success: boolean; error?: string } {
  try {
    if (!fs.existsSync(tool.configPath)) return { success: true };
    const config = readConfig(tool);
    const table = servers(tool, config);
    if (table?.[SERVER_NAME]) {
      delete table[SERVER_NAME];
      if (Object.keys(table).length === 0) delete config[tool.format.serversKey];
      fs.writeFileSync(tool.configPath, tool.format.stringify(config), 'utf8');
    }
    log(`[MCP-Setup] Removed ${SERVER_NAME} from ${tool.name} config`);
    return { success: true };
  } catch (error) {
    log(`[MCP-Setup] Error removing ${tool.name} config: ${error}`);
    return { success: false, error: String(error) };
  }
}

export function getMcpSetup() {
  return { tools: getToolConfigs().map(checkToolStatus), mcpCommand: getMcpCommand() };
}

function findTool(name: string): McpToolConfig {
  const tool = getToolConfigs().find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown tool: ${name}`);
  return tool;
}

export const configureMcpTool = (name: string) => configureTool(findTool(name));
export const removeMcpTool = (name: string) => removeTool(findTool(name));
