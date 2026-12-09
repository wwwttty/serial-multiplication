/* 8-bit unsigned shift-and-add multiplication; usable in browsers and Node.js. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SerialMultiply = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function requireByte(value) {
    if (!Number.isInteger(value) || value < 0 || value > 255) {
      throw new RangeError('请输入 0～255 的整数（十六进制 0x00～0xFF）。');
    }
    return value;
  }

  function parseOperand(text) {
    const value = String(text).trim();
    if (!value) throw new TypeError('不能为空。');
    if (!/^(?:[0-9]+|0x[0-9a-f]+|0b[01]+)$/i.test(value)) {
      throw new TypeError('格式不正确；请用十进制、0x 开头的十六进制或 0b 开头的二进制。');
    }
    return requireByte(Number(value));
  }

  function multiply(x, y) {
    requireByte(x); requireByte(y);
    let A = 0, Q = y;
    const rounds = [];
    for (let round = 1; round <= 8; round++) {
      const oldA = A, oldQ = Q, q0 = Q & 1;
      const total = A + (q0 ? x : 0);
      const C = total > 255 ? 1 : 0, S = total & 255;
      A = (C << 7) | (S >> 1);
      Q = ((S & 1) << 7) | (Q >> 1);
      rounds.push({ round, oldA, oldQ, q0, total, C, S, nextA: A, nextQ: Q });
    }
    return { x, y, high: A, low: Q, product: A * 256 + Q, rounds };
  }

  return Object.freeze({ parseOperand, multiply });
});
