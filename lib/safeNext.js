/* Where to send a member after signing in — e.g. back to My Meetings when a
 * visitor clicked a Virtual Hall meeting on the home page.
 *
 * Same-site paths only. Anything that could leave the site ("//evil.com",
 * "https://evil.com", "/\evil.com", "javascript:…") returns null, so the login
 * page cannot be used as an open redirect. Safe on the client.
 */
export function safeNextPath(search) {
  let n = '';
  try { n = new URLSearchParams(search || '').get('next') || ''; } catch { return null; }
  if (!n.startsWith('/') || n.startsWith('//') || n.startsWith('/\\')) return null;
  if (/[\u0000-\u001f\\]/.test(n)) return null;            // control chars, any backslash
  if (n.startsWith('/member/login')) return null;           // no loop back to here
  return n.slice(0, 300);
}
