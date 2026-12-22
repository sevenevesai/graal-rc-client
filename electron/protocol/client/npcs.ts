import { NPCProperty } from '../packets/npc-property';
import { PacketReader } from '../util/packet-reader';

/** Where the ids of NPCs created by staff start. */
const FIRST_NPC_ID = 1000;

export class NPC {
  constructor(
    private readonly id: number,
    private readonly name: string,
    private readonly type: string,
    private readonly level: string,
  ) {}

  getId(): number {
    return this.id;
  }

  getName(): string {
    return this.name;
  }

  getType(): string {
    return this.type;
  }

  getLevel(): string {
    return this.level;
  }
}

/** The NPCs the server has announced. */
export class NpcRoster {
  private npcs: NPC[] = [];

  all(): readonly NPC[] {
    return this.npcs;
  }

  find(name: string): NPC | undefined {
    return this.npcs.find((npc) => npc.getName() === name);
  }

  nextId(): number {
    return this.npcs.reduce((next, npc) => Math.max(next, npc.getId() + 1), FIRST_NPC_ID);
  }

  /** Names identify NPCs in this client, so a second NPC with a known name is left out. */
  addOrUpdate(npc: NPC): void {
    const known = this.npcs.findIndex((other) => other.getId() === npc.getId());
    if (known >= 0) this.npcs[known] = npc;
    else if (!this.find(npc.getName())) this.npcs.push(npc);
  }

  remove(id: number): void {
    this.npcs = this.npcs.filter((npc) => npc.getId() !== id);
  }
}

/** Reads an NPC announcement (158), or null when it has no name. */
export function parseNpc(payload: Buffer): NPC | null {
  const reader = PacketReader.tolerant(payload);
  const id = reader.readInt24();
  let name = '';
  let type = '';
  let level = '';
  while (reader.available()) {
    const property = reader.readInt8();
    // Properties this client does not know are strings as well; skipping them keeps the rest aligned.
    const value = reader.readLength8String();
    if (property === NPCProperty.NAME) name = value;
    if (property === NPCProperty.TYPE) type = value;
    if (property === NPCProperty.LEVEL) level = value;
  }
  return name ? new NPC(id, name, type, level) : null;
}
