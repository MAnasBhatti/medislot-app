import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, CalendarDays, BellRing, History, Users, Star, HeartPulse, Sparkles, Baby, Brain, Bone, Flower2, Quote } from 'lucide-react';
import { PublicLayout } from '../components/layout';
import { Photo, useApi } from '../components/ui';
import DoctorCard from '../components/DoctorCard';

const SPECIALTY_ICON = { Cardiology: HeartPulse, Dermatology: Sparkles, Pediatrics: Baby, Neurology: Brain, Orthopedics: Bone, Gynecology: Flower2 };

function Hero() {
  return (
    <section className="container-x grid items-center gap-14 pb-20 pt-6 lg:grid-cols-[1.08fr_1fr] lg:gap-6 lg:pb-28 lg:pt-10">
      <div className="max-w-[600px]">
        <div className="inline-flex animate-rise items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-4">
          <span className="eyebrow rounded-full bg-mint px-2.5 py-1 text-pine">New</span>
          <span className="text-[13px] font-medium">SMS & email reminders now live</span>
        </div>
        {/* Headline: one idea, one emphasised word — low persuasion load */}
        <h1 className="display-xl mt-8 animate-rise text-[clamp(3rem,7vw,5.4rem)] [animation-delay:80ms]">
          Care that runs <em className="font-display italic text-accent">on time.</em>
        </h1>
        <p className="mt-7 max-w-[520px] animate-rise text-[18px] leading-[1.65] text-muted [animation-delay:160ms] sm:text-[19px]">
          Book a verified specialist in under a minute. Real-time availability, instant confirmation, and reminders so no visit slips through the cracks.
        </p>
        <div className="mt-9 flex animate-rise flex-wrap gap-3 [animation-delay:240ms]">
          <Link to="/doctors" className="btn-primary !px-7 !py-4 text-[15px]">Book an appointment <ArrowRight size={17} /></Link>
          <a href="#doctors" className="btn-secondary !px-7 !py-4 text-[15px]">Browse doctors</a>
        </div>
        {/* Trust signal sits right under the CTA */}
        <div className="mt-10 flex animate-rise items-center gap-4 [animation-delay:320ms]">
          <div className="flex -space-x-3">
            {['dr-cardio.webp', 'dr-derma.webp', 'dr-pedia.webp', 'dr-neuro.webp'].map((p, i) => (
              <Photo key={p} src={p} name={['IQ', 'AM', 'HS', 'SR'][i]} alt="" rounded="rounded-full" className="h-11 w-11 border-[3px] border-canvas" monoSize={14} />
            ))}
          </div>
          <div>
            <div className="flex items-center gap-0.5">{[...Array(5)].map((_, i) => <Star key={i} size={14} className="fill-accent text-accent" />)}<span className="ml-1.5 text-[13px] font-semibold">4.9 / 5</span></div>
            <div className="text-[13px] text-muted">from 12,400+ patient reviews</div>
          </div>
        </div>
      </div>

      <div className="relative mx-auto h-[540px] w-full max-w-[540px] sm:h-[620px]">
        <div className="absolute left-0 top-8 h-36 w-36 rounded-full bg-mint" aria-hidden />
        <div className="absolute right-0 top-0 h-full w-[85%] overflow-hidden rounded-b-[36px] rounded-t-[999px] shadow-lift">
          <Photo src="hero.webp" alt="A smiling doctor in a bright clinic" name="Care" className="h-full w-full" />
        </div>
        <div className="absolute -left-2 bottom-24 w-[250px] animate-float rounded-[22px] bg-surface p-5 shadow-lift sm:-left-6">
          <div className="eyebrow text-muted">Next available</div>
          <div className="mt-1 font-display text-[26px]">Today · 4:30 PM</div>
          <div className="mt-3 flex gap-1.5">
            {['4:30', '5:00', '5:30'].map((t, i) => <span key={t} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${i === 0 ? 'bg-pine text-canvas' : 'bg-canvas'}`}>{t}</span>)}
          </div>
        </div>
        <div className="absolute right-4 top-24 flex items-center gap-2 rounded-full bg-pine px-4 py-3 text-[13px] font-semibold text-canvas shadow-lift sm:-right-4">
          <ShieldCheck size={17} /> Zero double bookings
        </div>
      </div>
    </section>
  );
}

function Stats() {
  return (
    <section className="container-x pb-24">
      <div className="grid grid-cols-2 gap-y-10 border-t border-line pt-10 md:grid-cols-4">
        {[['120+', 'Verified specialists'], ['48k', 'Appointments booked'], ['98%', 'On-time visits'], ['< 60s', 'Average booking time']].map(([n, l]) => (
          <div key={l}><div className="display-l text-[clamp(2.4rem,4.5vw,3.3rem)]">{n}</div><div className="mt-1 text-[15px] text-muted">{l}</div></div>
        ))}
      </div>
    </section>
  );
}

function Platform() {
  const features = [
    [CalendarDays, 'Live slot availability', 'Generated from weekly hours, minus leave and existing bookings — always accurate.'],
    [ShieldCheck, 'Zero double bookings', 'A database constraint and transactions guarantee one patient per slot, even under load.'],
    [BellRing, 'Smart reminders', 'Email and SMS reminders 24 hours and 1 hour before every visit — plus an in-app inbox.'],
    [History, 'Booking history', 'Upcoming and past visits in one place, with cancel and reschedule in a tap.'],
  ];
  return (
    <section id="platform" className="scroll-mt-24 bg-surface py-24 lg:py-28">
      <div className="container-x">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-[640px]">
            <div className="eyebrow text-accent">Platform</div>
            <h2 className="display-l mt-4 text-[clamp(2.3rem,4.6vw,3.3rem)]">Built for patients, doctors and the front desk.</h2>
          </div>
          <p className="max-w-[380px] text-[15px] leading-relaxed text-muted">One system with three clear roles — every action checked on the server, every slot protected by the database.</p>
        </div>
        <div className="mt-14 grid gap-5 lg:grid-cols-[1fr_1.1fr]">
          <div className="relative overflow-hidden rounded-[32px] bg-pine p-8 text-canvas sm:p-10">
            <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-pine-700" aria-hidden />
            <Users size={32} className="relative" />
            <div className="eyebrow relative mt-6 text-mint">Role-based access</div>
            <h3 className="relative mt-3 max-w-md font-display text-[34px] leading-[1.12]">Three portals. One source of truth.</h3>
            <div className="relative mt-8">
              {[['Patient', 'Search doctors, book & reschedule, view history'], ['Doctor', 'Weekly hours, leave days, today’s queue, visit notes'], ['Admin', 'All bookings, doctor onboarding, analytics']].map(([r, d]) => (
                <div key={r} className="flex gap-4 border-t border-white/15 py-4 text-[15px]"><span className="w-20 shrink-0 font-semibold">{r}</span><span className="text-canvas/70">{d}</span></div>
              ))}
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {features.map(([Icon, t, b]) => (
              <div key={t} className="card p-7 transition hover:-translate-y-0.5 hover:shadow-soft">
                <div className="grid h-12 w-12 place-items-center rounded-[14px] bg-mint text-pine"><Icon size={22} /></div>
                <h3 className="mt-5 text-[20px] font-bold tracking-tight">{t}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section id="how" className="container-x grid scroll-mt-24 items-center gap-14 py-24 lg:grid-cols-2 lg:gap-20 lg:py-32">
      <div className="relative">
        <Photo src="clinic.webp" alt="Our calm, modern clinic reception" name="Clinic" className="aspect-[1/1.05] w-full" rounded="rounded-[36px]" />
        <div className="absolute -bottom-6 right-6 rounded-[22px] bg-surface px-6 py-5 shadow-lift">
          <div className="font-display text-[34px] leading-none">7 min</div>
          <div className="mt-1 text-[13px] text-muted">average wait at reception</div>
        </div>
      </div>
      <div>
        <div className="eyebrow text-accent">How it works</div>
        <h2 className="display-l mt-4 max-w-[520px] text-[clamp(2.3rem,4.6vw,3.3rem)]">From search to seat in three calm steps.</h2>
        <div className="mt-10">
          {[['01', 'Find your specialist', 'Filter by specialty, fee and next available time.'], ['02', 'Pick a live slot', 'See real availability — taken slots disappear instantly.'], ['03', 'Get reminded', 'Confirmation now, reminders before your visit.']].map(([n, t, d]) => (
            <div key={n} className="flex gap-6 border-t border-line py-6">
              <span className="font-display text-[32px] italic leading-none text-accent">{n}</span>
              <div><h3 className="text-[20px] font-bold tracking-tight">{t}</h3><p className="mt-1 text-[15px] text-muted">{d}</p></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Specialties({ list }) {
  if (!list?.length) return null;
  return (
    <section id="specialties" className="container-x scroll-mt-24 pb-24">
      <div className="flex flex-wrap gap-3">
        {list.map((s) => {
          const Icon = SPECIALTY_ICON[s.name] || HeartPulse;
          return (
            <Link key={s.name} to={`/doctors?specialization=${encodeURIComponent(s.name)}`} className="group inline-flex items-center gap-3 rounded-full border border-line bg-surface py-2 pl-2 pr-5 transition hover:border-pine hover:bg-pine hover:text-canvas">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-mint text-pine transition group-hover:bg-pine-700 group-hover:text-mint"><Icon size={17} /></span>
              <span className="text-[15px] font-semibold">{s.name}</span>
              <span className="text-[13px] text-muted group-hover:text-canvas/70">{s.count}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

function Doctors({ doctors, loading }) {
  return (
    <section id="doctors" className="container-x scroll-mt-24 pb-28">
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
        <div>
          <div className="eyebrow text-accent">Our specialists</div>
          <h2 className="display-l mt-4 text-[clamp(2.3rem,4.6vw,3.3rem)]">Meet the doctors.</h2>
        </div>
        <Link to="/doctors" className="btn-secondary">View all doctors <ArrowRight size={16} /></Link>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {loading && [...Array(4)].map((_, i) => <div key={i} className="h-[440px] animate-pulse rounded-[28px] bg-surface" />)}
        {doctors && [...doctors].sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0)).slice(0, 4).map((d) => <DoctorCard key={d.id} d={d} />)}
      </div>
    </section>
  );
}

function Testimonial() {
  return (
    <section className="bg-mint py-24 lg:py-32">
      <div className="container-x flex flex-col items-center text-center">
        <Quote size={44} className="fill-accent text-accent" />
        <blockquote className="mt-8 max-w-[900px] font-display text-[clamp(1.6rem,3.2vw,2.4rem)] leading-[1.3] tracking-tight">
          I booked a cardiologist at 11pm and had a reminder on my phone the next morning. It felt like the clinic was finally on <em>my</em> schedule.
        </blockquote>
        <div className="mt-8 text-sm font-semibold text-muted">Fatima K. — Patient, Islamabad</div>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section className="container-x py-24">
      <div className="grain relative flex flex-col items-start justify-between gap-8 overflow-hidden rounded-[40px] bg-pine px-8 py-14 text-canvas sm:px-16 sm:py-16 lg:flex-row lg:items-center">
        <div className="absolute -bottom-32 -left-20 h-80 w-80 rounded-full bg-pine-700" aria-hidden />
        <div className="relative max-w-[620px]">
          <h2 className="display-l text-[clamp(2.1rem,4.4vw,3.2rem)]">Your next appointment is a minute away.</h2>
          <p className="mt-4 text-[18px] text-canvas/70">Free for patients. No calls, no waiting on hold.</p>
        </div>
        <Link to="/doctors" className="btn-primary relative !px-8 !py-4 text-[15px]">Book an appointment <ArrowRight size={17} /></Link>
      </div>
    </section>
  );
}

export default function Landing() {
  const { data, loading } = useApi('/doctors');
  const specs = useApi('/doctors/specializations');
  return (
    <PublicLayout>
      <Hero />
      <Stats />
      <Specialties list={specs.data?.specializations} />
      <Platform />
      <HowItWorks />
      <Doctors doctors={data?.doctors} loading={loading} />
      <Testimonial />
      <CTA />
    </PublicLayout>
  );
}
