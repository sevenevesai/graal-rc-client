import { describe, expect, it, vi } from 'vitest';
import { RCClient } from '../../electron/protocol/client/rc-client';
import { Format } from '../../electron/protocol/codec/format';
import { RemoteControlPacket } from '../../electron/protocol/packets/remote-control-packet';
import { ServerPacketType } from '../../electron/protocol/packets/server-packet-type';
import { type PacketWriter } from '../../electron/protocol/util/packet-writer';
import { connectRc, CREDENTIAL, type FakeServer, mockConnection } from './fake-server';

const writeListing = (path: string) => (packet: PacketWriter) => packet.writeLength8String(path);

function writeFile(name: string, content: string) {
  return (packet: PacketWriter) => {
    packet.writeInt40(1_700_000_000);
    packet.writeLength8String(name);
    packet.writeString(content);
  };
}

function addPlayer(server: FakeServer, id: number, account: string, nickname: string): void {
  server.reply(ServerPacketType.SADDPLAYER, (packet) => {
    packet.writeInt16(id);
    packet.writeLength8String(account);
    packet.writeInt8(0);
    packet.writeLength8String(nickname);
  });
}

describe('login', () => {
  it('rejects with the message when the IP address is refused', async () => {
    const server = mockConnection(Format.DYNAMIC);
    const login = new RCClient({ host: 'example.org', port: 1 }).login(CREDENTIAL);
    await server.loginSent();
    server.replyText(ServerPacketType.DISMESSAGE, 'Your IP is not in the allowed range');
    await expect(login).rejects.toThrow('Your IP is not in the allowed range');
    expect(server.isClosed).toBe(true);
  });

  it('gives up after several frames that do not decode', async () => {
    const server = mockConnection(Format.DYNAMIC);
    const login = new RCClient({ host: 'example.org', port: 1 }).login(CREDENTIAL);
    await server.loginSent();
    for (let i = 0; i < 3; i++) server.sendRawFrame(Buffer.from([Format.ZLIB, 1, 2, 3]));
    await expect(login).rejects.toThrow('packet decryption errors');
  });

  it('refuses to send before the login and after a disconnect', async () => {
    const { rc } = await connectRc();
    expect(rc.isConnected()).toBe(true);
    rc.disconnect();
    expect(rc.isConnected()).toBe(false);
    expect(() => rc.kickPlayer(1)).toThrow('Not logged in to server');
    await expect(rc.getServerOptions()).rejects.toThrow('Not logged in to server');
  });
});

describe('disconnect messages', () => {
  it('reports the reason and closes the connection', async () => {
    const { rc, server } = await connectRc();
    const onDisconnect = vi.fn();
    rc.on('disconnected', onDisconnect);
    server.replyText(ServerPacketType.DISMESSAGE, 'Server is restarting');
    expect(onDisconnect).toHaveBeenCalledWith('Server is restarting');
    expect(server.isClosed).toBe(true);
  });

  it('reports a connection that drops without a message, once', async () => {
    const { rc, server } = await connectRc();
    const onDisconnect = vi.fn();
    rc.on('disconnected', onDisconnect);
    server.hangUp();
    expect(onDisconnect.mock.calls).toEqual([['The connection to the server was lost']]);

    const { rc: refused, server: refusing } = await connectRc();
    onDisconnect.mockClear();
    refused.on('disconnected', onDisconnect);
    refusing.replyText(ServerPacketType.DISMESSAGE, 'Server is restarting');
    refusing.hangUp();
    expect(onDisconnect.mock.calls).toEqual([['Server is restarting']]);
  });

  it('ignores a fragment of listing data that looks like one', async () => {
    const { rc, server } = await connectRc();
    const onDisconnect = vi.fn();
    const onChat = vi.fn();
    rc.on('disconnected', onDisconnect);
    rc.on('chat', onChat);
    server.replyText(ServerPacketType.DISMESSAGE, '\x9c\x81a.nw\x83\xff');
    expect(onDisconnect).not.toHaveBeenCalled();
    expect(onChat).toHaveBeenCalledWith(expect.stringContaining('[WARN]'));
    expect(rc.isConnected()).toBe(true);
  });
});

it('tracks players and names the sender of a private message', async () => {
  const { rc, server } = await connectRc();
  const onMessage = vi.fn();
  const onLeft = vi.fn();
  rc.on('private-message', onMessage);
  rc.on('player-left', onLeft);
  addPlayer(server, 300, 'player2', 'Nick');
  server.reply(ServerPacketType.SPRIVMESSAGE, (packet) => {
    packet.writeInt16(300);
    packet.writeCommaText('\nhello\nthere');
  });
  expect(onMessage).toHaveBeenCalledWith(300, 'player2', 'Nick', 'hello\r\nthere');

  server.reply(ServerPacketType.SDELPLAYER, (packet) => packet.writeInt16(300));
  expect(onLeft).toHaveBeenCalledWith('player2', 'Nick', '');
  expect(rc.getPlayers()).toEqual([]);
});

describe('account requests', () => {
  const writeRights = (account: string, folderAccess: string) => (packet: PacketWriter) => {
    packet.writeLength8String(account);
    packet.writeInt40(3);
    packet.writeLength8String('*.*.*.*');
    packet.writeInt16(folderAccess.length);
    packet.writeString(folderAccess);
  };

  it('accepts a reply under the account name behind a community name', async () => {
    const { rc, server } = await connectRc();
    const rights = rc.getPlayerRights('SomeName');
    server.reply(ServerPacketType.SLOCALRIGHTS, writeRights('Graal123', '"r levels/*"'));
    await expect(rights).resolves.toEqual({
      account: 'Graal123',
      rights: 3,
      ipRange: '*.*.*.*',
      folderAccess: '"r levels/*"',
    });
  });

  it('does not guess when several requests are waiting', async () => {
    const { rc, server } = await connectRc();
    const first = rc.getComments('One');
    const second = rc.getComments('Two');
    const writeComments = (name: string) => (packet: PacketWriter) => {
      packet.writeLength8String(name);
      packet.writeString(`about ${name}`);
    };
    server.reply(ServerPacketType.SCOMMENTS, writeComments('Graal123'));
    server.reply(ServerPacketType.SCOMMENTS, writeComments('two'));
    server.reply(ServerPacketType.SCOMMENTS, writeComments('one'));
    await expect(Promise.all([first, second])).resolves.toEqual(['about one', 'about two']);
  });

  it('reads the folder rules once, until told to forget them', async () => {
    const { rc, server } = await connectRc();
    const askTwice = Promise.all([
      rc.getAccountFolderRightRules('player1'),
      rc.getAccountFolderRightRules('PLAYER1'),
    ]);
    server.reply(ServerPacketType.SLOCALRIGHTS, writeRights('player1', '"r levels/*"'));
    const [rules, same] = await askTwice;
    expect(rules).toMatchObject([{ pattern: 'levels/*' }]);
    expect(same).toBe(rules);
    expect(server.sentWithId(RemoteControlPacket.GETLOCALRIGHTS)).toHaveLength(1);

    rc.forgetAccountFolderRightRules();
    const reread = rc.getAccountFolderRightRules('player1');
    server.reply(ServerPacketType.SLOCALRIGHTS, writeRights('player1', 'unreadable'));
    await expect(reread).resolves.toBeNull();
  });
});

describe('files', () => {
  it('makes a listed folder the current directory', async () => {
    const { rc, server } = await connectRc();
    const listing = rc.listDirectory('levels');
    server.reply(ServerPacketType.SFOLDER, writeListing('levels/'));
    await expect(listing).resolves.toEqual({ path: 'levels/', entries: [] });
    expect(rc.getCurrentDirectory()).toBe('levels/');
  });

  it('fails a listing and a download on the refusal in the log, and nothing else', async () => {
    const { rc, server } = await connectRc();
    const listing = rc.listDirectory('tileobjects');
    const refused = rc.downloadFile('levels/tiledefs/defs.txt');
    const other = rc.downloadFile('levels/tiledefs/pics1.png');

    server.replyText(ServerPacketType.SFOLDERLOG, 'No read rights for tileobjects/');
    server.replyText(ServerPacketType.SFOLDERLOG, 'File does not exist: levels/ganis/pics1.png');
    server.replyText(ServerPacketType.SFOLDERLOG, 'File does not exist: levels/tiledefs/defs.txt');
    await expect(listing).rejects.toThrow('No read rights for tileobjects/');
    await expect(refused).rejects.toThrow('File does not exist: levels/tiledefs/defs.txt');
    expect(rc.getPendingDownloadPaths()).toEqual(['levels/tiledefs/pics1.png']);

    server.reply(ServerPacketType.SRAWIMAGE, writeFile('pics1.png', 'image'));
    await expect(other).resolves.toEqual(Buffer.from('image'));
  });

  it('joins the pieces of a large file', async () => {
    const { rc, server } = await connectRc();
    const download = rc.downloadFile('logs/big.txt');
    server.replyText(ServerPacketType.SBIGFILESTART, 'big.txt');
    expect(rc.hasLargeFileInProgress()).toBe(true);
    server.reply(ServerPacketType.SRAWIMAGE, writeFile('big.txt', 'one,'));
    server.reply(ServerPacketType.SRAWIMAGE, writeFile('big.txt', 'two'));
    server.replyText(ServerPacketType.SBIGFILEEND, 'big.txt');
    await expect(download).resolves.toEqual(Buffer.from('one,two'));
    expect(rc.hasLargeFileInProgress()).toBe(false);
  });

  it('sends uploads one after the other, wrapping content that has newlines', async () => {
    const { rc, server } = await connectRc();
    const large = 'x'.repeat(40_000);
    await Promise.all([
      rc.uploadFile('large.txt', Buffer.from(large)),
      rc.uploadFile('small.txt', Buffer.from('no newline')),
      rc.uploadFile('lines.txt', Buffer.from('one\ntwo')),
    ]);
    const uploads = server.sent.filter(({ id }) => id !== RemoteControlPacket.GETSOPTIONS);
    expect(uploads.slice(1).map(({ id }) => id)).toEqual([
      RemoteControlPacket.UPLOADSTART,
      RemoteControlPacket.RAWDATA,
      RemoteControlPacket.RAWDATA,
      RemoteControlPacket.UPLOADEND,
      RemoteControlPacket.SAVEFILE,
      RemoteControlPacket.RAWDATA,
    ]);
    // Int24 length and newline, then a whole SAVEFILE packet with the name and content.
    expect(uploads[6].payload.slice(4)).toBe('})lines.txtone\ntwo');
  });

  it('leaves the current directory before uploading to the root', async () => {
    const { rc, server } = await connectRc();
    const listing = rc.listDirectory('levels');
    server.reply(ServerPacketType.SFOLDER, writeListing('levels/'));
    await listing;

    const upload = rc.uploadFile('readme.txt', Buffer.from('hello'));
    await vi.waitFor(() =>
      expect(server.sentWithId(RemoteControlPacket.GETFOLDER)).toEqual(['levels/', '']),
    );
    expect(server.sentWithId(RemoteControlPacket.SAVEFILE)).toEqual([]);
    server.reply(ServerPacketType.SFOLDER, writeListing(''));
    await upload;
    expect(server.sentWithId(RemoteControlPacket.SAVEFILE)).toHaveLength(1);
  });

  it('continues with the next upload after one that failed', async () => {
    const { rc, server } = await connectRc();
    vi.spyOn(server.connection, 'send').mockImplementationOnce(() => {
      throw new Error('Too large to send');
    });
    const failed = rc.uploadFile('a.txt', Buffer.from('a'));
    const next = rc.uploadFile('b.txt', Buffer.from('b'));
    await expect(failed).rejects.toThrow('Too large to send');
    await expect(next).resolves.toBeUndefined();
  });
});
