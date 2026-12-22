import { describe, expect, it } from 'vitest';
import { ServerLister } from '../../electron/protocol/client/server-lister';
import { Format } from '../../electron/protocol/codec/format';
import { readServerList, Server } from '../../electron/protocol/server-list/server';
import { ServerListReply } from '../../electron/protocol/server-list/server-list-packet';
import { PacketReader } from '../../electron/protocol/util/packet-reader';
import { PacketWriter } from '../../electron/protocol/util/packet-writer';
import { CREDENTIAL, mockConnection } from './fake-server';

const FIELDS = ['H My Server', 'English', 'A server', 'https://example.org', '1.0', '12'];
const ADDRESS_FIELDS = ['10.0.0.5', '14900'];

function serverList(...servers: string[][]): Buffer {
  const packet = new PacketWriter();
  packet.writeInt8(servers.length);
  for (const fields of servers) {
    packet.writeInt8(fields.length);
    for (const field of fields) packet.writeLength8String(field);
  }
  return packet.getBytes();
}

describe('readServerList', () => {
  it('reads every server', () => {
    const list = serverList([...FIELDS, ...ADDRESS_FIELDS], ['Other']);
    const [first, second] = readServerList(new PacketReader(list));
    expect(first).toMatchObject({
      name: 'My Server',
      category: 'HOSTED',
      playercount: 12,
      address: { host: '10.0.0.5', port: 14900 },
    });
    expect(second).toMatchObject({ name: 'Other', category: 'PLAYERWORLD', playercount: 0 });
  });

  it('gives the servers it holds when it was cut short', () => {
    const list = serverList([...FIELDS, ...ADDRESS_FIELDS], ['Other']);
    const cut = list.subarray(0, list.length - 7);
    expect(readServerList(PacketReader.tolerant(cut)).map((server) => server.name)).toEqual([
      'My Server',
    ]);
  });
});

it.each([
  ['P Gold', 'Gold', 'GOLD'],
  ['3 Space', 'Space', '3D'],
  ['U New', 'New', 'UNDER_CONSTRUCTION'],
  ['X Files', 'Files', 'PLAYERWORLD'],
  ['Plain', 'Plain', 'PLAYERWORLD'],
])('takes the category of %j from its prefix', (listed, name, category) => {
  const server = new Server(listed, '', '', '', '', 0, { host: '', port: 0 });
  expect([server.name, server.category]).toEqual([name, category]);
});

describe('ServerLister', () => {
  it('rejects with the reason when the account is refused', async () => {
    const server = mockConnection(Format.DYNAMIC);
    const servers = expect(ServerLister.getServers(CREDENTIAL)).rejects.toThrow('Wrong password');
    await server.loginSent();
    server.replyText(ServerListReply.ERROR, 'Wrong password');
    await servers;
    expect(server.isClosed).toBe(true);
  });

  it('resolves with the list', async () => {
    const server = mockConnection(Format.DYNAMIC);
    const servers = ServerLister.getServers(CREDENTIAL);
    await server.loginSent();
    server.reply(ServerListReply.SERVERS, (packet) => packet.writeBytes(serverList(['One'])));
    expect((await servers).map(({ name }) => name)).toEqual(['One']);
  });
});
