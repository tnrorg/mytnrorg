/* Volunteer roles — shared rules for the admin, member and public sides.
 * Safe on the client. */
export const ROLE_STATUSES = ['draft', 'published', 'closed'];
export const APPLICATION_STATUSES = ['applied', 'accepted', 'rejected', 'completed'];
export const STATUS_LABEL = { applied: 'Applied', accepted: 'Accepted', rejected: 'Not selected', completed: 'Completed' };
export const LIMITS = { title: 160, area: 120, description: 3000, requirements: 2000 };

const str = (v) => String(v ?? '').trim();

export function cleanRole(b = {}) {
  const errors = {};
  const row = {
    title: str(b.title), area: str(b.area) || null,
    description: str(b.description) || null, requirements: str(b.requirements) || null,
    status: ROLE_STATUSES.includes(b.status) ? b.status : 'draft',
  };
  if (row.title.length < 3) errors.title = 'Give the role a title.';
  for (const k of ['title', 'area', 'description', 'requirements'])
    if ((row[k] || '').length > LIMITS[k]) errors[k] = `Keep this under ${LIMITS[k]} characters.`;
  return { row, errors };
}

/** What the public page may show about a role: no applicants, no author. */
export const publicRole = (r) => ({
  id: r.id, title: r.title, area: r.area || null,
  description: r.description || null, requirements: r.requirements || null,
});
