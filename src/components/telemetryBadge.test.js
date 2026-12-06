import test from 'node:test'
import assert from 'node:assert/strict'
import { getTelemetryBadge } from './telemetryBadge.js'

test('fps at or above 59.4 is NOMINAL', () => {
  assert.equal(getTelemetryBadge(60), 'NOMINAL')
  assert.equal(getTelemetryBadge(59.4), 'NOMINAL')
})

test('fps from 55 up to but not including 59.4 is MARGINAL', () => {
  assert.equal(getTelemetryBadge(59.39), 'MARGINAL')
  assert.equal(getTelemetryBadge(57.2), 'MARGINAL')
  assert.equal(getTelemetryBadge(55), 'MARGINAL')
})

test('fps below 55 is DESYNC', () => {
  assert.equal(getTelemetryBadge(54.99), 'DESYNC')
  assert.equal(getTelemetryBadge(0), 'DESYNC')
})

test('values above 60 stay NOMINAL', () => {
  assert.equal(getTelemetryBadge(144), 'NOMINAL')
})

test('non-finite, non-number and negative values throw TypeError', () => {
  for (const bad of [NaN, Infinity, -Infinity, -1, '60', null, undefined]) {
    assert.throws(() => getTelemetryBadge(bad), TypeError, `expected ${String(bad)} to throw`)
  }
})
