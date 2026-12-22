import { afterEach, describe, expect, it } from 'vitest';
import {
  mergeWindows,
  perfCount,
  perfEnd,
  perfEvent,
  perfGauge,
  perfNow,
  perfRecord,
  quantile,
  setPerfEnabled,
  takeWindow,
} from '../../shared/perf/metrics';

afterEach(() => {
  setPerfEnabled(false);
  takeWindow();
});

describe('metrics while disabled', () => {
  it('records nothing and hands out a zero start mark', () => {
    setPerfEnabled(false);
    perfCount('x');
    perfRecord('t', 5);
    perfGauge('g', 1);
    expect(perfNow()).toBe(0);
    const window = takeWindow();
    expect(window.timers).toEqual({});
    expect(window.counters).toEqual({});
    expect(window.gauges).toEqual({});
  });

  it('ignores an end mark that was taken while disabled', () => {
    setPerfEnabled(true);
    perfEnd('ignored', 0);
    expect(takeWindow().timers['ignored']).toBeUndefined();
  });
});

describe('metrics while enabled', () => {
  it('summarises timers, counters and gauges', () => {
    setPerfEnabled(true);
    for (let i = 1; i <= 1000; i++) perfRecord('lat', i / 10);
    perfCount('bytes', 10);
    perfCount('bytes', 10);
    perfCount('bytes', 10);
    perfGauge('queue', 5);
    perfGauge('queue', 2);

    const window = takeWindow();
    const lat = window.timers['lat'];
    expect(lat.n).toBe(1000);
    expect(lat.sum).toBeCloseTo(50050, 3);
    expect(lat.max).toBe(100);
    expect(quantile(lat, 0.5)).toBeGreaterThan(45);
    expect(quantile(lat, 0.5)).toBeLessThan(55);
    expect(quantile(lat, 0.95)).toBeGreaterThan(85.5);
    expect(quantile(lat, 0.95)).toBeLessThan(104.5);
    expect(quantile(lat, 1)).toBe(100);
    expect(window.counters['bytes']).toMatchObject({ n: 3, sum: 30 });
    expect(window.gauges['queue']).toMatchObject({ max: 5, last: 2 });
  });

  it('turns slow samples into events, capped per window, without dropping explicit events', () => {
    setPerfEnabled(true);
    for (let i = 1; i <= 1000; i++) perfRecord('lat', i / 10);
    perfEvent('session.connect', 'My Server');

    const window = takeWindow();
    const slow = window.events.filter((e) => e.name === 'lat');
    expect(slow.every((e) => (e.ms ?? 0) >= 50)).toBe(true);
    expect(slow).toHaveLength(200);
    expect(window.eventsDropped).toBeGreaterThan(0);
    expect(
      window.events.some((e) => e.name === 'session.connect' && e.detail === 'My Server'),
    ).toBe(true);
  });

  it('starts a fresh window after each take', () => {
    setPerfEnabled(true);
    perfRecord('lat', 1);
    takeWindow();
    const next = takeWindow();
    expect(next.timers).toEqual({});
    expect(next.counters).toEqual({});
    expect(next.events).toEqual([]);
  });

  it('records a sample and its size from a start mark', () => {
    setPerfEnabled(true);
    perfEnd('span', perfNow(), 123);
    const span = takeWindow().timers['span'];
    expect(span.n).toBe(1);
    expect(span.size).toBe(123);
  });
});

describe('mergeWindows', () => {
  it('adds counts, keeps the max and gives the same p95 as one window', () => {
    setPerfEnabled(true);
    for (let i = 1; i <= 500; i++) perfRecord('m', i);
    const a = takeWindow();
    for (let i = 501; i <= 1000; i++) perfRecord('m', i);
    const b = takeWindow();
    for (let i = 1; i <= 1000; i++) perfRecord('m', i);
    const whole = takeWindow();

    const merged = mergeWindows(a, b);
    expect(merged.timers['m'].n).toBe(1000);
    expect(merged.timers['m'].max).toBe(1000);
    expect(quantile(merged.timers['m'], 0.95)).toBe(quantile(whole.timers['m'], 0.95));
    expect(a.timers['m'].n).toBe(500);
  });
});
