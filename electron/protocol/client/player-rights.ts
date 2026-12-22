import { PacketReader } from '../util/packet-reader';
import type { PacketWriter } from '../util/packet-writer';

export interface PlayerRights {
  account: string;
  /** One bit per right. */
  rights: number;
  ipRange: string;
  /** Folder rules as the account has them, in the syntax `folder-rights.ts` describes. */
  folderAccess: string;
}

/**
 * Reads a rights packet (62): account, Int40 rights, IP range, then an Int16 length and the folder
 * rules. Servers leave out the parts from the IP range on when they are empty.
 */
export function parsePlayerRights(payload: Buffer): PlayerRights {
  const reader = PacketReader.tolerant(payload);
  const account = reader.readLength8String();
  const rights = reader.readInt40();
  const ipRange = reader.readLength8String();
  const folderAccessLength = reader.readInt16();
  const folderAccess =
    folderAccessLength <= reader.remaining() ? reader.readString(folderAccessLength) : '';
  return { account, rights, ipRange, folderAccess };
}

export function writePlayerRights(packet: PacketWriter, change: PlayerRights): void {
  packet.writeLength8String(change.account);
  packet.writeInt40(change.rights);
  packet.writeLength8String(change.ipRange);
  if (!change.folderAccess) return;
  packet.writeInt16(change.folderAccess.length);
  packet.writeString(change.folderAccess);
}
