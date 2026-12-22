export interface RcCommand {
  readonly command: string;
  /** Arguments as shown to the user, e.g. `account x y level`. */
  readonly params?: string;
  readonly description: string;
  /** Which server answers it: the RC server or the NPC-Server. */
  readonly category: 'rc' | 'npc';
}

/** Chat commands of a Graal server. `/open`, `/openrights` and `/opencomments` stay in the app. */
export const RC_COMMANDS: readonly RcCommand[] = [
  {
    command: '/optionshelp',
    description: 'Displays info about the available server options',
    category: 'rc',
  },
  { command: '/stats', description: 'Displays server info', category: 'rc' },
  {
    command: '/playerinfo',
    params: 'accountname',
    description: 'Displays info about an online player',
    category: 'rc',
  },
  {
    command: '/open',
    params: 'accountname',
    description: 'Opens the player attributes window',
    category: 'rc',
  },
  {
    command: '/openrights',
    params: 'accountname',
    description: 'Opens the player rights editor',
    category: 'rc',
  },
  {
    command: '/opencomments',
    params: 'accountname',
    description: 'Opens the player comments',
    category: 'rc',
  },
  {
    command: '/openaccess',
    params: 'accountname',
    description: 'Opens the ban info window',
    category: 'rc',
  },
  {
    command: '/openacc',
    params: 'accountname',
    description: 'Opens the account editor',
    category: 'rc',
  },
  {
    command: '/openprofile',
    params: 'accountname',
    description: 'Opens the player profile',
    category: 'rc',
  },
  {
    command: '/disconnect',
    params: '"account" "reason"',
    description: 'Disconnects a player with reason',
    category: 'rc',
  },
  {
    command: '/reset',
    params: 'accountname',
    description: 'Resets the player account',
    category: 'rc',
  },
  { command: '/localbans', description: 'Lists all local bans (requires RC2)', category: 'rc' },
  {
    command: '/staffactivity',
    params: 'accountname',
    description: 'Lists staff actions (requires RC2)',
    category: 'rc',
  },
  {
    command: '/find',
    params: 'filepattern',
    description: 'Searches for game files in levels/',
    category: 'rc',
  },
  {
    command: '/finddef',
    params: 'filepattern',
    description: 'Searches for default (classic) game files',
    category: 'rc',
  },
  {
    command: '/global',
    params: 'text',
    description: 'Sends a global message (high admins only)',
    category: 'rc',
  },
  {
    command: '/updatelevel',
    params: 'level[,level]',
    description: 'Reloads levels from hard disk',
    category: 'rc',
  },
  {
    command: '/refreshfilelist',
    description: 'Rescans the folders (use if /find is not working)',
    category: 'rc',
  },
  {
    command: '/clientstats',
    params: 'accountname',
    description: 'Shows client stats (requires Graal v6)',
    category: 'rc',
  },
  { command: '/npcstart', description: 'Starts the NPC server', category: 'rc' },
  {
    command: '/npckill',
    description: 'Stops the NPC server (use if /npcshutdown fails)',
    category: 'rc',
  },
  {
    command: '/warp',
    params: 'account x y level',
    description: 'Warps a player to a location',
    category: 'rc',
  },
  {
    command: '/warpto',
    params: 'account',
    description: 'Warps yourself to a player',
    category: 'rc',
  },
  {
    command: '/summon',
    params: 'account',
    description: 'Summons a player to your location',
    category: 'rc',
  },
  {
    command: '/kick',
    params: 'account',
    description: 'Kicks a player from the server',
    category: 'rc',
  },
  { command: '/jail', params: 'account', description: 'Sends a player to jail', category: 'rc' },
  {
    command: '/unjail',
    params: 'account',
    description: 'Releases a player from jail',
    category: 'rc',
  },
  { command: '/reloadscriptlibs', description: 'Reloads the script libraries', category: 'npc' },
  {
    command: '/reloadarch',
    params: 'name',
    description: 'Loads or reloads an archetype',
    category: 'npc',
  },
  {
    command: '/archfind',
    params: 'name',
    description: 'Finds archetypes by name',
    category: 'npc',
  },
  { command: '/loadlang', description: 'Reloads translations into memory', category: 'npc' },
  { command: '/savenpcs', description: 'Saves all database NPCs', category: 'npc' },
  {
    command: '/clearnpcs',
    params: 'levelname',
    description: 'Deletes local DB NPCs from a level',
    category: 'npc',
  },
  {
    command: '/npc',
    params: '<command>',
    description: 'Sends commands to control-NPC',
    category: 'npc',
  },
  {
    command: '/style',
    params: 'weapon/npc/class name',
    description: 'Formats the script code',
    category: 'npc',
  },
  {
    command: '/listscriptlogfunctions',
    description: 'Lists all loggable script functions',
    category: 'npc',
  },
  {
    command: '/functionprofilestart',
    description: 'Starts the function profiler',
    category: 'npc',
  },
  { command: '/functionprofilestop', description: 'Stops the function profiler', category: 'npc' },
  {
    command: '/functionprofileshow',
    params: 'weapon/npc/class name',
    description: 'Shows function profiling stats',
    category: 'npc',
  },
  {
    command: '/scripthelp',
    params: 'text',
    description: 'Print help for a server-side function',
    category: 'npc',
  },
  {
    command: '/scriptscan',
    params: 'type text',
    description: 'Scans scripts (weapons/npcs/classes/levels/all)',
    category: 'npc',
  },
  {
    command: '/memstats',
    params: '[full|malloc] [name]',
    description: 'Shows memory usage by objects',
    category: 'npc',
  },
  { command: '/activeobjects', description: 'Shows all active objects', category: 'npc' },
  {
    command: '/showstaticvarlinks',
    description: 'Shows TStaticVar links (for memory leaks)',
    category: 'npc',
  },
  { command: '/npcshutdown', description: 'Closes the NPC server gracefully', category: 'npc' },
];
