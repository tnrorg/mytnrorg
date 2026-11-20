/* Text safe to put inside a PostgREST .or() / ilike filter string.
 *
 * .or() takes a comma-separated filter LANGUAGE: a comma, parenthesis or quote
 * in user input ends the current condition and starts a new one, so a search
 * box could rewrite the query ("x,role.eq.super_admin"). Those characters and
 * backslash are removed. Dots, @, - and _ stay, so e-mail addresses and
 * membership numbers still match exactly (in ilike, _ only widens a match). */
export function pgTerm(q, max = 80) {
  return String(q ?? '').replace(/[,()"'\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}
