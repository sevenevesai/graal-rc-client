import type { EventEmitter } from 'node:events';
import { ServerPacketType } from '../packets/server-packet-type';
import { PacketReader } from '../util/packet-reader';
import type { NcRequests } from './nc-requests';
import { parseNpcFlags } from './npc-flags';
import { type NpcRoster, parseNpc } from './npcs';
import type { PacketHandlers } from './packet-dispatcher';

/** Events of `NCClient` and their arguments. */
export interface NcClientEvents {
  loggedIn: [];
  message: [message: string];
  /** `isFatal` means that the account was refused and reconnecting cannot help. */
  disconnected: [message: string, isFatal: boolean];
}

/** The parts of `NCClient` that packets act on. */
export interface NcPacketContext {
  readonly events: EventEmitter<NcClientEvents>;
  readonly requests: NcRequests;
  readonly npcs: NpcRoster;
  readonly classNames: Set<string>;
  confirmLogin(): void;
  receiveWeaponList(names: string[]): void;
  handleDisconnectMessage(reason: string): void;
}

export function ncPacketHandlers(context: NcPacketContext): PacketHandlers {
  const { events, requests, npcs, classNames } = context;
  const confirmLogin = () => context.confirmLogin();

  return {
    [ServerPacketType.SLOGINDATA]: confirmLogin,
    [ServerPacketType.UNLIMITEDSIG]: confirmLogin,
    [ServerPacketType.DISMESSAGE]: (payload) =>
      context.handleDisconnectMessage(payload.toString('latin1')),
    [ServerPacketType.DRCLOG]: (payload) => {
      events.emit('message', `[NC] ${payload.toString('latin1')}`);
    },

    // The class list comes one name at a time, and can start before the login is confirmed.
    [ServerPacketType.SADDCLASS]: (payload) => {
      confirmLogin();
      classNames.add(payload.toString('latin1'));
    },
    [ServerPacketType.SNPCLISTPROPS]: (payload) => {
      const npc = parseNpc(payload);
      if (npc) npcs.addOrUpdate(npc);
    },
    [ServerPacketType.SWEAPONLIST]: (payload) =>
      context.receiveWeaponList(parseWeaponList(payload)),

    [ServerPacketType.SADDNPCWEAPON2]: (payload) => {
      const reader = new PacketReader(payload);
      const name = reader.readLength8String();
      const image = reader.available() ? reader.readLength8String() : '';
      requests.weaponScript.answer(name, [image, reader.readScriptText()]);
    },
    [ServerPacketType.SCLASSSCRIPT]: (payload) => {
      const reader = new PacketReader(payload);
      requests.classScript.answer(reader.readLength8String(), reader.readCommaText());
    },
    [ServerPacketType.SNPCSCRIPT]: (payload) => {
      const reader = new PacketReader(payload);
      requests.npcScript.answer(reader.readInt24(), reader.readCommaText());
    },
    [ServerPacketType.SNPCFLAGS]: (payload) => {
      const reader = new PacketReader(payload);
      requests.npcFlags.answer(reader.readInt24(), parseNpcFlags(reader.readCommaText()));
    },
    [ServerPacketType.NPCDATALIST]: (payload) =>
      requests.npcDetails.answerAll(new PacketReader(payload).readCommaText()),
  };
}

function parseWeaponList(payload: Buffer): string[] {
  const reader = PacketReader.tolerant(payload);
  const names: string[] = [];
  while (reader.available()) {
    const name = reader.readLength8String();
    if (name.trim()) names.push(name);
  }
  return names;
}
