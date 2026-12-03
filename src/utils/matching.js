// requiredSkills: [{ id, name }]   userSkillIds: [number]
function calculateMatch(requiredSkills, userSkillIds) {
  const owned = new Set(userSkillIds);
  const matched = requiredSkills.filter((s) => owned.has(s.id));
  const missing = requiredSkills.filter((s) => !owned.has(s.id));
  const total = requiredSkills.length;

  const score = total === 0 ? 0 : Math.round((matched.length / total) * 100);
  const explanation =
    total === 0
      ? 'No required skills defined'
      : `${matched.length} of ${total} required skills matched`;

  return {
    score,
    matchedCount: matched.length,
    totalRequired: total,
    matched: matched.map((s) => s.name),
    missing: missing.map((s) => s.name),
    explanation,
  };
}

module.exports = { calculateMatch };