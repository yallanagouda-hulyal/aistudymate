import React, { useState } from 'react';
import { HeroSection } from '../components/home/HeroSection';
import { FeatureHighlights } from '../components/home/FeatureHighlights';
import { ExamCategories } from '../components/home/ExamCategories';
import { HowItWorks } from '../components/home/HowItWorks';
import { DetailedFeatures } from '../components/home/DetailedFeatures';
import { WhyChooseSection } from '../components/home/WhyChooseSection';
import { FreeBetaBanner } from '../components/home/FreeBetaBanner';
import { PricingSection } from '../components/home/PricingSection';
import { FaqSection } from '../components/home/FaqSection';
import { CtaSection } from '../components/home/CtaSection';
import { DemoModal } from '../components/common/DemoModal';

export const HomePage: React.FC = () => {
  const [demoOpen, setDemoOpen] = useState<boolean>(false);

  return (
    <div className="flex flex-col min-h-screen">
      <HeroSection onOpenDemo={() => setDemoOpen(true)} />
      <FeatureHighlights />
      <ExamCategories />
      <HowItWorks />
      <DetailedFeatures />
      <WhyChooseSection />
      <FreeBetaBanner />
      <PricingSection />
      <FaqSection />
      <CtaSection />
      
      <DemoModal isOpen={demoOpen} onClose={() => setDemoOpen(false)} />
    </div>
  );
};
