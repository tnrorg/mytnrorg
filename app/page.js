import SiteNav from '@/components/site/SiteNav';
import SiteFooter from '@/components/site/SiteFooter';
import AiFab from '@/components/site/AiFab';
import HeroCarousel from '@/components/home/HeroCarousel';
import ExecutiveCommittee from '@/components/home/ExecutiveCommittee';
import UniversityAmbassadors, { CountryAmbassadors, UcMembers } from '@/components/home/UniversityAmbassadors';
import Ticker from '@/components/home/Ticker';
import CommunityStats from '@/components/home/CommunityStats';
import LeadershipMessages from '@/components/home/LeadershipMessages';
import CoreAreas from '@/components/home/CoreAreas';
import LatestNews from '@/components/home/LatestNews';
import MeetingReminder from '@/components/home/MeetingReminder';
import OpinionsPreview from '@/components/home/OpinionsPreview';
import JoinCta from '@/components/home/JoinCta';
import FollowUs from '@/components/home/FollowUs';
import MembersPreview from '@/components/home/MembersPreview';
import MembershipReach from '@/components/home/MembershipReach';
import CouncilSection from '@/components/home/CouncilSection';
import { getHeroSlides } from '@/lib/heroSlidesServer';

const C = { ink: '#15231D', bg: '#FDFDFD' };

/* Home page — a SERVER component.
 *
 * It used to carry 'use client', which meant the browser had to download and
 * hydrate React before anything on the page could ask for the hero image. The
 * chain was: HTML → JS → hydrate → fetch /api/public/hero → render <img> →
 * request the image. Five round trips before the largest element on the page
 * even started downloading, which is most of a 3.7s LCP on a phone.
 *
 * Now the slides are read here, on the server, and the first slide's <img> is
 * in the HTML the browser receives. The preload scanner finds it while the
 * page is still parsing. Every child below is still an ordinary client
 * component and behaves exactly as before.
 */

// The hero is admin-managed and changes rarely. Sixty seconds keeps the HTML
// cacheable — the whole point of moving this to the server — while an edit
// still appears within a minute rather than needing a redeploy.
export const revalidate = 60;

export default async function Home() {
  const slides = await getHeroSlides();

  // tnr-ambient lays two very faint radial gradients behind everything. Glass
  // panels need something underneath to refract — on a flat white page a
  // frosted panel just looks grey.
  return (
    <main style={{ background: C.bg, color: C.ink, fontFamily: 'var(--font-mulish), Mulish, system-ui, sans-serif' }}
      className="light-page tnr-ambient min-h-screen flex flex-col">
      <SiteNav />
      {/* Admin-managed slides, read on the server; falls back to the built-in
          hero when none exist. */}
      <HeroCarousel initialSlides={slides} />
      {/* Admin-managed scrolling notices (Admin → Announcements).
          Renders nothing when the list is empty. */}
      <Ticker />
      <CommunityStats />
      {/* Founder's then President's message — a human voice after the figures,
          before the leadership rosters. Renders nothing until an admin
          publishes one (Admin → Home Messages). */}
      <LeadershipMessages />
      {/* Leadership leads: who guides TNR, then what TNR does. */}
      <CouncilSection />
      <ExecutiveCommittee />
      {/* Union Council Members, straight after the CEC — the CEC runs TNR
          centrally, the UC members run it in each Union Council. Renders
          nothing until somebody is assigned. */}
      <UcMembers />
      {/* The two ambassador rosters, directly below the Central Executive
          Committee. Country first, then University: one covers a whole
          country, the other a single campus within one, and the page reads
          outward from the centre. Each renders nothing until it has somebody
          in it — see the component. */}
      <CountryAmbassadors />
      <UniversityAmbassadors />
      <MembersPreview />
      {/* Pakistan and worldwide reach, straight after Membership Across Roundu.
          Renders nothing until members have recorded a current address. */}
      <MembershipReach />
      {/* What TNR does, after who its members are — the work reads better once
          the reader knows the people behind it, and it sits directly above the
          Join call to action it is meant to motivate. */}
      <CoreAreas />
      {/* What the organisation has actually been doing, before what its
          members think about it. Renders nothing until a post is published. */}
      <LatestNews />
      {/* Members writing in their own name, after the organisation's own
          areas of work — the order says "this is what TNR does, and here is
          what its members think about it". Renders nothing until an opinion
          has been approved and published. */}
      <OpinionsPreview />
      <JoinCta />
      {/* Directly above the footer: the last thing on the page is where to
          keep following TNR. Renders nothing until an admin has entered at
          least one link in Branding. */}
      <FollowUs />
      <SiteFooter />
      <AiFab />
      {/* Virtual Hall reminder: a small pop-up card for the next or live
          meeting, not a page section. Click → My Meetings (sign-in first if
          needed). The full list is in the Feed. */}
      <MeetingReminder />
    </main>
  );
}
