import {
  Info, Target, ScrollText, Landmark, ShieldCheck, History, Crown, GraduationCap, Users, Globe,
  School, FileSignature, BadgeCheck, Vote, UserCheck, Trophy, Activity, BookOpen, Sprout,
  HeartHandshake, HeartPulse, Sparkles, FolderKanban, IdCard, UserPlus, SearchCheck, BarChart3,
  LogIn, ClipboardList, HandHeart, Briefcase, Award, Presentation, LayoutDashboard, Video,
  CalendarDays, PieChart, Map, Percent, Mountain, FileBarChart, Quote, Newspaper, Mail,
  MessageSquare, AlertTriangle, LifeBuoy, HelpCircle, Medal, Megaphone, Home,
} from 'lucide-react';

/* ── What the desktop mega-menu shows beside each link ─────────────────────────
 *
 * Keyed by href, so navConfig.js stays the single list of WHAT is in the menu
 * and this file only says how each entry LOOKS: an icon and a short line under
 * the label. A link missing from here still renders — with a neutral icon and
 * no description — so adding a page to navConfig never breaks the menu.
 *
 * Descriptions are deliberately short (two to four words): the panel is a
 * menu, not a page, and a second line that wraps makes the grid uneven. */
export const LINK_META = {
  '/about':                     { icon: Info,          desc: 'Who we are' },
  '/about/vision-mission':      { icon: Target,        desc: 'What we work towards' },
  '/about/constitution':        { icon: ScrollText,    desc: 'Our founding rules' },
  '/about/governance':          { icon: Landmark,      desc: 'How TNR is run' },
  '/about/code-of-conduct':     { icon: ShieldCheck,   desc: 'Standards we keep' },
  '/about/history':             { icon: History,       desc: 'Where we began' },

  '/about/executive-committee': { icon: Crown,         desc: 'Who runs TNR' },
  '/about/advisory-council':    { icon: GraduationCap, desc: 'Senior guidance' },
  '/about/uc-members':          { icon: Users,         desc: 'Every Union Council' },
  '/about/country-ambassadors': { icon: Globe,         desc: 'TNR abroad' },
  '/about/university-ambassadors': { icon: School,     desc: 'On every campus' },
  '/cec/apply':                 { icon: FileSignature, desc: 'Stand for a post' },
  '/about/office-bearers':      { icon: BadgeCheck,    desc: 'Current posts' },
  '/about/election-committee':  { icon: Vote,          desc: 'Runs our elections' },
  '/about/previous-leadership': { icon: Medal,         desc: 'Past office bearers' },
  '/about/presidents-message':  { icon: Quote,         desc: 'From the President' },

  '/initiatives/education':     { icon: BookOpen,      desc: 'Learning support' },
  '/initiatives/youth':         { icon: Sprout,        desc: 'Skills and confidence' },
  '/initiatives/welfare':       { icon: HeartHandshake, desc: 'Help where needed' },
  '/initiatives/health':        { icon: HeartPulse,    desc: 'Community health' },
  '/initiatives/women':         { icon: Sparkles,      desc: 'Voice and opportunity' },
  '/initiatives/projects':      { icon: FolderKanban,  desc: 'Work on the ground' },

  '/membership':                { icon: IdCard,        desc: 'How membership works' },
  '/membership/apply':          { icon: UserPlus,      desc: 'Join in minutes' },
  '/membership/status':         { icon: SearchCheck,   desc: 'Track your application' },
  '/membership/verify':         { icon: BadgeCheck,    desc: 'Check a membership' },
  '/members':                   { icon: BarChart3,     desc: 'Members in numbers' },
  '/member/login':              { icon: LogIn,         desc: 'Your member portal' },
  '/membership/eligibility':    { icon: ClipboardList, desc: 'Who can join' },
  '/volunteer':                 { icon: HandHeart,     desc: 'Give your time' },

  '/opportunities':             { icon: Briefcase,     desc: 'Everything open now' },
  '/opportunities?category=Scholarship': { icon: GraduationCap, desc: 'Fund your studies' },
  '/opportunities?category=Fellowship':  { icon: Award,  desc: 'Programmes and grants' },
  '/opportunities?category=Job':         { icon: Briefcase, desc: 'Work and internships' },
  '/opportunities?category=Training':    { icon: Presentation, desc: 'Learn from mentors' },
  '/member/opportunities':      { icon: LayoutDashboard, desc: 'Apply as a member' },

  '/virtual-hall':              { icon: Video,         desc: 'Our online hall' },
  '/member/meetings':           { icon: CalendarDays,  desc: 'Your invitations' },

  '/statistics':                { icon: PieChart,      desc: 'TNR in numbers' },
  '/statistics/education':      { icon: GraduationCap, desc: 'Study and degrees' },
  '/statistics/employment':     { icon: Briefcase,     desc: 'Work and professions' },
  '/statistics/projects':       { icon: FolderKanban,  desc: 'What has been done' },
  '/statistics/population':     { icon: Map,           desc: 'Roundu by Union Council' },
  '/statistics/literacy':       { icon: Percent,       desc: 'Reading and writing' },
  '/statistics/health':         { icon: HeartPulse,    desc: 'Health indicators' },
  '/statistics/tourism':        { icon: Mountain,      desc: 'Visitors to Roundu' },
  '/statistics/reports':        { icon: FileBarChart,  desc: 'Explore the data' },

  '/media/success-stories':     { icon: Trophy,        desc: 'Members who made it' },
  '/media/opinions':            { icon: Quote,         desc: 'Members write' },
  '/media/news':                { icon: Newspaper,     desc: 'Latest from TNR' },

  '/election-portal':           { icon: Vote,          desc: 'The election now' },
  '/vote':                      { icon: UserCheck,     desc: 'Check you can vote' },
  '/results':                   { icon: Trophy,        desc: 'Declared results' },
  '/dashboard':                 { icon: Activity,      desc: 'Turnout as it happens' },
  '/election-portal#process':   { icon: ScrollText,    desc: 'How voting works' },

  '/contact':                   { icon: Mail,          desc: 'Write to TNR' },
  '/contact/feedback':          { icon: MessageSquare, desc: 'Tell us what you think' },
  '/contact/complaints':        { icon: AlertTriangle, desc: 'Raise a concern' },
  '/contact/support':           { icon: LifeBuoy,      desc: 'Help with the site' },
  '/help':                      { icon: HelpCircle,    desc: 'Answers to questions' },
};

export const DEFAULT_ICON = Megaphone;

/* One featured card per section, on the right of its menu — the single thing
 * that section most wants a visitor to do. Only live pages are featured. A
 * section without an entry simply has no card. */
export const FEATURE = {
  Leadership:   { title: 'Lead with TNR', text: 'Apply for an executive position.', cta: 'Apply', href: '/cec/apply' },
  Membership:   { title: 'Join TNR', text: 'Become a member of Tehreek-e-Nojawanan Roundu.', cta: 'Apply now', href: '/membership/apply' },
  Opportunities:{ title: 'Open now', text: 'Scholarships, fellowships and jobs for Roundu youth.', cta: 'Browse', href: '/opportunities' },
  'Roundu Statistics': { title: 'Roundu in numbers', text: 'Population of every Union Council, 2026.', cta: 'Explore', href: '/statistics/population' },
  Media:        { title: 'Success stories', text: 'Real members, and what they achieved.', cta: 'Read', href: '/media/success-stories' },
  'Election Portal': { title: 'Your vote counts', text: 'Check your registration before polling day.', cta: 'Verify', href: '/vote' },
};

/* The icon beside each top-level section in the mobile drawer. */
export const SECTION_ICON = {
  Home, 'About TNR': Info, Leadership: Crown, Initiatives: Sparkles,
  Membership: IdCard, Opportunities: Briefcase, 'TNR Virtual Hall': Video,
  'Roundu Statistics': PieChart, Media: Newspaper, 'Election Portal': Vote, Contact: Mail,
};
