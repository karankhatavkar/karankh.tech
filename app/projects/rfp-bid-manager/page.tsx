import type { Metadata } from "next";
import Link from "next/link";

import { floors, rfpPage } from "@/app/data/rfp";
import { profile } from "@/app/data/profile";
import { BuildingPoster } from "@/components/rfp/building-poster";
import { BuildingTour } from "@/components/rfp/building-tour";
import { StoreyStack } from "@/components/rfp/storey-stack";
import { Button } from "@/components/ui/button";
import { socialCard } from "@/lib/metadata";

export const metadata: Metadata = {
  title: `${rfpPage.name} · ${profile.name}`,
  description: rfpPage.description,
  alternates: { canonical: rfpPage.path },
  ...socialCard({
    title: rfpPage.name,
    description: rfpPage.description,
    url: rfpPage.path,
  }),
};

// The one project with a page of its own. The building carries the pitch: it is
// the app's workflow, one floor per stage, and it answers when you touch it. The
// write-up underneath says the same four things in words, for anyone who would
// rather read, and for everything that cannot run WebGL.
export default function RfpBidManagerPage() {
  const { problem, build, decisions, closing } = rfpPage;

  return (
    <>
      <main>
        <BuildingTour drawing={<BuildingPoster />} />

        <div className="frame-x">
          <Row label={problem.label} id="problem">
            <p className="max-w-[20ch] text-[clamp(28px,4vw,52px)] leading-[1.05] font-[520] tracking-[-0.04em] text-balance">
              {problem.statement}
            </p>
            <p className="mt-6 max-w-[58ch] text-[clamp(15px,1.15vw,18px)] leading-[1.7] text-pretty text-muted-foreground">
              {problem.body}
            </p>
          </Row>

          <Row label={build.label} id="floors">
            <ol className="-my-10 divide-y">
              {floors.map((floor, i) => (
                <li
                  key={floor.code}
                  className="grid gap-x-10 gap-y-4 py-10 md:grid-cols-[112px_minmax(0,1fr)] md:items-center"
                >
                  <StoreyStack floor={i} className="mb-1 md:mb-0" />
                  <div>
                    <h3 className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xl font-medium tracking-tight sm:text-2xl">
                      {floor.title}
                      <span className="font-mono text-[11px] font-normal tracking-[0.18em] text-muted-foreground uppercase">
                        {floor.where}
                      </span>
                    </h3>
                    <p className="mt-3 max-w-[60ch] text-[15px] leading-[1.7] text-pretty text-muted-foreground sm:text-base">
                      {floor.detail}
                    </p>
                    <p className="mt-4 font-mono text-[11px] leading-relaxed tracking-wider text-muted-foreground uppercase">
                      {floor.runsOn.join(" · ")}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Row>

          <Row label={decisions.label} id="decisions">
            <dl className="grid gap-x-10 gap-y-9 md:grid-cols-3">
              {decisions.items.map((item) => (
                <div key={item.title}>
                  <dt className="text-base font-medium tracking-tight">
                    {item.title}
                  </dt>
                  <dd className="mt-2 text-[15px] leading-[1.65] text-pretty text-muted-foreground">
                    {item.detail}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-12 font-mono text-xs leading-relaxed tracking-wider text-muted-foreground uppercase">
              {rfpPage.stack.join(" · ")}
            </p>
          </Row>

          <section
            aria-labelledby="closing-heading"
            className="border-t py-20 sm:py-28"
          >
            <h2
              id="closing-heading"
              className="text-[clamp(36px,6vw,80px)] leading-[0.98] font-[520] tracking-[-0.04em]"
            >
              {closing.heading}
            </h2>
            <p className="mt-6 max-w-[46ch] text-lg leading-relaxed text-pretty text-muted-foreground">
              {closing.body}
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4">
              <Button
                size="lg"
                className="px-4"
                nativeButton={false}
                render={
                  <a
                    href={rfpPage.liveHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-track="project_click"
                    data-track-label={`${rfpPage.name} · demo`}
                  />
                }
              >
                <span
                  className="size-1.5 rounded-full bg-emerald-500"
                  aria-hidden
                />
                Open demo
              </Button>
              <a
                href={`mailto:${profile.email}`}
                className="underline-offset-4 hover:underline"
                data-track="contact_click"
                data-track-source="project_page"
              >
                {profile.email}
              </a>
            </div>
          </section>
        </div>
      </main>

      <footer className="frame-x">
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-2 border-t py-10 font-mono text-xs text-muted-foreground">
          <span>
            © {new Date().getFullYear()} {profile.name}
          </span>
          <Link
            href="/#projects"
            transitionTypes={["nav-back"]}
            className="transition-colors hover:text-foreground"
          >
            All projects
          </Link>
        </div>
      </footer>
    </>
  );
}

// The home page's editorial grid (components/sections/section.tsx): a mono
// label in the left column indexes the section. That one sheds its rhythm in
// slide mode, which this page never enters, so the grid is restated here.
function Row({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="grid gap-8 border-t py-16 sm:py-24 lg:grid-cols-[minmax(140px,200px)_1fr] lg:gap-10"
    >
      <h2
        id={`${id}-heading`}
        className="font-mono text-xs tracking-[0.28em] text-muted-foreground uppercase lg:sticky lg:top-10 lg:self-start"
      >
        {label}
      </h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
