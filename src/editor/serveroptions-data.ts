/**
 * Server Options Data for IntelliSense
 * Provides autocomplete and hover documentation for serveroptions.txt
 */

export type ServerOptionType =
  'boolean' | 'number' | 'string' | 'list' | 'levelname' | 'percentage';

export interface ServerOption {
  name: string;
  type: ServerOptionType;
  description: string;
  defaultValue?: string;
  example?: string;
  category:
    | 'spawn'
    | 'gameplay'
    | 'security'
    | 'sync'
    | 'filter'
    | 'logging'
    | 'staff'
    | 'guilds'
    | 'language'
    | 'npc'
    | 'database'
    | 'misc';
}

// ============================================================================
// Official Server Options (from Graal server documentation)
// ============================================================================

export const SERVER_OPTIONS: ServerOption[] = [
  // Spawn/Start Location
  {
    name: 'startlevel',
    type: 'levelname',
    description: 'Level name where new players are placed.',
    defaultValue: 'onlinestartlocal.graal',
    category: 'spawn',
  },
  {
    name: 'startx',
    type: 'number',
    description: 'X coordinate in the level where new players are placed.',
    defaultValue: '35',
    category: 'spawn',
  },
  {
    name: 'starty',
    type: 'number',
    description: 'Y coordinate in the level where new players are placed.',
    defaultValue: '30',
    category: 'spawn',
  },
  {
    name: 'unstickmelevel',
    type: 'levelname',
    description: 'Level name for the "unstick me" command.',
    category: 'spawn',
  },
  {
    name: 'unstickmex',
    type: 'number',
    description: 'X coordinate of the unstick-me location.',
    category: 'spawn',
  },
  {
    name: 'unstickmey',
    type: 'number',
    description: 'Y coordinate of the unstick-me location.',
    category: 'spawn',
  },
  {
    name: 'unstickmetime',
    type: 'number',
    description: 'Time you need to wait before typing "unstick me".',
    defaultValue: '30',
    category: 'spawn',
  },

  // Player Customization
  {
    name: 'setbodyallowed',
    type: 'boolean',
    description: 'Says if players can change their body by chat command.',
    defaultValue: 'true',
    category: 'gameplay',
  },
  {
    name: 'setheadallowed',
    type: 'boolean',
    description: 'Says if players can change their head by chat command.',
    defaultValue: 'true',
    category: 'gameplay',
  },
  {
    name: 'setswordallowed',
    type: 'boolean',
    description: 'Says if players can change their sword by chat command.',
    defaultValue: 'true',
    category: 'gameplay',
  },
  {
    name: 'setshieldallowed',
    type: 'boolean',
    description: 'Says if players can change their shield by chat command.',
    defaultValue: 'true',
    category: 'gameplay',
  },

  // Combat/Death
  {
    name: 'noexplosions',
    type: 'boolean',
    description: 'Disables classic explosions (putexplosion).',
    category: 'gameplay',
  },
  {
    name: 'mindeathgralats',
    type: 'number',
    description: 'Minimum amount of gralats players lose on death (if available).',
    category: 'gameplay',
  },
  {
    name: 'maxdeathgralats',
    type: 'number',
    description: 'Maximum amount of gralats players lose on death.',
    category: 'gameplay',
  },
  {
    name: 'healswords',
    type: 'boolean',
    description: 'Allows negative swordpower which heals players when being hit.',
    category: 'gameplay',
  },
  {
    name: 'heartlimit',
    type: 'number',
    description: 'The maximum number of hearts (fullhearts) you can get.',
    category: 'gameplay',
  },
  {
    name: 'swordlimit',
    type: 'number',
    description: 'The maximum sword power for a player.',
    category: 'gameplay',
  },

  // Items/Spawning
  {
    name: 'bushitems',
    type: 'boolean',
    description: 'Says if bushes drop items.',
    category: 'gameplay',
  },
  {
    name: 'baddyitems',
    type: 'boolean',
    description: 'Says if baddies drop items once killed.',
    category: 'gameplay',
  },
  {
    name: 'respawntime',
    type: 'number',
    description: 'Respawn time of bushes.',
    category: 'gameplay',
  },
  {
    name: 'horselifetime',
    type: 'number',
    description: 'Respawn time of classic horses.',
    category: 'gameplay',
  },
  {
    name: 'baddyrespawntime',
    type: 'number',
    description: 'Respawn time of baddies.',
    category: 'gameplay',
  },
  {
    name: 'bushitemtypes',
    type: 'list',
    description: 'List of items which can be dropped from bushes.',
    example: 'greenrupee,bluerupee,bombs,heart',
    category: 'gameplay',
  },
  {
    name: 'deathitemtypes',
    type: 'list',
    description: 'List of items which can be dropped on death.',
    example: 'greenrupee,bluerupee,redrupee,goldrupee,darts,bombs',
    category: 'gameplay',
  },
  {
    name: 'spawnrategreenrupee',
    type: 'percentage',
    description: 'How often green rupees are dropped by bushes (0-100).',
    category: 'gameplay',
  },
  {
    name: 'spawnratebluerupee',
    type: 'percentage',
    description: 'How often blue rupees are dropped by bushes (0-100).',
    category: 'gameplay',
  },
  {
    name: 'spawnrateheart',
    type: 'percentage',
    description: 'How often hearts are dropped by bushes (0-100).',
    category: 'gameplay',
  },
  {
    name: 'spawnratebombs',
    type: 'percentage',
    description: 'How often bombs are dropped by bushes (0-100).',
    category: 'gameplay',
  },
  {
    name: 'disableitemdropping',
    type: 'boolean',
    description: 'Disables item dropping by players.',
    category: 'gameplay',
  },

  // AP System
  {
    name: 'apsystem',
    type: 'boolean',
    description:
      'Alignment system: automatically increased player.ap, players with ap<40 cannot pickup heart pots.',
    category: 'gameplay',
  },
  {
    name: 'startap',
    type: 'number',
    description: 'The AP value for new players.',
    category: 'gameplay',
  },
  {
    name: 'aptime0',
    type: 'number',
    description: 'Recharge time for one AP point if ap < 20.',
    category: 'gameplay',
  },
  {
    name: 'aptime1',
    type: 'number',
    description: 'Recharge time for one AP point if ap < 40.',
    category: 'gameplay',
  },
  {
    name: 'aptime2',
    type: 'number',
    description: 'Recharge time for one AP point if ap < 60.',
    category: 'gameplay',
  },
  {
    name: 'aptime3',
    type: 'number',
    description: 'Recharge time for one AP point if ap < 80.',
    category: 'gameplay',
  },
  {
    name: 'aptime4',
    type: 'number',
    description: 'Recharge time for one AP point if ap < 100.',
    category: 'gameplay',
  },
  {
    name: 'aptime5',
    type: 'number',
    description:
      'If AP drops below 100 then this time defines how much time you have to wait to get 100 again.',
    category: 'gameplay',
  },

  // Warping
  {
    name: 'warptoforall',
    type: 'boolean',
    description: 'Allows warpto for all players.',
    category: 'gameplay',
  },
  {
    name: 'warptoforlowadmins',
    type: 'boolean',
    description: 'Allows warpto for level 1 global admins.',
    category: 'gameplay',
  },
  {
    name: 'warpto',
    type: 'boolean',
    description: 'Says if the warpto command is enabled (shows error message otherwise).',
    category: 'gameplay',
  },
  {
    name: 'ignorewarpto',
    type: 'boolean',
    description: 'Says if warpto command is ignored completely, allows scripted warpto.',
    category: 'gameplay',
  },

  // Staff/Rights
  {
    name: 'staff',
    type: 'list',
    description:
      'List of account names or community names for which RemoteControl is enabled and admin commands work.',
    example: 'unixmad,Merlin,[Manager],[Admin]',
    category: 'staff',
  },
  {
    name: 'staffguilds',
    type: 'list',
    description:
      'List of guild names which appear in the Staff section of the player list (start of guild names).',
    example: 'Manager),Admin),Developer),Staff)',
    category: 'staff',
  },
  {
    name: 'onlystaff',
    type: 'boolean',
    description: 'Allows login from staff only (local and global staff).',
    category: 'staff',
  },
  {
    name: 'normaladminscanchangegralats',
    type: 'boolean',
    description:
      'Says if staff without changerights-right can modify the gralats value of players.',
    category: 'staff',
  },

  // Guilds
  {
    name: 'globalguilds',
    type: 'boolean',
    description: 'Enables the use of global guilds.',
    defaultValue: 'true',
    category: 'guilds',
  },
  {
    name: 'allowedglobalguilds',
    type: 'list',
    description: 'List of allowed global guilds. By default all guilds are enabled.',
    category: 'guilds',
  },
  {
    name: 'disallowedglobalguilds',
    type: 'list',
    description: 'List of disallowed global guilds.',
    category: 'guilds',
  },

  // Language
  {
    name: 'translatedlanguages',
    type: 'list',
    description: 'List of languages where .po translation files are loaded server-side.',
    example: 'de,fr,se,pt',
    category: 'language',
  },
  {
    name: 'serverlanguage',
    type: 'string',
    description: 'Default language of the server.',
    example: 'en',
    category: 'language',
  },
  {
    name: 'defaultlanguage',
    type: 'string',
    description: 'Default language of players if their language is not in translatedlanguages.',
    category: 'language',
  },

  // NPC Server
  {
    name: 'nickname',
    type: 'string',
    description: 'Nickname of the NPC-Server in the playerlist.',
    category: 'npc',
  },
  {
    name: 'sleepwhennoplayers',
    type: 'boolean',
    description: 'Lets the NPC server sleep/pause when no player is online.',
    category: 'npc',
  },
  {
    name: 'protectdbnpcs',
    type: 'boolean',
    description: 'Protects NPCs shown in the RemoteControl from being destroy()ed.',
    category: 'npc',
  },
  {
    name: 'sendechotorc',
    type: 'boolean',
    description: 'Sends output of NPC echo() to everyone instead of just staff with NPC rights.',
    category: 'npc',
  },
  {
    name: 'dontaddserverflags',
    type: 'boolean',
    description:
      'Says if scripts can add new server flags (will not add them on RC), by default limited to 1000.',
    category: 'npc',
  },
  {
    name: 'dontchangekills',
    type: 'boolean',
    description: 'Says if player.kills and deaths can be changed by script.',
    category: 'npc',
  },

  // Level/Map Settings
  {
    name: 'gmaps',
    type: 'list',
    description:
      'List of gmaps used on the server (without .gmap extension). You can use multiple gmaps= lines.',
    example: 'main,forest,desert',
    category: 'misc',
  },
  {
    name: 'newtilesets',
    type: 'boolean',
    description: 'Says if all levels on server-side will use the new tileset format for collision.',
    category: 'misc',
  },
  {
    name: 'newtilesetlevels',
    type: 'list',
    description:
      'List of levels which use the new tileset format, for server-side collision detection.',
    category: 'misc',
  },
  {
    name: 'singleplayerlevels',
    type: 'list',
    description: "List of levels where you don't see other players, used with syncdistance.",
    category: 'misc',
  },
  {
    name: 'jaillevels',
    type: 'list',
    description: 'List of levels which players cannot leave, PMs are restricted to RC only.',
    example: 'jail_labour.nw,insidemain_jail.nw',
    category: 'misc',
  },
  {
    name: 'minimap',
    type: 'string',
    description:
      'Classic minimap image: levellistfile,mapimage,defaultx,defaulty (similar to setminimap()).',
    category: 'misc',
  },

  // Saving
  {
    name: 'savelevels',
    type: 'boolean',
    description:
      'Level modifications are saved to file if you call savelevels(levelname) by server-side script.',
    category: 'misc',
  },
  {
    name: 'savelevelsmessage',
    type: 'boolean',
    description: 'Says if it should print each modified level.',
    category: 'misc',
  },
  {
    name: 'levelsautosave',
    type: 'boolean',
    description:
      'Says if levels should automatically be saved if any script makes tile changes. Requires savelevels=true.',
    category: 'misc',
  },
  {
    name: 'saveplayerlevel',
    type: 'boolean',
    description: 'Says if it should save the player level name. Disable for login servers.',
    category: 'misc',
  },
  {
    name: 'dontsaveattributes',
    type: 'boolean',
    description: "Doesn't save player attributes if enabled.",
    category: 'misc',
  },

  // Sync Settings
  {
    name: 'syncdistancex',
    type: 'number',
    description:
      'Default X sync distance for player data. Can be customized with sendtext("syncoptions","distance",x,y).',
    category: 'sync',
  },
  {
    name: 'syncdistancey',
    type: 'number',
    description:
      'Default Y sync distance for player data. Can be customized with sendtext("syncoptions","distance",x,y).',
    category: 'sync',
  },
  {
    name: 'syncbydistanceinside',
    type: 'boolean',
    description: 'Says if it should also use the sync distance in non-gmap levels.',
    category: 'sync',
  },
  {
    name: 'syncdistanceprojectiles',
    type: 'number',
    description: 'Distance of players to which projectiles are sent.',
    defaultValue: '256',
    category: 'sync',
  },
  {
    name: 'syncfactors',
    type: 'string',
    description:
      'Defines array of {startrange,endrange,syncdistancefactor,...} for reducing sight in crowded areas.',
    example: '0,0,100,75,125,80,175,225,60',
    category: 'sync',
  },
  {
    name: 'syncfactorinactive',
    type: 'number',
    description:
      'How players are counted for dynamic sync radius if not moving for 10 seconds (0-1).',
    category: 'sync',
  },
  {
    name: 'sendtoallattr',
    type: 'list',
    description:
      'List of player.attr[] indices that should be sent to all players. Needed to show hats on player list.',
    example: '1',
    category: 'sync',
  },
  {
    name: 'sendplayertriggers',
    type: 'boolean',
    description: 'Says if player-triggers will be sent to other players. Disable for reducing lag.',
    category: 'sync',
  },

  // Security/Cheat Protection
  {
    name: 'speedhacktolerance',
    type: 'percentage',
    description: 'Checks if players send too many data packages (10-100). 60-90 are good values.',
    category: 'security',
  },
  {
    name: 'disconnectifnotmoved',
    type: 'boolean',
    description: 'Says if players will be disconnected if not moved. Disable for GUI-only games.',
    category: 'security',
  },
  {
    name: 'cheatwindows',
    type: 'list',
    description: 'Window titles to detect and block cheat programs.',
    category: 'security',
  },
  {
    name: 'protectedweapons',
    type: 'list',
    description: 'List of weapon names which the client cannot delete even by hacking.',
    category: 'security',
  },
  {
    name: 'limitfreeplayers2',
    type: 'boolean',
    description: 'Says if adding of bombs, arrows and explosions is disabled for trial accounts.',
    category: 'security',
  },
  {
    name: 'nohidewithoutbush',
    type: 'boolean',
    description: 'Only allows hiding under bush but not with hideplayer().',
    category: 'security',
  },
  {
    name: 'lockplayerz',
    type: 'boolean',
    description: 'Disables modification of player.z, the player will also be put on ground (zero).',
    category: 'security',
  },
  {
    name: 'arrowcountserverside',
    type: 'boolean',
    description: 'Verifies the arrow count on server-side.',
    category: 'security',
  },
  {
    name: 'bombcountserverside',
    type: 'boolean',
    description: 'Verifies the bomb count on server-side.',
    category: 'security',
  },
  {
    name: 'enableclientsidenick',
    type: 'boolean',
    description: 'Allows client-side storage of nicknames.',
    defaultValue: 'true',
    category: 'security',
  },
  {
    name: 'enableexbodycolors',
    type: 'boolean',
    description: 'Enables extended v6 body colors. Only use if v5 is disabled.',
    category: 'security',
  },

  // Filter Settings - Bombs
  {
    name: 'putbombenabled',
    type: 'boolean',
    description: 'Says if putbomb() is allowed.',
    category: 'filter',
  },
  {
    name: 'bomballowedtypes',
    type: 'list',
    description: 'List of allowed bomb powers, or "all".',
    example: '1,2,3',
    category: 'filter',
  },
  {
    name: 'bombfilterlog',
    type: 'boolean',
    description: 'Logs to logs/bombfilter.txt if the player sends non-allowed bombs.',
    category: 'filter',
  },

  // Filter Settings - Showimgs
  {
    name: 'showimgstypes',
    type: 'list',
    description: 'What kind of showimgs can be used by client-side: "all" or list of ani,img,text.',
    example: 'ani,img,text',
    category: 'filter',
  },
  {
    name: 'showimgsallowedganis',
    type: 'list',
    description: 'Allowed ganis for showani: "all" or list.',
    example: 'idle,walk,sit',
    category: 'filter',
  },
  {
    name: 'showimgsallowedimages',
    type: 'list',
    description: 'Allowed images for showimg: "all" or list.',
    example: 'block.png,block2.png',
    category: 'filter',
  },
  {
    name: 'showimgsfilterlog',
    type: 'boolean',
    description: 'Logs to logs/showimgsfilter.txt if the player sends non-allowed showimgs.',
    category: 'filter',
  },

  // Filter Settings - Projectiles
  {
    name: 'projectilemaxdistance',
    type: 'number',
    description: 'Disallows projectiles if the player is not close to the projectile being sent.',
    category: 'filter',
  },
  {
    name: 'projectilemaxspeed',
    type: 'number',
    description: 'Maximum speed of projectiles.',
    category: 'filter',
  },
  {
    name: 'projectileallowedanis',
    type: 'list',
    description: 'Ganis which can be used for projectiles: "all" or list.',
    category: 'filter',
  },
  {
    name: 'projectilemaxpersecond',
    type: 'number',
    description: 'Maximum number of projectiles per second per player.',
    category: 'filter',
  },
  {
    name: 'projectileaccountparam',
    type: 'number',
    description: 'Which parameter contains the account name, can be verified using this.',
    category: 'filter',
  },
  {
    name: 'projectilefilterlog',
    type: 'boolean',
    description:
      'Logs to logs/projectilefilter.txt if the player has sent a disallowed projectile.',
    category: 'filter',
  },
  {
    name: 'projectilelogdistance',
    type: 'boolean',
    description: 'Says if projectiles which exceed the maxdistance should be logged.',
    category: 'filter',
  },

  // Filter Settings - Explosions
  {
    name: 'explosionallowedtypes',
    type: 'list',
    description: 'List of allowed explosion powers: "all" or list.',
    example: '1,2',
    category: 'filter',
  },
  {
    name: 'explosionmaxpersecond',
    type: 'number',
    description: 'Maximum number of explosions per second per player.',
    category: 'filter',
  },
  {
    name: 'explosionmaxdistance',
    type: 'number',
    description: 'Disallows explosions if the player is not close to the explosion.',
    category: 'filter',
  },
  {
    name: 'explosionmaxradius',
    type: 'number',
    description: 'Maximum radius of explosions.',
    category: 'filter',
  },
  {
    name: 'explosiondisallowedlevels',
    type: 'list',
    description: 'List of levels where explosions are not allowed.',
    category: 'filter',
  },
  {
    name: 'explosiondisallowedinsparringzone',
    type: 'boolean',
    description: 'Says if explosions are disallowed in sparring levels.',
    category: 'filter',
  },
  {
    name: 'explosionlogdistance',
    type: 'boolean',
    description: 'Says if explosions which exceed the maxdistance should be logged.',
    category: 'filter',
  },
  {
    name: 'explosionfilterlog',
    type: 'boolean',
    description: 'Logs to logs/explosionfilter.txt if the player has sent a disallowed explosion.',
    category: 'filter',
  },

  // Filter Settings - Arrows
  {
    name: 'arrowallowedtypes',
    type: 'list',
    description: 'List of allowed arrow powers: "all" or list.',
    example: '1,2,3,4',
    category: 'filter',
  },
  {
    name: 'arrowfilterlog',
    type: 'boolean',
    description: 'Logs to logs/arrowfilter.txt if the player has sent a disallowed arrow.',
    category: 'filter',
  },

  // Filter Settings - Attributes
  {
    name: 'attrallowedganis',
    type: 'list',
    description: 'Ganis which can be used by clientside in attr[]: "all" or list.',
    category: 'filter',
  },
  {
    name: 'attrallowedimages',
    type: 'list',
    description: 'Images which can be used by clientside in attr[]: "all" or list.',
    category: 'filter',
  },
  {
    name: 'attrallowedmisc',
    type: 'list',
    description: 'Allowed values beside ganis or images in attr[] by clientside.',
    category: 'filter',
  },
  {
    name: 'attrfilterlog',
    type: 'boolean',
    description: 'Logs to logs/attrfilter.txt if clientside has modified disallowed attr[].',
    category: 'filter',
  },
  {
    name: 'ganionlyattr',
    type: 'list',
    description: 'List of ganis which are only allowed as attr[].',
    category: 'filter',
  },
  {
    name: 'ganifilterlog',
    type: 'boolean',
    description: 'Logs to logs/ganifilter.txt if clientside is using disallowed ganis.',
    category: 'filter',
  },

  // Horse
  {
    name: 'puthorseenabled',
    type: 'boolean',
    description: 'Says if puthorse() is enabled.',
    category: 'gameplay',
  },
  {
    name: 'horsefireenabled',
    type: 'boolean',
    description: 'Says if horses can breathe fire and if spyfire() is allowed.',
    category: 'gameplay',
  },

  // Logging
  {
    name: 'scriptlogfunctions',
    type: 'string',
    description:
      'Logs operations to logs/scriptfunctionslog.txt. Use /listscriptlogfunctions to get available functions.',
    example: 'write player.nick,call sendtorc',
    category: 'logging',
  },
  {
    name: 'logscripterrorstofile',
    type: 'boolean',
    description: 'Logs script errors to logs/scripterrors.txt instead of RemoteControl chat.',
    category: 'logging',
  },
  {
    name: 'disablegralatlog',
    type: 'boolean',
    description: 'Disables the log to logs/gralatlog.txt.',
    category: 'logging',
  },

  // Database
  {
    name: 'database',
    type: 'string',
    description:
      'Adds a database for requestsql2(). Format: databasename,databasefile. Multiple database= lines allowed.',
    example: 'main.db,main',
    category: 'database',
  },

  // Player List/Profile
  {
    name: 'playerlisticons',
    type: 'list',
    description: 'List of player list status icons (must exist as plisticonNAME.png).',
    example: 'Online,Away,Idling,DND',
    category: 'misc',
  },
  {
    name: 'profilevars',
    type: 'string',
    description: 'Selects what is displayed in the player profile.',
    example: 'Kills:=playerkills,Level:=clientr.mud_level',
    category: 'misc',
  },
  {
    name: 'weaponorder',
    type: 'list',
    description: 'List of weapons sent first to players on login (high priority weapons).',
    example: 'Initialization,-WorldsClientSys,-GuiProfiles',
    category: 'misc',
  },

  // IRC/RC
  {
    name: 'forwardirccommands',
    type: 'boolean',
    description: 'Commands typed in RC tabs are forwarded to script event onIRCCommand.',
    category: 'misc',
  },
  {
    name: 'rcofftagoverridesignore',
    type: 'boolean',
    description: 'Says if mass messages sent from off-tag staff are always shown.',
    category: 'misc',
  },
  {
    name: 'disableshowadmins',
    type: 'boolean',
    description: 'Disables the showadmins chat command.',
    category: 'misc',
  },
  {
    name: 'noserverlistercpp',
    type: 'boolean',
    description: 'Disables global playerlist. Reduces lag on servers with thousands of players.',
    category: 'misc',
  },
  {
    name: 'dontupdateratingd',
    type: 'boolean',
    description: "Doesn't update the ratingd (deviation) value.",
    category: 'misc',
  },
  {
    name: 'mobilealwaysupdatefile',
    type: 'boolean',
    description:
      'By default false. For mobile devices it ignores small modifications of files in short time.',
    category: 'misc',
  },
];

// Build lookup map for fast access
export const SERVER_OPTIONS_MAP = new Map<string, ServerOption>(
  SERVER_OPTIONS.map((opt) => [opt.name.toLowerCase(), opt]),
);

// Category labels for display
export const CATEGORY_LABELS: Record<string, string> = {
  spawn: 'Spawn/Start Location',
  gameplay: 'Gameplay',
  security: 'Security/Cheat Protection',
  sync: 'Sync Settings',
  filter: 'Filter Settings',
  logging: 'Logging',
  staff: 'Staff/Rights',
  guilds: 'Guilds',
  language: 'Language',
  npc: 'NPC Server',
  database: 'Database',
  misc: 'Miscellaneous',
};

// Type labels for display
export const TYPE_LABELS: Record<ServerOptionType, string> = {
  boolean: 'true/false',
  number: 'number',
  string: 'string',
  list: 'comma-separated list',
  levelname: 'level name',
  percentage: 'number (0-100)',
};
