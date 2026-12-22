# Protocol notes

What the client needs to know about talking to a Graal server, with the server behaviour that is
easy to get wrong. The code is in `electron/protocol/`. Packet ids live in
`electron/protocol/packets/`.

These notes come from observing servers. Where something is unconfirmed, it says so.

## Connections

| Connection          | Default address                    | Purpose                                             |
| ------------------- | ---------------------------------- | --------------------------------------------------- |
| List server         | `listserver.graalonline.com:14922` | Check the account, list servers and their addresses |
| RC (Remote Control) | from the server list               | Chat, players, files, server settings               |
| NC (NPC-Server)     | announced by RC after login        | Scripts: weapons, classes, NPCs                     |

RC is required. NC is optional: an account without script rights still gets a working RC session,
and the app reports NC as unavailable. The client asks RC for the NC address by querying the
`(npcserver)` player for its `location`, and falls back to the RC port plus one.

NC sessions depend on RC. When RC drops, NC is closed too; an orphaned NC client would keep
reconnecting by itself.

Some disconnect messages mean the account was refused ("admin rights", "banned", "ip not
approved" and similar; the list is in `nc-client.ts`). Reconnecting after one of those only
repeats the refusal, so the client stops and drops the credentials. After any other loss NC
reconnects by itself, with growing delays. A lost RC connection ends the session.

## Framing and encryption

Each TCP frame is a 2-byte big-endian length and a body. A body holds one or more game packets
after decoding:

- The encoding of a body is either fixed (zlib, used during login and on NC) or dynamic: the
  first byte names it (plain, zlib or bzip2) and the rest is XOR-scrambled. The scrambler covers
  only the first 16 bytes of compressed bodies and the first 48 of plain ones, and its state
  carries over from frame to frame, so every frame has to be decoded, in order.
- A game packet is `[id][payload]\n`. Binary payloads would contain newlines, so they are wrapped:
  packet 100 (`RAWDATA`) announces a length, and that many bytes after its newline are the inner
  packet. A large transfer spans many frames.

## Value encoding

| Name                       | Encoding                                                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Byte                       | value + 32                                                                                                        |
| Int16, Int24, Int32, Int40 | 2 to 5 bytes, 7 bits each, every byte + 32                                                                        |
| String                     | Latin-1; either length-prefixed (one encoded byte, so at most 223 characters) or running to the end of the packet |
| CommaText                  | comma-separated values in double quotes, with embedded quotes doubled                                             |
| Script text                | runs to the end of the packet, with newlines sent as byte `0xA7`                                                  |

Text is Latin-1 throughout. Decoding a file or script as UTF-8 corrupts it.

## File browser

- The server keeps one current directory per login. Listing a folder changes it, and downloads
  resolve against it. Uploads go to it as well. Go through
  `electron/session/remote-directory.ts`, which serialises navigation with the requests that depend
  on it.
- Refusals arrive only as log text (packet 67): `No read rights for <path>` or
  `File does not exist: <path>`. No reply packet follows. The client matches that text to the
  pending request, which would otherwise hold the directory lock until it times out.
- Files over 32,000 bytes are uploaded in chunks, one file at a time.
- Uploading a `.nw` level reloads it on the server. No separate reload packet is needed.

## Scripts

- Weapons and classes are requested by name, sent as raw text without a length prefix. NPCs are
  requested by their 3-byte id, which comes with the NPC list (packet 158).
- Class names arrive one packet at a time (163) after login. There is no class-list packet.
- NPC lists can contain the same name or id twice, so UI keys need the list index as well.
- Saving a weapon also sets its image. Send the current one along, or it is lost.
- The reply with an NPC's details does not say which NPC it describes, so these requests go out one
  at a time.
- New NPCs are created over NC (packet 111). Ids start at 1000, and 10000 is reserved for the
  Control-NPC. Sending this packet over RC does not work.
- Asking for a script the account cannot read posts `No read rights for WEAPONS/<name>` in RC chat,
  visible to all staff. Bulk operations therefore check rights first.

## Folder rights

`electron/protocol/client/folder-rights.ts` decides whether an account may read a path.

- The rules come from the account's own rights text (packet 62), for example
  `rw levels/*.nw` or `-r levels/secret/*`. Packet 65 looks similar but is the server's expansion
  into folders that exist on disk, and it leaves out the virtual `WEAPONS/*`, `CLASSES/*` and
  `NPCS/*` grants. Judging scripts by packet 65 skips readable ones.
- `*` matches within one path segment, so lists stack `WEAPONS/*/*` for names with slashes.
  Matching ignores case.
- Lists can hold thousands of rules and are checked against thousands of scripts. Rules are
  indexed by first segment, because a full scan per check blocks the main thread.
- Unclear cases count as readable. A wrong "readable" costs one line in chat, which the client then
  remembers; a wrong "unreadable" silently leaves a script out of a sync or backup.
- Saving rights with an empty text leaves the field out of the packet, so removing an account's last
  rule probably does nothing. Unconfirmed.
- An empty rights text means no rights at all. This follows from the format and has not been
  confirmed with such an account.

## Players

- Property packets (72) are a list of `[property id][value]` pairs whose value type depends on the
  id. Properties the client does not know make the rest unreadable, so parsing stops there and
  keeps what it has.
- Nicknames of accounts named `Graal` plus digits can only be set through packet 76 (set player
  properties). The ordinary packet 2 is ignored for them.
- Account names can contain colons. Do not use `:` to join them with other fields.

## Settings text

| Data                 | Request / response | Format                                  |
| -------------------- | ------------------ | --------------------------------------- |
| Server options       | 51, 52 / 76        | CommaText, one `key=value` per entry    |
| Folder configuration | 53, 54 / 77        | CommaText, one `type pattern` per entry |
| Server flags         | 68, 69 / 61        | `key=value` entries                     |
