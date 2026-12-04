const { calculateMatch } = require('../../src/utils/matching');

const required = [
  { id: 1, name: 'Python' },
  { id: 2, name: 'Machine Learning' },
  { id: 3, name: 'SQL' },
  { id: 4, name: 'Teamwork' },
];

describe('calculateMatch (blueprint section 8)', () => {
  test('blueprint example: 3 of 4 required skills gives 75%', () => {
    const result = calculateMatch(required, [1, 2, 3, 99]);
    expect(result.score).toBe(75);
    expect(result.matchedCount).toBe(3);
    expect(result.totalRequired).toBe(4);
    expect(result.matched).toEqual(['Python', 'Machine Learning', 'SQL']);
    expect(result.missing).toEqual(['Teamwork']);
    expect(result.explanation).toBe('3 of 4 required skills matched');
  });

  test('no matching skills gives 0%', () => {
    const result = calculateMatch(required, [42]);
    expect(result.score).toBe(0);
    expect(result.missing).toHaveLength(4);
  });

  test('all skills matched gives 100%', () => {
    expect(calculateMatch(required, [1, 2, 3, 4]).score).toBe(100);
  });

  test('project without required skills gives 0 and explains why', () => {
    const result = calculateMatch([], [1, 2]);
    expect(result.score).toBe(0);
    expect(result.explanation).toBe('No required skills defined');
  });

  test('score is rounded to a whole number', () => {
    expect(calculateMatch(required.slice(0, 3), [1]).score).toBe(33);
  });
});
