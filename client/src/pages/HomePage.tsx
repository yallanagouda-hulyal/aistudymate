import React from 'react';
import { HeroSection } from '../components/home/HeroSection';
import { FeatureHighlights } from '../components/home/FeatureHighlights';
import { ExamCategories } from '../components/home/ExamCategories';
import { HowItWorks } from '../components/home/HowItWorks';
import { DetailedFeatures } from '../components/home/DetailedFeatures';
import { WhyChooseSection } from '../components/home/WhyChooseSection';
import { PricingSection } from '../components/home/PricingSection';
import { FaqSection } from '../components/home/FaqSection';
import { CtaSection } from '../components/home/CtaSection';

export const HomePage: React.FC = () => {
  return (
    <div className="flex flex-col min-h-screen bg-white text-slate-900">
      <HeroSection />
      <FeatureHighlights />
      <ExamCategories />
      <HowItWorks />
      <DetailedFeatures />
      <WhyChooseSection />
      <PricingSection />
      <FaqSection />
      <CtaSection />
    </div>
  );
};
