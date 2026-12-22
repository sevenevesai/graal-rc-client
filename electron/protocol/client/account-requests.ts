import { log } from '../../logger';
import { RemoteControlPacket } from '../packets/remote-control-packet';
import { PacketReader } from '../util/packet-reader';
import { type FolderRightRule, parseFolderRightRules, splitRightsList } from './folder-rights';
import type { PacketSender } from './packet-sender';
import { type PendingRequest, PendingRequests } from './pending-requests';
import type { PlayerProps } from './player-props';
import { parsePlayerRights, type PlayerRights } from './player-rights';

const REQUEST_TIMEOUT_MS = 10_000;
const LOGGED_RIGHTS_CHARS = 200;

/** Reads what the server stores per account: properties, rights and staff comments. */
export class AccountRequests {
  private readonly props = new PendingRequests<PlayerProps>();
  private readonly rights = new PendingRequests<PlayerRights>();
  private readonly comments = new PendingRequests<string>();
  private readonly folderRules = new Map<string, Promise<FolderRightRule[] | null>>();

  constructor(private readonly sender: PacketSender) {}

  async requestProps(account: string): Promise<PlayerProps> {
    this.sender.send(RemoteControlPacket.DWANTACCPLPROPS, (packet) => {
      packet.writeLength8String(account);
      packet.writeInt8(0);
    });
    return waitForReply(this.props, account, 'Player props');
  }

  /** The request a properties reply belongs to, for the caller to resolve. */
  propsRequestFor(account: string): PendingRequest<PlayerProps, string> | undefined {
    return requestFor(this.props, account);
  }

  async requestRights(account: string): Promise<PlayerRights> {
    this.sender.send(RemoteControlPacket.GETLOCALRIGHTS, (packet) => packet.writeString(account));
    return waitForReply(this.rights, account, 'Player rights');
  }

  receiveRights(payload: Buffer): void {
    const rights = parsePlayerRights(payload);
    requestFor(this.rights, rights.account)?.resolve(rights);
  }

  async requestComments(name: string): Promise<string> {
    this.sender.send(RemoteControlPacket.GETCOMMENTS, (packet) => packet.writeString(name));
    return waitForReply(this.comments, name, 'Comments');
  }

  receiveComments(payload: Buffer): void {
    const reader = PacketReader.tolerant(payload);
    const name = reader.readLength8String();
    requestFor(this.comments, name)?.resolve(reader.readString());
  }

  /** See `RCClient.getAccountFolderRightRules`. */
  getFolderRules(account: string): Promise<FolderRightRule[] | null> {
    const key = account.toLowerCase();
    const known = this.folderRules.get(key);
    if (known) return known;

    const request = this.requestRights(account).then(
      (rights) => this.readFolderRules(account, rights.folderAccess),
      (error: unknown) => {
        // A timeout stays cached, so that not every sync waits it out again. Anything else, such
        // as a dropped connection or a rights dialog asking for the same account, is worth
        // another try.
        if (!String(error).includes('timeout') && this.folderRules.get(key) === request) {
          this.folderRules.delete(key);
        }
        log(`[RC] No folder rights for ${account}, scripts are not filtered: ${error}`);
        return null;
      },
    );
    this.folderRules.set(key, request);
    return request;
  }

  forgetFolderRules(): void {
    this.folderRules.clear();
  }

  private readFolderRules(account: string, folderAccess: string): FolderRightRule[] | null {
    const rules = parseFolderRightRules(splitRightsList(folderAccess));
    // Empty text is the server saying "no rights". Text that yields no rule is a gap in the
    // parser, and must not drop every script.
    if (rules.length > 0 || folderAccess.trim() === '') return rules;
    log(
      `[RC] Could not parse the folder rights of ${account}, scripts are not filtered: ` +
        JSON.stringify(folderAccess.slice(0, LOGGED_RIGHTS_CHARS)),
    );
    return null;
  }
}

function waitForReply<Reply>(
  requests: PendingRequests<Reply>,
  account: string,
  label: string,
): Promise<Reply> {
  return requests.replace(account.toLowerCase(), REQUEST_TIMEOUT_MS, `${label} request timeout`);
}

/**
 * Asked for a community name, the server answers with the account name behind it (`Graal` and
 * digits). A reply that matches no request therefore belongs to the only one waiting, if there is
 * exactly one.
 */
function requestFor<Reply>(
  requests: PendingRequests<Reply>,
  account: string,
): PendingRequest<Reply, string> | undefined {
  const key = account.toLowerCase();
  const exact = requests.find((requested) => requested === key);
  if (exact || requests.size === 0) return exact;
  if (requests.size === 1) return requests.oldest();
  log(`[RC] Dropped a reply about ${account}: it matches none of ${requests.size} requests`);
  return undefined;
}
