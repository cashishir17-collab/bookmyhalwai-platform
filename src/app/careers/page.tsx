import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowDown,
  BadgeCheck,
  BriefcaseBusiness,
  HeartHandshake,
  MapPinned,
  Rocket,
  SearchCheck,
  Sparkles,
  UsersRound,
} from "lucide-react";
import CareerApplicationForm from "@/components/careers/CareerApplicationForm";

export const metadata: Metadata = {
  title: "Careers | Join BookMyHalwai",
  description:
    "Explore career opportunities at BookMyHalwai and apply to help build India’s trusted event-services marketplace.",
};

const teams = [
  {
    icon: Rocket,
    title: "Technology & Product",
    body: "Build reliable marketplace, AI, data, design, and platform experiences for India-wide scale.",
  },
  {
    icon: UsersRound,
    title: "Sales & Partner Growth",
    body: "Help event professionals establish trusted profiles and grow their businesses digitally.",
  },
  {
    icon: MapPinned,
    title: "Marketplace Operations",
    body: "Strengthen verification, city operations, vendor quality, and celebration-ready delivery.",
  },
  {
    icon: Sparkles,
    title: "Marketing & Content",
    body: "Create stories and campaigns that connect customers with the right event partners.",
  },
];

const hiringSteps = [
  {
    title: "Application review",
    body: "We assess your experience, skills, and alignment with the role.",
  },
  {
    title: "Introductory conversation",
    body: "A focused discussion about your goals, strengths, and expectations.",
  },
  {
    title: "Role assessment",
    body: "A practical conversation or task relevant to the work you would own.",
  },
  {
    title: "Final discussion",
    body: "Mutual alignment on responsibilities, working style, and next steps.",
  },
];

export default function CareersPage() {
  return (
    <main className="page-shell min-h-screen px-4 py-10 text-[#11233D] sm:px-6 lg:px-8 lg:py-14">
      <div className="mx-auto max-w-7xl space-y-9">
        <section className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-[#08162D] via-[#123A4A] to-[#0F6456] px-6 py-12 text-white shadow-[0_28px_64px_rgba(11,24,48,0.25)] sm:px-10 lg:px-14 lg:py-16">
          <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full border border-[#E2C88F]/20 bg-[#E2C88F]/10 blur-sm" />
          <div className="absolute -bottom-32 right-1/4 h-64 w-64 rounded-full bg-[#C7A667]/10 blur-3xl" />
          <div className="relative grid gap-10 lg:grid-cols-[1.15fr_0.85fr] lg:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-[#E5D1A6]/40 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#F3E5C8]">
                <BriefcaseBusiness className="h-4 w-4" /> Careers at
                BookMyHalwai
              </div>
              <h1 className="hero-heading mt-6 max-w-4xl type-display">
                Build the future of India&apos;s celebrations with us
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-8 text-[#E0E8E5] sm:text-lg">
                We are creating a trusted digital marketplace for event
                professionals and families across India. Join a team where
                technology, entrepreneurship, and real-world impact meet.
              </p>
              <Link
                href="#apply"
                className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#E5C98E] px-6 py-3 text-sm font-bold uppercase tracking-[0.1em] text-[#0B1830] shadow-lg transition hover:-translate-y-0.5 hover:bg-[#F0D9AA]"
              >
                Apply now <ArrowDown className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {[
                {
                  icon: BadgeCheck,
                  title: "Ownership",
                  body: "Work that has visible impact",
                },
                {
                  icon: HeartHandshake,
                  title: "Inclusion",
                  body: "Respectful, merit-led collaboration",
                },
                {
                  icon: SearchCheck,
                  title: "Learning",
                  body: "Curiosity backed by execution",
                },
              ].map((item) => (
                <article
                  key={item.title}
                  className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm"
                >
                  <div className="flex items-start gap-3">
                    <item.icon className="mt-0.5 h-5 w-5 shrink-0 text-[#E5C98E]" />
                    <div>
                      <h2 className="font-sans text-sm font-bold uppercase tracking-[0.12em] text-white">
                        {item.title}
                      </h2>
                      <p className="mt-1 text-sm text-[#D6E2DE]">{item.body}</p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section-shell rounded-[2rem] p-6 sm:p-8 lg:p-10">
          <div className="max-w-3xl">
            <p className="type-label text-[#0F6456]">Where you can contribute</p>
            <h2 className="mt-3 type-h2 text-[#0B1830]">
              Teams building one trusted marketplace
            </h2>
            <p className="mt-3 text-sm leading-7 text-[#4B5F76] sm:text-base">
              We welcome experienced professionals, emerging talent, interns,
              and specialists who want to solve meaningful marketplace
              problems.
            </p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {teams.map((team) => (
              <article
                key={team.title}
                className="premium-card rounded-[1.75rem] p-6"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E6F1ED] text-[#0F6456]">
                  <team.icon className="h-5 w-5" />
                </div>
                <h3 className="mt-5 font-sans text-lg font-bold text-[#0B1830]">
                  {team.title}
                </h3>
                <p className="mt-3 text-sm leading-7 text-[#52677D]">
                  {team.body}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="section-shell rounded-[2rem] p-6 sm:p-8 lg:p-10">
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:items-start">
            <div>
              <p className="type-label text-[#0F6456]">What to expect</p>
              <h2 className="mt-3 type-h2 text-[#0B1830]">
                A clear, human hiring process
              </h2>
              <p className="mt-4 text-sm leading-7 text-[#4B5F76]">
                The exact process may vary by role. We keep each stage focused
                on mutual fit, relevant capability, and the work itself.
              </p>
            </div>
            <ol className="grid gap-4 sm:grid-cols-2">
              {hiringSteps.map((step, index) => (
                <li
                  key={step.title}
                  className="rounded-[1.5rem] border border-[#DED2BE] bg-[#FFFCF6] p-5"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0B1830] text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <h3 className="mt-4 font-sans text-base font-bold text-[#0B1830]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-[#52677D]">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <CareerApplicationForm />
      </div>
    </main>
  );
}

