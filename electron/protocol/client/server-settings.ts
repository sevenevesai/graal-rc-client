import { RemoteControlPacket } from '../packets/remote-control-packet';
import type { PacketSender } from './packet-sender';
import { PendingRequests } from './pending-requests';

const REQUEST_TIMEOUT_MS = 10_000;

const SETTINGS = {
  options: { request: RemoteControlPacket.GETSOPTIONS, label: 'Server options' },
  folderConfig: { request: RemoteControlPacket.GETFOLDERCONF, label: 'Folder config' },
  flags: { request: RemoteControlPacket.LISTSFLAGS, label: 'Server flags' },
} as const;
export type SettingsArea = keyof typeof SETTINGS;

/** Reads the server's settings texts. */
export class ServerSettings {
  private readonly requests = new PendingRequests<string, SettingsArea>();

  constructor(private readonly sender: PacketSender) {}

  async request(area: SettingsArea): Promise<string> {
    const { request, label } = SETTINGS[area];
    this.sender.send(request);
    return this.requests.replace(area, REQUEST_TIMEOUT_MS, `${label} request timeout`);
  }

  receive(area: SettingsArea, text: string): void {
    this.requests.find((requested) => requested === area)?.resolve(text);
  }
}
