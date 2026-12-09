const { test } = require('node:test');
const assert = require('node:assert/strict');
const { parseOperand, multiply } = require('../core.js');

test('decimal, hexadecimal and binary inputs are strict and unambiguous', () => {
  for (const [text, expected] of [['38', 38], ['0x26', 38], ['0XFF', 255], ['0b00110111', 55], ['037', 37], [' 0 ', 0]]) {
    assert.equal(parseOperand(text), expected);
  }
  for (const value of ['', ' ', '-1', '+2', '256', '0x100', '0b100000000', '1.5', '1e2', 'FF', '0x', '0x26oops', '0b102', 'Infinity', 'NaN', '<script>']) {
    assert.throws(() => parseOperand(value), undefined, value);
  }
});

test('all 65,536 input pairs produce the correct 16-bit product and valid intermediate states', () => {
  for (let x = 0; x <= 255; x++) {
    for (let y = 0; y <= 255; y++) {
      const result = multiply(x, y);
      assert.equal(result.product, x * y, `${x} × ${y}`);
      assert.equal(result.rounds.length, 8);
      for (const state of result.rounds) {
        assert.equal(state.q0, (y >> (state.round - 1)) & 1);
        assert.equal(state.oldA * 256 + state.oldQ + (state.q0 ? x * 256 : 0), state.C * 65536 + state.S * 256 + state.oldQ);
        assert.equal(Math.floor((state.C * 65536 + state.S * 256 + state.oldQ) / 2), state.nextA * 256 + state.nextQ);
        assert.ok(state.nextA >= 0 && state.nextA <= 255 && state.nextQ >= 0 && state.nextQ <= 255);
      }
    }
  }
});

test('carry, zero and source-example boundaries', () => {
  assert.equal(multiply(38, 55).product, 0x082A);
  assert.equal(multiply(255, 255).product, 0xFE01);
  assert.ok(multiply(255, 255).rounds.some(state => state.C === 1));
  assert.equal(multiply(0, 255).product, 0);
  assert.equal(multiply(255, 0).product, 0);
  for (const value of [-1, 256, 1.5, NaN, Infinity, '38']) assert.throws(() => multiply(value, 1));
});
