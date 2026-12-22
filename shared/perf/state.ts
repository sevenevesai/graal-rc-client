/** Recorder state the main process reports to the renderer and to the MCP `rc_perf` tool. */

export interface PerfRecordingInfo {
  path: string;
  framesPath: string | null;
  cpuProfilePath: string | null;
  /** Epoch milliseconds. */
  startedAt: number;
}

export interface PerfState {
  enabled: boolean;
  recording: PerfRecordingInfo | null;
  /** Where captures are written. */
  folder: string;
}

export interface PerfStopResult {
  path: string;
  framesPath: string | null;
  cpuProfilePath: string | null;
  framesBytes: number;
  seconds: number;
}
