'use client';

import React from 'react';
import Link from 'next/link';
import { Globe, Smartphone, ShieldCheck, ArrowRight } from 'lucide-react';
import { ConsultancyEnquiryForm } from '../../../../components/consultancy/ConsultancyEnquiryForm';

export default function PortfolioPage() {
  const systems = [
    {
      icon: Globe,
      tag: 'WEB & CMS ARCHITECTURE',
      title: 'BN News Gujarati Web Portal & Admin CMS',
      desc: 'Next.js SSR વેબસાઇટ, બ્રેકિંગ ટિકર, ઈ-પેપર રીડર, RSS ઓટોમેશન અને એડ મેનેજમેન્ટ.',
    },
    {
      icon: Smartphone,
      tag: 'MOBILE APPLICATIONS',
      title: 'BN News Gujarati Android & iOS App',
      desc: 'React Native / Expo મોબાઇલ એપ, રીલ્સ, YouTube વિડિયો ફીડ, બુકમાર્ક્સ અને પુશ નોટિફિકેશન.',
    },
    {
      icon: ShieldCheck,
      tag: 'EDITORIAL RBAC',
      title: 'Role-Based Newsroom & Reporter Workflow',
      desc: 'રિપોર્ટર, સંપાદક, એડ મેનેજર અને સુપર એડમિન માટે સુરક્ષિત મંજૂરી અને ઓડિટ સિસ્ટમ.',
    },
  ];

  return (
    <div className="font-gujarati pb-16">
      <section className="bg-[#0F1B4C] text-white py-12 border-b-4 border-[#ED1C2E]">
        <div className="max-w-6xl mx-auto px-4 space-y-2">
          <span className="text-xs font-extrabold text-[#FFD600]">PORTFOLIO &amp; CAPABILITIES</span>
          <h1 className="text-2xl md:text-4xl font-black">અમારું ટેકનોલોજી પોર્ટફોલિયો</h1>
          <p className="text-xs md:text-sm text-gray-300 max-w-2xl">
            BN News Gujarati પ્લેટફોર્મ અમારી ઇન-હાઉસ મીડિયા ટેકનોલોજી, ન્યૂઝરૂમ વર્કફ્લો અને મોબાઇલ એપ્લિકેશન ક્ષમતાનું જીવંત ઉદાહરણ છે.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-10 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {systems.map((s, idx) => {
            const Icon = s.icon;
            return (
              <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
                <div className="w-10 h-10 rounded-xl bg-[#171F50]/10 text-[#171F50] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] font-black text-[#ED1C2E]">{s.tag}</span>
                <h3 className="text-base font-extrabold text-[#171F50]">{s.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="flex justify-center">
          <Link
            href="/media-consultancy"
            className="inline-flex items-center gap-2 text-xs font-extrabold text-[#202A72] hover:text-[#ED1C2E]"
          >
            <span>BN Media Consultancy મુખ્ય પેજ પર જાઓ</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <ConsultancyEnquiryForm />
      </div>
    </div>
  );
}
