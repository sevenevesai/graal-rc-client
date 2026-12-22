/** A server-list entry as it crosses IPC. */
export interface ServerInfo {
  readonly name: string;
  readonly category: string;
  readonly language: string;
  readonly description: string;
  readonly playercount: number;
  readonly address: { readonly host: string; readonly port: number };
}

export interface PlayerSummary {
  readonly id: number;
  readonly account: string;
  readonly nickname: string;
  readonly level: string;
}
