import { useEffect } from 'react';
import { Navbar } from './Navbar';
import { Hero } from './Hero';
import { HowItWorks } from './HowItWorks';
import { Features } from './Features';
import { WhySkillBridge } from './WhySkillBridge';
import { FinalCta, Footer } from './Closing';

/** Public marketing page. The real product (dashboards etc.) lives behind authentication. */
export default function LandingPage() {
  // Smooth in-page anchor scrolling on this page only (the app shell resets scroll instantly on navigation).
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const html = document.documentElement;
    html.style.scrollBehavior = 'smooth';
    return () => {
      html.style.scrollBehavior = '';
    };
  }, []);

  return (
    <div className="overflow-x-clip">
      <Navbar />
      <main>
        <Hero />
        <HowItWorks />
        <Features />
        <WhySkillBridge />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
