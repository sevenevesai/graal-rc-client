import { describe, expect, it, vi } from 'vitest';
import { NCClient } from '../../electron/protocol/client/nc-client';
import { parseNpcDetails } from '../../electron/protocol/client/npc-details';
import { formatNpcFlags, parseNpcFlags } from '../../electron/protocol/client/npc-flags';
import { Format } from '../../electron/protocol/codec/format';
import { ObservableConnection } from '../../electron/protocol/connection/observable-connection';
import { NPCProperty } from '../../electron/protocol/packets/npc-property';
import { RemoteControlPacket } from '../../electron/protocol/packets/remote-control-packet';
import { ServerPacketType } from '../../electron/protocol/packets/server-packet-type';
import { connectNc, CREDENTIAL, type FakeServer, mockConnection } from './fake-server';

function addNpc(server: FakeServer, id: number, name: string): void {
  server.reply(ServerPacketType.SNPCLISTPROPS, (packet) => {
    packet.writeInt24(id);
    packet.writeInt8(NPCProperty.NAME);
    packet.writeLength8String(name);
    packet.writeInt8(60); // A property the client does not know.
    packet.writeLength8String('ignored');
    packet.writeInt8(NPCProperty.TYPE);
    packet.writeLength8String('OBJECT');
  });
}

function sendWeapon(server: FakeServer, name: string, script: string): void {
  server.reply(ServerPacketType.SADDNPCWEAPON2, (packet) => {
    packet.writeLength8String(name);
    packet.writeLength8String('icon.png');
    packet.writeScriptText(script);
  });
}

describe('login', () => {
  it('rejects a refused account and does not try again', async () => {
    const server = mockConnection(Format.ZLIB);
    const nc = new NCClient({ host: 'example.org', port: 1 });
    const onDisconnect = vi.fn();
    nc.on('disconnected', onDisconnect);
    const login = nc.login(CREDENTIAL);
    await server.loginSent();
    server.replyText(ServerPacketType.DISMESSAGE, "You don't have admin rights");
    server.hangUp();
    await expect(login).rejects.toThrow("[DISCONNECT] You don't have admin rights");
    expect(onDisconnect).toHaveBeenCalledWith("You don't have admin rights", true);
    expect(ObservableConnection.connect).toHaveBeenCalledTimes(1);
  });

  it('reconnects when the connection drops, unless it was closed on purpose', async () => {
    const { nc, server } = await connectNc();
    vi.mocked(ObservableConnection.connect).mockRejectedValue(new Error('unreachable'));
    server.hangUp();
    expect(() => nc.getClassList()).toThrow('Not logged in to server');
    expect(ObservableConnection.connect).toHaveBeenCalledTimes(2);

    const { nc: other, server: otherServer } = await connectNc();
    vi.mocked(ObservableConnection.connect).mockClear();
    other.disconnect();
    otherServer.hangUp();
    expect(ObservableConnection.connect).not.toHaveBeenCalled();
  });
});

describe('script requests', () => {
  it('match replies by name, whatever order they arrive in', async () => {
    const { nc, server } = await connectNc();
    const scripts = Promise.all([nc.getWeapon('One'), nc.getWeapon('Tools/Two')]);
    sendWeapon(server, 'Tools/Two', 'second\n');
    sendWeapon(server, 'One', 'first');
    await expect(scripts).resolves.toEqual([
      { name: 'One', image: 'icon.png', script: 'first' },
      { name: 'Tools/Two', image: 'icon.png', script: 'second\r\n' },
    ]);
  });

  it('use the id for NPCs', async () => {
    const { nc, server } = await connectNc();
    addNpc(server, 1003, 'Bank');
    const script = nc.getNpcScript('Bank');
    server.reply(ServerPacketType.SNPCSCRIPT, (packet) => {
      packet.writeInt24(1003);
      packet.writeCommaText('one\ntwo');
    });
    await expect(script).resolves.toEqual({ name: 'Bank', script: 'one\r\ntwo' });
    await expect(nc.getNpcScript('Unknown')).rejects.toThrow('NPC not found');
  });

  it('fail when RC chat reports missing rights', async () => {
    const { nc, server } = await connectNc();
    addNpc(server, 1003, 'Bank');
    const refused = [nc.getWeapon('Secret'), nc.getNpcScript('Bank'), nc.getNpcFlags('Bank')];
    const allowed = nc.getClass('shop');
    const outcomes = Promise.allSettled(refused);
    nc.rejectScriptRequest('WEAPONS', 'Secret');
    nc.rejectScriptRequest('NPCS', 'Bank');
    nc.rejectScriptRequest('CLASSES', 'other');
    expect((await outcomes).map(({ status }) => status)).toEqual(refused.map(() => 'rejected'));

    server.reply(ServerPacketType.SCLASSSCRIPT, (packet) => {
      packet.writeLength8String('shop');
      packet.writeCommaText('ok');
    });
    await expect(allowed).resolves.toEqual({ name: 'shop', script: 'ok' });
  });
});

it('asks for the weapon list again only after a weapon was added or deleted', async () => {
  const { nc, server } = await connectNc();
  const answer = () =>
    server.reply(ServerPacketType.SWEAPONLIST, (packet) => packet.writeLength8String('One'));
  const asked = () => server.sentWithId(RemoteControlPacket.GETWEAPONLIST).length;

  const first = nc.getWeaponList();
  answer();
  await expect(first).resolves.toEqual(['One']);
  await nc.getWeaponList();
  expect(asked()).toBe(1);

  nc.createWeapon('Two', '', '');
  const second = nc.getWeaponList();
  answer();
  await second;
  expect(asked()).toBe(2);
});

it('keeps the class and NPC lists the server sends piece by piece', async () => {
  const { nc, server } = await connectNc();
  expect(nc.getNextNpcId()).toBe(1000);
  addNpc(server, 1003, 'Bank');
  addNpc(server, 1004, 'Shop');
  addNpc(server, 1003, 'Vault');
  server.replyText(ServerPacketType.SADDCLASS, 'shop');
  expect(nc.getNpcList().map((npc) => [npc.getId(), npc.getName(), npc.getType()])).toEqual([
    [1003, 'Vault', 'OBJECT'],
    [1004, 'Shop', 'OBJECT'],
  ]);
  expect(nc.getClassList()).toEqual(['shop']);
  expect(nc.getNextNpcId()).toBe(1005);

  nc.createNpc('New', 'town.nw', 30.5, 30, -1, 'OBJECT', 'player1');
  expect(server.sentWithId(RemoteControlPacket.ADDDBNPC)).toEqual([
    'New,1005,OBJECT,player1,town.nw,30.5,30',
  ]);
});

describe('NPC flags', () => {
  it('converts values that survive the way back', () => {
    const text = 'gold=12\r\nrate=1.5\r\nopen=true\r\nitems=a,b\r\nzip=0123\r\nnote=a=b\r\nempty=';
    const flags = parseNpcFlags(text);
    expect(flags).toEqual({
      gold: 12,
      rate: 1.5,
      open: true,
      items: ['a', 'b'],
      zip: '0123',
      note: 'a=b',
      empty: '',
    });
    expect(formatNpcFlags(flags)).toBe(text);
  });

  it('ignores lines without a name or a value', () => {
    expect(parseNpcFlags('=x\r\nflag\r\n\r\n')).toEqual({});
  });
});

it('parseNpcDetails reads both entry forms and ignores unknown keys', () => {
  expect(
    parseNpcDetails('SCRIPTER=player1,image door.png,"JOINEDCLASSES=shop,door",FOO=1,LEVEL'),
  ).toEqual({ scripter: 'player1', image: 'door.png', joinedClasses: ['shop', 'door'] });
});

it('asks for NPC details one at a time, because the reply does not name the NPC', async () => {
  const { nc, server } = await connectNc();
  addNpc(server, 1003, 'Bank');
  addNpc(server, 1004, 'Shop');
  const both = Promise.all([nc.getFullNpcData('Bank', false), nc.getFullNpcData('Shop', false)]);
  for (const level of ['bank.nw', 'shop.nw']) {
    const asked = level === 'bank.nw' ? 1 : 2;
    await vi.waitFor(() =>
      expect(server.sentWithId(RemoteControlPacket.GETNPCPROPS)).toHaveLength(asked),
    );
    server.reply(ServerPacketType.NPCDATALIST, (packet) => packet.writeCommaText(`LEVEL=${level}`));
  }
  expect((await both).map(({ name, level }) => [name, level])).toEqual([
    ['Bank', 'bank.nw'],
    ['Shop', 'shop.nw'],
  ]);
});
