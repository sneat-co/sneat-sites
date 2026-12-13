// The review tool may contact exactly one external origin. Only operator settings
// can use Firebase authentication and its Google sign-in popup.
export function hasScopedPolicy(headers) {
  const policies = [];
  let scope;
  for (const line of headers.split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) scope = line.trim();
    else if (/^\s*(!\s*)?Content-Security-Policy\b/i.test(line)) {
      policies.push([scope, line.trim()]);
    }
  }
  const base = "Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
  const expected = [
    ['/*', base],
    ['/github/*', '! Content-Security-Policy'],
    ['/github/*', base + '; connect-src https://api.github.com'],
    ['/daily/settings/*', '! Content-Security-Policy'],
    ['/daily/settings/*', base.replace("script-src 'self'", "script-src 'self' https://apis.google.com")
      + "; frame-src https://auth.sneat.co; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com"],
  ];
  return policies.length === expected.length &&
    expected.every(([scope, rule], i) => policies[i][0] === scope && policies[i][1] === rule);
}
