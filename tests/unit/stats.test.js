const { countBy, percent } = require('../../src/utils/stats');

describe('stats helpers', () => {
  test('countBy fills missing keys with 0', () => {
    const rows = [{ status: 'DONE', _count: { _all: 2 } }];
    expect(countBy(rows, 'status', ['TODO', 'DONE'])).toEqual({ TODO: 0, DONE: 2 });
  });

  test('percent rounds to one decimal and handles zero totals', () => {
    expect(percent(1, 3)).toBe(33.3);
    expect(percent(0, 0)).toBe(0);
    expect(percent(5, 5)).toBe(100);
  });
});
