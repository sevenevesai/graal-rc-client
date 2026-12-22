import { PlayerProperty } from '../packets/player-property';
import { PacketReader } from '../util/packet-reader';

export class Player {
  constructor(
    private readonly id: number,
    private readonly account: string,
    private nickname: string,
    private level: string,
  ) {}

  getId(): number {
    return this.id;
  }

  getAccount(): string {
    return this.account;
  }

  getNickname(): string {
    return this.nickname;
  }

  getLevel(): string {
    return this.level;
  }

  setNickname(nickname: string): void {
    this.nickname = nickname;
  }

  setLevel(level: string): void {
    this.level = level;
  }
}

/** Everyone the server has announced as online. */
export class PlayerRoster {
  private players: Player[] = [];

  all(): readonly Player[] {
    return this.players;
  }

  findById(id: number): Player | undefined {
    return this.players.find((player) => player.getId() === id);
  }

  findByAccount(account: string): Player | undefined {
    return this.players.find((player) => player.getAccount() === account);
  }

  clear(): void {
    this.players = [];
  }

  add(payload: Buffer): Player {
    const player = readPlayer(payload);
    this.players.push(player);
    return player;
  }

  /** Returns the player who left, if they were known. */
  remove(id: number): Player | undefined {
    const player = this.findById(id);
    this.players = this.players.filter((other) => other.getId() !== id);
    return player;
  }

  /** Applies the first property of an update; the ones that follow are not used here. */
  update(payload: Buffer): void {
    const reader = PacketReader.tolerant(payload);
    const player = this.findById(reader.readInt16());
    const property = reader.readInt8();
    if (property === PlayerProperty.NICKNAME) player?.setNickname(reader.readLength8String());
    if (property === PlayerProperty.CURRENT_LEVEL) player?.setLevel(reader.readLength8String());
  }
}

function readPlayer(payload: Buffer): Player {
  const reader = PacketReader.tolerant(payload);
  const id = reader.readInt16();
  const account = reader.readLength8String();
  let nickname = '';
  let level = '';
  while (reader.available()) {
    const property = reader.readInt8();
    const value = reader.readLength8String();
    if (property === PlayerProperty.NICKNAME) nickname = value;
    if (property === PlayerProperty.CURRENT_LEVEL) level = value;
  }
  return new Player(id, account, nickname, level);
}
