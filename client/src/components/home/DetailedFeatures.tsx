import React from 'react';
import { 
  FileCheck2, 
  Target, 
  ShieldCheck, 
  Lock,
  CheckCircle2
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const DetailedFeatures: React.FC = () => {
  const { t } = useLanguage();

  const details = [
    {
      icon: FileCheck2,
      title: t.detailedFeatures.feat1Title,
      desc: t.detailedFeatures.feat1Desc,
      stat: '100% Grounded',
      statLabel: 'Zero Hallucinations',
    },
    {
      icon: Target,
      title: t.detailedFeatures.feat2Title,
      desc: t.detailedFeatures.feat2Desc,
      stat: 'Diagnostic AI',
      statLabel: 'Targeted Remediation',
    },
    {
      icon: ShieldCheck,
      title: t.detailedFeatures.feat3Title,
      desc: t.detailedFeatures.feat3Desc,
      stat: 'Schema Validated',
      statLabel: 'Rigorous JSON Audit',
    },
    {
      icon: Lock,
      title: t.detailedFeatures.feat4Title,
      desc: t.detailedFeatures.feat4Desc,
      stat: 'Private Vault',
      statLabel: 'Encrypted Document Store',
    },
  ];

  return (
    <section className="py-20 sm:py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3 mb-16">
          <span className="px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-lavender text-primaryPurple border border-brand-200">
            {t.detailedFeatures.badge}
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-darkText tracking-tight">
            {t.detailedFeatures.title}
          </h2>
          <p className="text-base sm:text-lg text-slate-600 font-normal">
            {t.detailedFeatures.subtitle}
          </p>
        </div>

        {/* 2x2 Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {details.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={idx}
                className="bg-[#FAFAFE] rounded-3xl p-8 border border-surface-border hover:border-brand-300 shadow-soft-sm hover:shadow-soft-lg transition-all duration-300 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-14 h-14 rounded-2xl bg-lavender text-primaryPurple flex items-center justify-center shadow-soft-sm">
                      <Icon className="w-7 h-7" />
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold text-primaryPurple block">
                        {item.stat}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {item.statLabel}
                      </span>
                    </div>
                  </div>

                  <h3 className="text-xl font-bold text-darkText mb-3">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.desc}
                  </p>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-200/70 flex items-center gap-2 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Integrated in Student Mode</span>
                </div>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
};
