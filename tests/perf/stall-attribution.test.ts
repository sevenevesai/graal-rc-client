import { Session } from 'node:inspector';
import { describe, expect, it } from 'vitest';
import type { CaptureWindow } from '../../electron/perf/capture';
import {
  formatStallAttribution,
  hotFramesBetween,
  type CpuProfile,
} from '../../electron/perf/cpu-profile';
import { emptyWindow } from '../../shared/perf/metrics';

function burnCpuForAttributionTest(ms: number): number {
  const end = Date.now() + ms;
  let x = 0;
  while (Date.now() < end) x += Math.sqrt(x + 1);
  return x;
}

function recordProfile() {
  const session = new Session();
  session.connect();
  session.post('Profiler.enable');
  session.post('Profiler.setSamplingInterval', { interval: 1000 });
  const startedAt = Date.now();
  session.post('Profiler.start');
  burnCpuForAttributionTest(10);
  const stallStart = Date.now();
  burnCpuForAttributionTest(200);
  const stallEnd = Date.now();
  let profile: CpuProfile | null = null;
  session.post('Profiler.stop', (error, result) => {
    if (!error) profile = result.profile as unknown as CpuProfile;
  });
  session.disconnect();
  return { profile: profile as CpuProfile | null, startedAt, stallStart, stallEnd };
}

describe('stall attribution', () => {
  const { profile, startedAt, stallStart, stallEnd } = recordProfile();

  it('gets a profile synchronously from the in-process profiler', () => {
    expect(profile).not.toBeNull();
  });

  it('names the function that blocked the loop', () => {
    const hot = hotFramesBetween(profile as CpuProfile, startedAt, stallStart, stallEnd, 3);
    expect(hot[0]?.name).toBe('burnCpuForAttributionTest');
    expect(hot[0].selfMs).toBeGreaterThan(100);
  });

  it('lists the blocking function in the stall section of a report', () => {
    const window: CaptureWindow = {
      kind: 'window',
      main: { ...emptyWindow(), t0: stallStart, t1: stallEnd },
      loop: {
        elu: 1,
        delayP50: 1,
        delayP99: 190,
        delayMax: 190,
        cpuPct: 100,
        heapMb: 50,
        rssMb: 120,
      },
      procs: [],
      renderers: {},
    };
    const capture = {
      header: {
        kind: 'header' as const,
        version: 1 as const,
        source: 'app' as const,
        startedAt,
        appVersion: 't',
        server: null,
        platform: 'x',
        notes: { cpuProfileStartedAt: startedAt },
      },
      windows: [window],
      runs: [],
    };
    const section = formatStallAttribution(capture, profile as CpuProfile, 5).join('\n');
    expect(section).toContain('loop late by 190 ms');
    expect(section).toContain('burnCpuForAttributionTest');
  });
});
