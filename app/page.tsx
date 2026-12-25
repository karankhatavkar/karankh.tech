import { Hero } from "@/components/sections/hero";
import { About } from "@/components/sections/about";
import { Depth } from "@/components/sections/depth";
import { Contact } from "@/components/sections/contact";
import { TowerSlide } from "@/components/edgar/tower-slide";
import { BuildingSlide } from "@/components/rfp/building-slide";
import { Slide } from "@/components/sections/slide";
import { SlideRail } from "@/components/slide-rail";
import { profile } from "@/app/data/profile";
import { structuredData } from "@/app/data/structured-data";
import { JsonLd } from "@/components/json-ld";

export default function Home() {
  return (
    <main className="w-full">
      <JsonLd data={structuredData} />
      <SlideRail />
      {/* On a laptop each Slide claims a screen and the page scrolls as a deck;
          on a phone they collapse back to the ordinary continuous page. Every
          slide but the hero and the two models, which bring their own, carries
          the shared frame inset, so section labels still start exactly under
          "Hey, I'm" and the inset clears the rail.
          Order here must match `app/data/slides.ts`, which drives the rail. */}
      <Slide id="hero" bleed>
        <Hero />
      </Slide>
      {/* The two featured projects, as models to play with. The wrapper is what
          `#projects` in the hero's nav and the twin's sources point at. */}
      <div id="projects">
        <Slide id="rfp" bleed>
          <BuildingSlide />
        </Slide>
        <Slide id="edgarbrief" bleed>
          <TowerSlide />
        </Slide>
      </div>
      <Slide id="depth">
        <Depth />
      </Slide>
      <Slide id="about">
        <About />
      </Slide>
      {/* The footer rides on the closing slide rather than taking a screen of
          its own — two lines of small print do not make a slide. */}
      <Slide id="contact">
        <Contact />
        <footer className="mt-16 flex flex-wrap justify-between gap-2 border-t py-10 font-mono text-xs text-muted-foreground slides:mt-8">
          <span>
            © {new Date().getFullYear()} {profile.name}
          </span>
          <span>{profile.location}</span>
        </footer>
      </Slide>
    </main>
  );
}
