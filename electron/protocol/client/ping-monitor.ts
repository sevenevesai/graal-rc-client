const PING_INTERVAL_MS = 15_000;

/** Measures round-trip time by sending a cheap request at intervals and timing its reply. */
export class PingMonitor {
  private timer?: NodeJS.Timeout;
  private sentAt: number | null = null;

  constructor(
    private readonly sendRequest: () => void,
    private readonly report: (roundTripMs: number) => void,
  ) {}

  start(): void {
    this.stop();
    this.measure();
    this.timer = setInterval(() => this.measure(), PING_INTERVAL_MS);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.sentAt = null;
  }

  onReply(): void {
    if (this.sentAt === null) return;
    const roundTripMs = Date.now() - this.sentAt;
    this.sentAt = null;
    this.report(roundTripMs);
  }

  private measure(): void {
    if (this.sentAt !== null) return;
    this.sentAt = Date.now();
    this.sendRequest();
  }
}
