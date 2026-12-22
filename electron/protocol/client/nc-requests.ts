import { log } from '../../logger';
import type { NpcFlags } from './npc-flags';
import { PendingRequests } from './pending-requests';

const REPLY_TIMEOUT_MS = 30_000;
/** Shorter, because these requests wait for each other. */
const DETAILS_TIMEOUT_MS = 10_000;

/** Requests of one kind to the NPC-Server. `Key` is what replies identify their subject by. */
class NcRequestQueue<Reply, Key extends string | number> {
  private readonly requests = new PendingRequests<Reply, Key>();

  constructor(
    private readonly label: string,
    private readonly timeoutMs = REPLY_TIMEOUT_MS,
  ) {}

  waitFor(key: Key): Promise<Reply> {
    const message = `NC request timed out: ${this.label} (${key})`;
    return this.requests.add(key, this.timeoutMs, message);
  }

  /**
   * Several requests for the same subject are answered in the order they were made. A reply about a
   * subject nobody asked for goes to the oldest request of any subject.
   */
  answer(key: Key, reply: Reply): void {
    const request = this.requests.find((requested) => requested === key);
    if (!request && this.requests.size > 0) {
      log(`[NC] Unexpected ${this.label} (${key}), taken as the answer to the oldest request`);
    }
    (request ?? this.requests.oldest())?.resolve(reply);
  }

  /** For replies that do not say what they are about. */
  answerAll(reply: Reply): void {
    for (const request of this.requests.all()) request.resolve(reply);
  }

  refuse(key: Key, error: Error): void {
    this.requests.find((requested) => requested === key)?.reject(error);
  }
}

type WeaponScript = [image: string, script: string];

export function createNcRequests() {
  return {
    weaponList: new NcRequestQueue<string[], string>('weapon list'),
    weaponScript: new NcRequestQueue<WeaponScript, string>('weapon script'),
    classScript: new NcRequestQueue<string, string>('class script'),
    npcScript: new NcRequestQueue<string, number>('NPC script'),
    npcFlags: new NcRequestQueue<NpcFlags, number>('NPC flags'),
    npcDetails: new NcRequestQueue<string, number>('NPC details', DETAILS_TIMEOUT_MS),
  };
}
export type NcRequests = ReturnType<typeof createNcRequests>;
