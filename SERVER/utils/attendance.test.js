const assert = require('assert');
const { attendanceStats: s } = require('./attendance');
let r = s(72, 100, 75); assert.strictEqual(r.needed, 12); assert.strictEqual(r.percentage, 72);
assert.ok((72 + 12) / (100 + 12) >= 0.75 && (72 + 11) / (100 + 11) < 0.75);
r = s(80, 100, 75); assert.strictEqual(r.achieved, true); assert.strictEqual(r.canMiss, 6);
assert.ok(80 / 106 >= 0.75 && 80 / 107 < 0.75);
assert.strictEqual(s(0, 0, 75).needed, 0); assert.strictEqual(s(5, 10, 100).needed, null);
assert.strictEqual(s(75, 100, 75).needed, 0);
console.log('attendance tests passed');
