export interface UpdateState {
  readonly checking: boolean;
  readonly available: boolean;
  readonly downloading: boolean;
  readonly downloaded: boolean;
  /** Download progress in percent. */
  readonly progress: number;
  readonly version: string | null;
  readonly releaseNotes: string | null;
  readonly error: string | null;
}

export interface UpdateStatus extends UpdateState {
  readonly currentVersion: string;
}
