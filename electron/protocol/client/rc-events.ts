import type { PlayerProps } from './player-props';

/** Events of `RCClient` and their arguments. */
export interface RcClientEvents {
  loggedIn: [];
  authError: [message: string];
  disconnected: [message: string];
  ping: [roundTripMs: number];
  chat: [message: string];
  'channel-join': [channel: string];
  'channel-message': [channel: string, source: string, message: string];
  'private-message': [playerId: number, account: string, nickname: string, message: string];
  'nc-address': [host: string, port: number, token?: string];
  'player-joined': [account: string, nickname: string, level: string];
  'player-left': [account: string, nickname: string, level: string];
  'raw-player-props': [capture: PlayerPropsCapture];
  'raw-server-flags': [capture: ServerFlagsCapture];
}

/** Emitted while capturing is on, so that parser errors can be reproduced offline. */
export interface PlayerPropsCapture {
  readonly account: string;
  /** The whole packet, with its id byte. */
  readonly raw: Buffer;
  readonly parsed: PlayerProps | null;
  readonly parseError: string | null;
}

export interface ServerFlagsCapture {
  /** The packet without its id byte. */
  readonly raw: Buffer;
  readonly parsedText: string;
  readonly parsedFlagCount: number;
  readonly parseError: string | null;
}
