// Returns problems found in inline <script> structure of an HTML string (empty = ok).
export function scriptNestingProblems(html) {
  const problems = [];
  let open = false;
  for (const m of html.matchAll(/<script\b|<\/script\s*>/gi)) {
    const line = html.slice(0, m.index).split('\n').length;
    if (m[0][1] === '/') {
      if (!open) problems.push(`stray </script> at line ${line}`);
      open = false;
    } else {
      if (open) problems.push(`nested <script> at line ${line}`);
      open = true;
    }
  }
  if (open) problems.push('unclosed <script> at end of file');
  return problems;
}

/** @throws {Error} when nested, stray, or unclosed script tags are detected */
export function assertNoScriptNesting(html) {
  const problems = scriptNestingProblems(html);
  if (problems.length) {
    throw new Error(`index.html script nesting guard: ${problems.join('; ')}`);
  }
}
