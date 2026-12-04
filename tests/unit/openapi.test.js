const spec = require('../../src/docs/openapi');

const collectRefs = (node, out = []) => {
  if (Array.isArray(node)) node.forEach((n) => collectRefs(n, out));
  else if (node && typeof node === 'object') {
    if (node.$ref) out.push(node.$ref);
    Object.values(node).forEach((v) => collectRefs(v, out));
  }
  return out;
};

describe('OpenAPI document', () => {
  test('every $ref points at a defined schema', () => {
    const missing = collectRefs(spec)
      .map((r) => r.replace('#/components/schemas/', ''))
      .filter((name) => !spec.components.schemas[name]);
    expect(missing).toEqual([]);
  });

  test('every operation documents access, a success response and 401 when protected', () => {
    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const [method, op] of Object.entries(methods)) {
        expect(op.description).toMatch(/\*\*Access:\*\*/);
        expect(Object.keys(op.responses).some((c) => c.startsWith('2'))).toBe(true);
        const isPublic = Array.isArray(op.security) && op.security.length === 0;
        if (!isPublic) expect(op.responses[401]).toBeDefined();
        // path parameters are declared
        for (const name of path.match(/{(\w+)}/g) ?? []) {
          expect(op.parameters.map((p) => `{${p.name}}`)).toContain(name);
        }
        expect(`${method} ${path}`).toBeTruthy();
      }
    }
  });
});
