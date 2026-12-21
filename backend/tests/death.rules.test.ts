import test from 'node:test';
import assert from 'node:assert/strict';
import { isFutureVietnamWallTime } from '../src/services/death.service.js';
import { parseComparableTimestamp } from '../src/services/member.rules.js';

test('death future check uses Vietnam wall time regardless of server timezone', () => {
    const now = Date.parse('2024-01-01T17:00:00Z');
    assert.equal(isFutureVietnamWallTime(parseComparableTimestamp('2024-01-01T23:59')!, now), false);
    assert.equal(isFutureVietnamWallTime(parseComparableTimestamp('2024-01-02T00:00')!, now), false);
    assert.equal(isFutureVietnamWallTime(parseComparableTimestamp('2024-01-02T00:01')!, now), true);
})