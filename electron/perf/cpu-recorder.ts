import * as fs from 'node:fs';
import { Session } from 'node:inspector';
import { log } from '../logger';

/** V8 sampling interval for the optional CPU profile, in microseconds. */
const CPU_PROFILE_INTERVAL_US = 1000;

/** Start V8's sampling profiler on the main thread; null (logged) if the inspector is unavailable. */
export function startCpuProfile(): { session: Session; startedAt: number } | null {
  try {
    const session = new Session();
    session.connect();
    session.post('Profiler.enable');
    session.post('Profiler.setSamplingInterval', { interval: CPU_PROFILE_INTERVAL_US });
    const startedAt = Date.now();
    session.post('Profiler.start');
    return { session, startedAt };
  } catch (err) {
    log(`[Perf] CPU profile unavailable, recording without it: ${err}`);
    return null;
  }
}

/**
 * Stop the profiler and write the profile. In-process inspector sessions answer
 * synchronously, so the file is complete before this returns (matters on quit).
 */
export function stopCpuProfile(session: Session, filePath: string): boolean {
  let written = false;
  session.post('Profiler.stop', (err, res) => {
    if (err || !res?.profile) {
      log(`[Perf] CPU profile stop failed: ${err?.message ?? 'no profile returned'}`);
      return;
    }
    try {
      fs.writeFileSync(filePath, JSON.stringify(res.profile));
      written = true;
    } catch (e) {
      log(`[Perf] CPU profile write failed: ${e}`);
    }
  });
  session.disconnect();
  return written;
}
