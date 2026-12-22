import type { ServerAddress } from '../connection/server-address';
import type { PacketReader } from '../util/packet-reader';

export const ServerCategory = {
  PLAYERWORLD: 'PLAYERWORLD',
  THREE_D: '3D',
  UNDER_CONSTRUCTION: 'UNDER_CONSTRUCTION',
  HOSTED: 'HOSTED',
  GOLD: 'GOLD',
} as const;
export type ServerCategory = (typeof ServerCategory)[keyof typeof ServerCategory];

const CATEGORY_BY_PREFIX: Readonly<Record<string, ServerCategory>> = {
  '3': ServerCategory.THREE_D,
  U: ServerCategory.UNDER_CONSTRUCTION,
  H: ServerCategory.HOSTED,
  P: ServerCategory.GOLD,
};

/** One entry of the server list. */
export class Server {
  /** @param listedName may start with a category letter and a space, as in `H My Server` */
  constructor(
    private readonly listedName: string,
    readonly language: string,
    readonly description: string,
    readonly homepage: string,
    readonly version: string,
    readonly playercount: number,
    readonly address: ServerAddress,
  ) {}

  get name(): string {
    return this.hasCategoryPrefix ? this.listedName.slice(2) : this.listedName;
  }

  get category(): ServerCategory {
    const category = this.hasCategoryPrefix && CATEGORY_BY_PREFIX[this.listedName[0]];
    return category || ServerCategory.PLAYERWORLD;
  }

  private get hasCategoryPrefix(): boolean {
    return this.listedName.length > 2 && this.listedName[1] === ' ';
  }
}

/**
 * Reads a `SERVERS` packet: a server count, then a counted list of strings per server. With a
 * tolerant reader, a packet that was cut short still gives the servers it holds.
 */
export function readServerList(reader: PacketReader): Server[] {
  const servers: Server[] = [];
  const serverCount = reader.readInt8();
  for (let i = 0; i < serverCount && reader.available(); i++) {
    const fields: string[] = [];
    const fieldCount = reader.readInt8();
    for (let j = 0; j < fieldCount; j++) fields.push(reader.readLength8String());
    servers.push(serverFromFields(fields));
  }
  return servers;
}

function serverFromFields(fields: readonly string[]): Server {
  const [name, language, description, homepage, version, playercount, host, port] = fields;
  return new Server(
    name || '',
    language || '',
    description || '',
    homepage || '',
    version || '',
    parseInt(playercount || '0', 10),
    { host: host || '', port: parseInt(port || '0', 10) },
  );
}
