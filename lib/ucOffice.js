/* ── UC Coordinator & Village Focal Person — shared vocabulary and rules ─────
 *
 * Imported by the API routes and the three dashboards (Admin → UC Management,
 * the coordinator's UC Office, the VFP's Village Office), so a status list or
 * a metric formula exists exactly once. Safe on the client.
 *
 * Official designation: Village Focal Person (VFP) — گاؤں کا نمائندہ / رابطہ کار.
 */

export const VFP_TITLE = 'Village Focal Person';
export const VFP_TITLE_UR = 'گاؤں کا نمائندہ / رابطہ کار';

export const DESIGNATIONS = [
  { key: 'coordinator', label: 'UC Coordinator' },
  { key: 'deputy_coordinator', label: 'Deputy UC Coordinator' },
  { key: 'team_member', label: 'UC Team Member' },
];
export const designationLabel = (k) => DESIGNATIONS.find(d => d.key === k)?.label || 'UC Coordinator';

/* Membership statuses that count as an approved member everywhere in TNR. */
export const APPROVED_STATUSES = ['approved', 'active'];
/* Application statuses that are still waiting — kept separate from members. */
export const PENDING_APPLICATION_STATUSES = ['pending_review', 'under_review', 'correction_requested'];

// ── VFP nominations ────────────────────────────────────────────────────────
export const NOMINATION_KINDS = {
  appointment: 'New appointment',
  replacement: 'Replacement',
  revocation: 'Revocation request',
};
export const NOMINATION_STATUS = {
  pending: 'Pending approval', clarification: 'Clarification requested',
  approved: 'Approved', rejected: 'Rejected', withdrawn: 'Withdrawn',
};
/* What a village card says about its VFP seat. */
export const SEAT = {
  none: 'Not appointed', pending: 'Nomination pending', active: 'Approved / Active',
  rejected: 'Rejected', vacant: 'Revoked / Vacant',
};
export function seatStatus({ active, open, last }) {
  if (active) return 'active';
  if (open) return 'pending';
  if (last?.status === 'rejected') return 'rejected';
  if (last && ['approved'].includes(last.status)) return 'vacant';   // had one, now none
  return 'none';
}

/* Codes raised by tnr_vfp_decide → words. */
export const DECIDE_ERRORS = {
  NOMINATION_NOT_FOUND: 'That nomination no longer exists.',
  NOT_OPEN: 'This nomination has already been decided.',
  REASON_REQUIRED: 'Write a reason.',
  VILLAGE_NOT_IN_UC: 'That village does not belong to the nominated Union Council.',
  NO_ACTIVE_VFP: 'This village has no active Village Focal Person to revoke.',
  MEMBER_NOT_ELIGIBLE: 'The nominated member is no longer an approved, active member.',
  MEMBER_NOT_IN_VILLAGE: 'The nominated member is no longer registered in this village.',
  VILLAGE_HAS_VFP: 'This village already has an active Village Focal Person. Submit a replacement instead.',
  MEMBER_ALREADY_VFP: 'This member is already the Village Focal Person of another village.',
  BAD_DECISION: 'Unknown decision.',
};
export const decideError = (msg) => {
  const code = Object.keys(DECIDE_ERRORS).find(k => String(msg || '').includes(k));
  return code ? { code, message: DECIDE_ERRORS[code] } : null;
};

// ── Tasks ──────────────────────────────────────────────────────────────────
export const TASK_CATEGORIES = [
  'Membership Awareness', 'Registration Assistance', 'Village Member Coordination',
  'Educational Data Collection', 'Scholarship Awareness', 'Career Guidance', 'Community Survey',
  'Youth Development', 'Community Welfare', 'Health Awareness', 'Meeting Organization',
  'Development Issue Reporting', 'Volunteer Coordination', 'Monthly Reporting',
];
export const PRIORITIES = [
  { key: 'low', label: 'Low' }, { key: 'normal', label: 'Normal' },
  { key: 'high', label: 'High' }, { key: 'urgent', label: 'Urgent' },
];
export const TASK_STATUS = {
  assigned: 'Assigned', in_progress: 'In Progress', pending_review: 'Pending Review',
  completed: 'Completed', overdue: 'Overdue', returned: 'Returned for Revision', cancelled: 'Cancelled',
};
export const TASK_TONE = {
  assigned: '#2563EB', in_progress: '#7C3AED', pending_review: '#B45309', completed: '#15803D',
  overdue: '#B91C1C', returned: '#C2410C', cancelled: '#6B7280',
};
const today = () => new Date().toISOString().slice(0, 10);

/** Overdue is derived, never stored: past due and not finished. */
export function effectiveTaskStatus(t, now = today()) {
  if (!t) return 'assigned';
  if (['completed', 'cancelled', 'pending_review'].includes(t.status)) return t.status;
  if (t.due_date && String(t.due_date).slice(0, 10) < now) return 'overdue';
  return t.status;
}

/* Who may move a task where. `as` is 'assignee' | 'reviewer'. */
export const TRANSITIONS = {
  assignee: {
    start: { from: ['assigned', 'returned'], to: 'in_progress' },
    progress: { from: ['assigned', 'in_progress', 'returned'], to: null },        // stays
    submit: { from: ['assigned', 'in_progress', 'returned'], to: 'pending_review' },
  },
  reviewer: {
    approve: { from: ['pending_review'], to: 'completed' },
    return: { from: ['pending_review'], to: 'returned' },
    cancel: { from: ['assigned', 'in_progress', 'returned', 'pending_review'], to: 'cancelled' },
    reopen: { from: ['completed', 'cancelled'], to: 'in_progress' },
  },
};
export function nextStatus(as, action, current) {
  const rule = TRANSITIONS[as]?.[action];
  if (!rule || !rule.from.includes(current)) return null;
  return rule.to || current;
}

/* ── Metrics — formulas, written down once ──────────────────────────────────
 *
 *  Eligible tasks  = assigned tasks that were not cancelled.
 *  Completion rate = completed (approved) ÷ eligible × 100.
 *  On-time rate    = completed on or before the due date ÷ completed × 100
 *                    (tasks with no due date count as on time).
 *  Overdue         = past due date and not completed, cancelled or awaiting review.
 *
 *  A team task (several assignees) is ONE task: it is counted once for the
 *  UC, and once for each person it was assigned to in individual metrics.
 *  Submitted work awaiting review is NOT counted as completed.
 */
export function taskMetrics(tasks = [], now = today()) {
  const eligible = tasks.filter(t => t.status !== 'cancelled');
  const completed = eligible.filter(t => t.status === 'completed');
  const onTime = completed.filter(t => !t.due_date || !t.completed_at
    || String(t.completed_at).slice(0, 10) <= String(t.due_date).slice(0, 10));
  const by = (s) => eligible.filter(t => effectiveTaskStatus(t, now) === s).length;
  return {
    assigned: eligible.length,
    completed: completed.length,
    pending: eligible.length - completed.length,
    in_progress: by('in_progress'),
    pending_review: by('pending_review'),
    overdue: by('overdue'),
    returned: by('returned'),
    cancelled: tasks.length - eligible.length,
    completionRate: eligible.length ? Math.round((completed.length / eligible.length) * 1000) / 10 : null,
    onTimeRate: completed.length ? Math.round((onTime.length / completed.length) * 1000) / 10 : null,
  };
}

// ── Issues, activities, reports ────────────────────────────────────────────
export const ISSUE_CATEGORIES = [
  'Education', 'Health', 'Roads', 'Water Supply', 'Electricity', 'Internet', 'Youth Employment',
  'Community Welfare', 'Tourism', 'Environment', 'Membership Record Correction', 'Other',
];
export const ISSUE_STATUS = {
  submitted: 'Submitted', under_review: 'Under review', forwarded: 'Forwarded to CEC',
  resolved: 'Resolved', closed: 'Closed',
};
export const ACTIVITY_KINDS = [
  { key: 'meeting', label: 'Meeting held' },
  { key: 'awareness', label: 'Membership awareness' },
  { key: 'registration', label: 'Registration assistance' },
  { key: 'follow_up', label: 'Member follow-up' },
  { key: 'event', label: 'Event / programme' },
  { key: 'other', label: 'Other' },
];
export const activityLabel = (k) => ACTIVITY_KINDS.find(a => a.key === k)?.label || 'Activity';

export const VILLAGE_REPORT_SECTIONS = [
  ['awareness', 'Membership awareness activities'],
  ['coordination', 'Member coordination updates'],
  ['tasks', 'Assigned task progress'],
  ['meetings', 'Meetings'],
  ['issues', 'Community issues'],
  ['support', 'Support required'],
  ['recommendations', 'Recommendations'],
];
export const UC_REPORT_SECTIONS = [
  ['summary', 'UC membership summary'],
  ['villages', 'Village-wise participation'],
  ['vfp', 'VFP activity summaries'],
  ['tasks', 'Completed tasks'],
  ['issues', 'Pending issues'],
  ['initiatives', 'Local initiatives'],
  ['recommendations', 'Coordinator recommendations'],
];
export const REPORT_STATUS = { submitted: 'Submitted', accepted: 'Accepted', returned: 'Returned for changes' };

/** "2026-11" for the current month in TNR time. */
export const currentPeriod = (d = new Date()) => {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit' }).formatToParts(d);
  return `${p.find(x => x.type === 'year').value}-${p.find(x => x.type === 'month').value}`;
};
export const periodLabel = (p) => {
  const [y, m] = String(p || '').split('-').map(Number);
  return y && m ? new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : p;
};

// ── Input cleaning ─────────────────────────────────────────────────────────
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));
const httpsOrNull = (v) => { const s = str(v, 500); return s ? s : null; };

export function cleanTask(b = {}) {
  const errors = {};
  const row = {
    title: str(b.title, 160), description: str(b.description, 4000),
    category: TASK_CATEGORIES.includes(b.category) ? b.category : '',
    priority: PRIORITIES.some(p => p.key === b.priority) ? b.priority : 'normal',
    start_date: isDate(b.start_date) ? b.start_date : null,
    due_date: isDate(b.due_date) ? b.due_date : null,
    deliverables: str(b.deliverables, 2000),
    checklist: (Array.isArray(b.checklist) ? b.checklist : String(b.checklist || '').split('\n'))
      .map(x => str(typeof x === 'object' ? x?.text : x, 200)).filter(Boolean).slice(0, 20).map(text => ({ text })),
    resource_url: httpsOrNull(b.resource_url),
  };
  if (row.title.length < 3) errors.title = 'Give the task a title.';
  if (!row.category) errors.category = 'Choose a category.';
  if (!row.due_date) errors.due_date = 'Set a due date.';
  if (row.start_date && row.due_date && row.start_date > row.due_date) errors.due_date = 'The due date is before the start date.';
  if (row.resource_url && !/^https:\/\/\S+$/i.test(row.resource_url)) errors.resource_url = 'Links must start with https://';
  return { row, errors };
}

export function cleanTaskUpdate(b = {}) {
  const note = str(b.note, 3000);
  const evidence_url = httpsOrNull(b.evidence_url);
  const errors = {};
  if (evidence_url && !/^https:\/\/\S+$/i.test(evidence_url)) errors.evidence_url = 'Links must start with https://';
  return { row: { note, evidence_url }, errors };
}

export function cleanIssue(b = {}) {
  const errors = {};
  const row = {
    category: ISSUE_CATEGORIES.includes(b.category) ? b.category : '',
    title: str(b.title, 160), description: str(b.description, 4000),
    evidence_url: httpsOrNull(b.evidence_url),
  };
  if (!row.category) errors.category = 'Choose a category.';
  if (row.title.length < 3) errors.title = 'Give the issue a short title.';
  if (row.description.length < 10) errors.description = 'Describe the issue in a sentence or two.';
  if (row.evidence_url && !/^https:\/\/\S+$/i.test(row.evidence_url)) errors.evidence_url = 'Links must start with https://';
  return { row, errors };
}

export function cleanActivity(b = {}) {
  const errors = {};
  const att = b.attendance === '' || b.attendance == null ? null : Math.round(Number(b.attendance));
  const row = {
    kind: ACTIVITY_KINDS.some(a => a.key === b.kind) ? b.kind : '',
    title: str(b.title, 160), activity_date: isDate(b.activity_date) ? b.activity_date : null,
    attendance: Number.isFinite(att) && att >= 0 ? att : null, notes: str(b.notes, 3000),
  };
  if (!row.kind) errors.kind = 'Choose what kind of activity this was.';
  if (row.title.length < 3) errors.title = 'Give it a title.';
  if (!row.activity_date) errors.activity_date = 'Pick the date.';
  else if (row.activity_date > today()) errors.activity_date = 'Activities are recorded after they happen.';
  return { row, errors };
}

export function cleanReport(kind, b = {}) {
  const sections = kind === 'uc' ? UC_REPORT_SECTIONS : VILLAGE_REPORT_SECTIONS;
  const content = Object.fromEntries(sections.map(([k]) => [k, str(b.content?.[k], 4000)]));
  const period = /^\d{4}-(0[1-9]|1[0-2])$/.test(String(b.period || '')) ? b.period : '';
  const errors = {};
  if (!period) errors.period = 'Choose the reporting month.';
  else if (period > currentPeriod()) errors.period = 'Reports are for the current or a past month.';
  if (!Object.values(content).some(v => v.length >= 10)) errors.content = 'Write at least one section of the report.';
  return { row: { period, content }, errors };
}

export function cleanNomination(b = {}) {
  const errors = {};
  const row = { reason: str(b.reason, 2000), details: str(b.details, 2000) };
  if (row.reason.length < 10) errors.reason = 'Explain in a sentence or two why this member should be the VFP.';
  return { row, errors };
}

export function cleanAnnouncement(b = {}) {
  const errors = {};
  const row = { audience: b.audience === 'members' ? 'members' : 'vfps', title: str(b.title, 160), body: str(b.body, 2000) };
  if (row.title.length < 3) errors.title = 'Give it a title.';
  if (row.body.length < 3) errors.body = 'Write the announcement.';
  return { row, errors };
}

/* CSV for exports — RFC 4180 quoting, and a leading apostrophe on anything a
   spreadsheet would run as a formula. */
export function toCsv(rows, cols) {
  const cell = (v) => {
    let s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.map(c => cell(c[1])).join(','), ...rows.map(r => cols.map(c => cell(typeof c[0] === 'function' ? c[0](r) : r[c[0]])).join(','))].join('\r\n');
}
