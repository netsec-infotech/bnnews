'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { CONSULTANCY_SERVICES, PRGI_DISCLAIMER_TEXT } from '../../../../components/consultancy/consultancyData';
import { ConsultancyEnquiryForm } from '../../../../components/consultancy/ConsultancyEnquiryForm';

export default function MediaConsultancyServicesPage() {
  return (
    <div className="font-gujarati pb-16 bg-[#F8FAFC]">
      {/* Full-Width Official Our Services Banner */}
      <section className="w-full bg-[#0F1B4C] border-b-4 border-[#ED1C2E] overflow-hidden">
        <div className="max-w-7xl mx-auto">
          <img
            src="/banners/our_services_banner.jpg"
            alt="અમારી સેવાઓ - Our Services - BN News Gujarati"
            className="w-full max-h-[260px] object-cover object-center"
          />
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-10 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {CONSULTANCY_SERVICES.map((svc, idx) => (
            <div
              key={svc.slug}
              id={svc.categoryCode.toLowerCase()}
              className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-[#171F50] via-[#202A72] to-[#ED1C2E]" />
              <div className="p-6 space-y-4 flex-1">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#ED1C2E]/10 text-[#ED1C2E] text-[11px] font-black">
                    {svc.categoryCode}
                  </span>
                  <span className="text-xs font-black text-slate-300">0{idx + 1}</span>
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#171F50]">{svc.titleGu}</h2>
                  <p className="text-xs font-semibold text-slate-400">{svc.title}</p>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{svc.shortDescGu}</p>
                <ul className="space-y-1.5 pt-1">
                  {svc.deliverablesGu.map((d, dIdx) => (
                    <li key={dIdx} className="flex items-start gap-2 text-xs text-slate-700 font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#ED1C2E] shrink-0 mt-0.5" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100">
                <Link
                  href={svc.route}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#202A72] hover:text-[#ED1C2E]"
                >
                  <span>વધુ વિગતો જુઓ</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>

        <ConsultancyEnquiryForm />

        <div className="bg-gradient-to-r from-[#0F1B4C] to-[#1E293B] text-white rounded-2xl p-5 border border-amber-400/30 text-xs leading-relaxed text-gray-200">
          <strong className="text-amber-300 block mb-1">PRGI &amp; Independent Consultancy Disclaimer</strong>
          {PRGI_DISCLAIMER_TEXT}
        </div>
      </div>
    </div>
  );
}
