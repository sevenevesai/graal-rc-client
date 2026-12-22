import {
  MAX_PLAYER_PROPERTY_ID,
  PlayerProperty,
  skippedPropertyType,
} from '../packets/player-property';
import { PacketReader } from '../util/packet-reader';
import { MAX_LENGTH8, PacketWriter } from '../util/packet-writer';

export interface PlayerProps {
  playerId: number;
  account: string;
  world: string;
  nickname: string;
  /** In half hearts, like `curPower`. */
  maxPower: number;
  curPower: number;
  arrowCount: number;
  bombCount: number;
  gloveLevel: number;
  swordImage: string;
  swordPower: number;
  shieldImage: string;
  shieldPower: number;
  headImage: string;
  bodyImage: string;
  colors: { skin: number; coat: number; sleeves: number; shoes: number; belt: number };
  status: number;
  level: string;
  gani: string;
  guild: string;
  guildNick: string;
  flags: string[];
  chests: string[];
  weapons: string[];
}

/**
 * Separates the properties from the flags, chests and weapons. Known from observation: 0x92
 * decodes to 114, which is not a property id.
 */
const LISTS_MARKER = Buffer.from([0x92, 0x7e]);
const MAX_FLAGS = 10_000;
const MAX_WEAPONS = 250;

/** Head images 0 to 99 are numbered files; from here on the value is 100 plus a name length. */
const CUSTOM_HEAD = 100;
const BODY_NAME_LENGTH = { min: 4, max: 100 };

interface Equipment {
  readonly name: 'sword' | 'shield';
  /** Powers up to this one have an image of their own, such as `sword4.png`. */
  readonly standardImages: number;
  /** Added to the power when a custom image name follows. */
  readonly customOffset: number;
}
const SWORD: Equipment = { name: 'sword', standardImages: 4, customOffset: 30 };
const SHIELD: Equipment = { name: 'shield', standardImages: 3, customOffset: 10 };
/** Values from here on announce a custom image. */
const FIRST_CUSTOM_VALUE = 10;

/**
 * Reads a player properties packet (72):
 *
 *   Int16 player id, account, world
 *   Int8 property count, then [Int8 id][value] pairs
 *   an extension of unknown layout, closed by `LISTS_MARKER`
 *   Int16 count + flags, Int16 count + chests, Int8 count + weapons
 *
 * The layout varies between servers and packets can be cut short. Reading is tolerant: whatever
 * cannot be read keeps its default.
 */
export function parsePlayerProps(payload: Buffer): PlayerProps {
  const reader = PacketReader.tolerant(payload);
  const props: PlayerProps = {
    playerId: reader.readInt16(),
    account: reader.readLength8String(),
    world: reader.readLength8String(),
    nickname: '',
    maxPower: 0,
    curPower: 0,
    arrowCount: 0,
    bombCount: 0,
    gloveLevel: 0,
    swordImage: '',
    swordPower: 0,
    shieldImage: '',
    shieldPower: 0,
    headImage: '',
    bodyImage: '',
    colors: { skin: 0, coat: 0, sleeves: 0, shoes: 0, belt: 0 },
    status: 0,
    level: '',
    gani: '',
    guild: '',
    guildNick: '',
    flags: [],
    chests: [],
    weapons: [],
  };

  readProperties(reader, props);
  const extension = payload.subarray(reader.getPosition());
  // Accounts without a body property still carry the image in the extension.
  if (!props.bodyImage) props.bodyImage = findBodyImage(extension);

  const marker = extension.indexOf(LISTS_MARKER);
  if (marker >= 0) readLists(extension.subarray(marker + LISTS_MARKER.length), props);
  return props;
}

/**
 * The announced count can be too high: some servers add the flags, chests and weapons to it.
 * Properties come in ascending order without repeats, so a lower or unknown id marks their end.
 */
function readProperties(reader: PacketReader, props: PlayerProps): void {
  const count = reader.readInt8();
  let lastId = -1;
  for (let i = 0; i < count && reader.available(); i++) {
    const id = reader.peekInt8();
    if (id > MAX_PLAYER_PROPERTY_ID || id <= lastId) return;
    reader.skip(1);
    readProperty(reader, id, props);
    lastId = id;
  }
}

function readProperty(reader: PacketReader, id: number, props: PlayerProps): void {
  switch (id) {
    case PlayerProperty.NICKNAME:
      props.nickname = reader.readLength8String();
      break;
    case PlayerProperty.MAX_POWER:
      props.maxPower = reader.readInt8();
      break;
    case PlayerProperty.CURRENT_POWER:
      props.curPower = reader.readInt8();
      break;
    case PlayerProperty.ARROWS:
      props.arrowCount = reader.readInt8();
      break;
    case PlayerProperty.BOMBS:
      props.bombCount = reader.readInt8();
      break;
    case PlayerProperty.GLOVE_POWER:
      props.gloveLevel = reader.readInt8();
      break;
    case PlayerProperty.SWORD:
      ({ power: props.swordPower, image: props.swordImage } = readEquipment(reader, SWORD));
      break;
    case PlayerProperty.SHIELD:
      ({ power: props.shieldPower, image: props.shieldImage } = readEquipment(reader, SHIELD));
      break;
    case PlayerProperty.ANIMATION:
      props.gani = reader.readLength8String();
      break;
    case PlayerProperty.HEAD_IMAGE:
      props.headImage = readHeadImage(reader);
      break;
    case PlayerProperty.BODY_IMAGE:
      props.bodyImage = reader.readLength8String();
      break;
    case PlayerProperty.COLORS:
      props.colors.skin = reader.readInt8();
      props.colors.coat = reader.readInt8();
      props.colors.sleeves = reader.readInt8();
      props.colors.shoes = reader.readInt8();
      props.colors.belt = reader.readInt8();
      break;
    case PlayerProperty.STATUS:
      props.status = reader.readInt8();
      break;
    case PlayerProperty.CURRENT_LEVEL:
      props.level = reader.readLength8String();
      break;
    case PlayerProperty.GUILD_NAME:
      props.guild = reader.readLength8String();
      break;
    case PlayerProperty.GUILD_NICK:
      props.guildNick = reader.readLength8String();
      break;
    default:
      skipProperty(reader, id);
  }
}

function skipProperty(reader: PacketReader, id: number): void {
  switch (skippedPropertyType(id)) {
    case 'byte':
      reader.skip(1);
      break;
    case 'int16':
      reader.skip(2);
      break;
    case 'int40':
      reader.skip(5);
      break;
    case 'string':
      reader.readLength8Buffer();
      break;
  }
}

function readEquipment(
  reader: PacketReader,
  { name, standardImages, customOffset }: Equipment,
): { power: number; image: string } {
  const value = reader.readInt8();
  if (value === 0) return { power: 0, image: '' };
  if (value < FIRST_CUSTOM_VALUE) {
    return { power: value, image: `${name}${Math.min(value, standardImages)}.png` };
  }
  return { power: value - customOffset, image: reader.readLength8String() };
}

function readHeadImage(reader: PacketReader): string {
  const value = reader.readInt8();
  if (value < CUSTOM_HEAD) return `head${value}.png`;
  const length = value - CUSTOM_HEAD;
  return reader.remaining() >= length ? reader.readString(length) : '';
}

/** Looks for `40 xx 43 [length][name]`, the bytes that surround the body image in the extension. */
function findBodyImage(extension: Buffer): string {
  const lastStart = extension.length - 6;
  for (let i = 0; i <= lastStart; i++) {
    if (extension[i] !== 0x40 || extension[i + 2] !== 0x43) continue;
    const reader = PacketReader.tolerant(extension.subarray(i + 3));
    const length = reader.readInt8();
    if (length < BODY_NAME_LENGTH.min || length > BODY_NAME_LENGTH.max) continue;
    if (length > reader.remaining()) continue;
    const name = reader.readString(length);
    if (/body|\.png|\.gif/.test(name)) return name;
  }
  return '';
}

function readLists(lists: Buffer, props: PlayerProps): void {
  const reader = PacketReader.tolerant(lists);
  const flagCount = reader.readInt16();
  if (flagCount <= MAX_FLAGS && flagCount <= reader.remaining()) {
    props.flags = readStrings(reader, flagCount);
  }
  if (reader.remaining() >= 2) {
    const chestCount = reader.readInt16();
    if (chestCount <= MAX_FLAGS) props.chests = readStrings(reader, chestCount);
  }
  if (reader.available()) {
    const weaponCount = reader.readInt8();
    if (weaponCount <= MAX_WEAPONS) props.weapons = readStrings(reader, weaponCount);
  }
}

/** Stops at the first entry that does not fit, so a wrong count cannot run into other data. */
function readStrings(reader: PacketReader, count: number): string[] {
  const strings: string[] = [];
  for (let i = 0; i < count && reader.available(); i++) {
    const length = reader.peekInt8();
    if (length > MAX_LENGTH8 || length + 1 > reader.remaining()) break;
    const text = reader.readLength8String();
    if (text) strings.push(text);
  }
  return strings;
}

/**
 * Writes the payload that changes a player's properties. Properties that are left out keep their
 * value, but flags, chests and weapons are always replaced as a whole.
 */
export function writePlayerProps(
  packet: PacketWriter,
  account: string,
  props: Partial<PlayerProps>,
): void {
  packet.writeLength8String(account);
  packet.writeLength8String(props.world ?? 'main');

  const { count, bytes } = encodeProperties(props);
  packet.writeInt8(count);
  packet.writeBytes(bytes);

  const { flags = [], chests = [], weapons = [] } = props;
  packet.writeInt16(flags.length);
  for (const flag of flags) packet.writeLength8String(flag);
  packet.writeInt16(chests.length);
  for (const chest of chests) packet.writeLength8String(chest);
  packet.writeInt8(weapons.length);
  for (const weapon of weapons) packet.writeLength8String(weapon);
}

/** In ascending id order, as the server sends them. */
function encodeProperties(props: Partial<PlayerProps>): { count: number; bytes: Buffer } {
  const packet = new PacketWriter();
  let count = 0;
  const put = <T>(id: number, value: T | undefined, write: (value: T) => void) => {
    if (value === undefined) return;
    count++;
    packet.writeInt8(id);
    write(value);
  };
  const byte = (value: number) => packet.writeInt8(value);
  const string = (value: string) => packet.writeLength8String(value);

  put(PlayerProperty.NICKNAME, props.nickname, string);
  put(PlayerProperty.MAX_POWER, props.maxPower, byte);
  put(PlayerProperty.CURRENT_POWER, props.curPower, byte);
  put(PlayerProperty.ARROWS, props.arrowCount, byte);
  put(PlayerProperty.BOMBS, props.bombCount, byte);
  put(PlayerProperty.GLOVE_POWER, props.gloveLevel, byte);
  put(PlayerProperty.SWORD, equipmentChange(props.swordPower, props.swordImage), (sword) =>
    writeEquipment(packet, SWORD, sword),
  );
  put(PlayerProperty.SHIELD, equipmentChange(props.shieldPower, props.shieldImage), (shield) =>
    writeEquipment(packet, SHIELD, shield),
  );
  put(PlayerProperty.ANIMATION, props.gani, string);
  put(PlayerProperty.HEAD_IMAGE, props.headImage, (image) => writeHeadImage(packet, image));
  put(PlayerProperty.BODY_IMAGE, props.bodyImage, string);
  put(PlayerProperty.COLORS, props.colors, ({ skin, coat, sleeves, shoes, belt }) =>
    [skin, coat, sleeves, shoes, belt].forEach(byte),
  );
  put(PlayerProperty.STATUS, props.status, byte);
  put(PlayerProperty.CURRENT_LEVEL, props.level, string);
  put(PlayerProperty.GUILD_NAME, props.guild, string);
  put(PlayerProperty.GUILD_NICK, props.guildNick, string);
  return { count, bytes: packet.getBytes() };
}

/** Power and image share one property, so changing either sends both. */
function equipmentChange(
  power: number | undefined,
  image: string | undefined,
): { power: number; image: string } | undefined {
  if (power === undefined && image === undefined) return undefined;
  return { power: power ?? 1, image: image ?? '' };
}

function writeEquipment(
  packet: PacketWriter,
  { name, standardImages, customOffset }: Equipment,
  { power, image }: { power: number; image: string },
): void {
  const hasStandardImage = new RegExp(`^${name}[1-${standardImages}]\\.png$`, 'i').test(image);
  if (power === 0 || image === '') {
    packet.writeInt8(0);
  } else if (hasStandardImage && power <= standardImages) {
    packet.writeInt8(power);
  } else {
    packet.writeInt8(power + customOffset);
    packet.writeLength8String(image);
  }
}

function writeHeadImage(packet: PacketWriter, image: string): void {
  const number = /^head(\d+)\.png$/i.exec(image)?.[1];
  if (number !== undefined && parseInt(number, 10) < CUSTOM_HEAD) {
    packet.writeInt8(parseInt(number, 10));
  } else {
    packet.writeInt8(CUSTOM_HEAD + image.length);
    packet.writeString(image);
  }
}
