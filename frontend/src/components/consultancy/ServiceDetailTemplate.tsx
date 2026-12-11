'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Phone, MessageCircle, ShieldAlert } from 'lucide-react';
import { ConsultancyEnquiryForm } from './ConsultancyEnquiryForm';
import { PRGI_DISCLAIMER_TEXT } from './consultancyData';

interface ServiceDetailTemplateProps {
  badge: string;
  title: string;
  titleGu: string;
  subtitle: string;
  deliverables: string[];
  deliverablesGu: string[];
  extraSection?: React.ReactNode;
  defaultServiceName: string;
}

export function ServiceDetailTemplate({
  badge,
  title,
  titleGu,
  subtitle,
  deliverables,
  deliverablesGu,
  extraSection,
  defaultServiceName,
}: ServiceDetailTemplateProps) {
  return (
    <div className="font-gujarati pb-16">
      <section className="bg-gradient-to-br from-[#0F1B4C] via-[#171F50] to-[#1E293B] text-white py-12 border-b-4 border-[#ED1C2E]">
        <div className="max-w-6xl mx-auto px-4 space-y-4">
          <Link
            href="/media-consultancy"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-gray-300 hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>BN Media Consultancy પર પાછા જાઓ</span>
          </Link>
          <div>
            <span className="inline-block px-3 py-1 rounded bg-[#ED1C2E] text-white text-[11px] font-extrabold tracking-wide uppercase">
              {badge}
            </span>
          </div>
          <h1 className="text-2xl md:text-4xl font-black leading-tight">{titleGu}</h1>
          <p className="text-sm md:text-base text-gray-200 font-semibold">{title}</p>
          <p className="text-xs md:text-sm text-gray-300 max-w-3xl leading-relaxed">{subtitle}</p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-10 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-lg font-extrabold text-[#171F50]">મુખ્ય સેવાઓ (Gujarati Scope)</h2>
            <ul className="space-y-2.5">
              {deliverablesGu.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-[#ED1C2E] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-lg font-extrabold text-[#171F50]">Key Deliverables</h2>
            <ul className="space-y-2.5">
              {deliverables.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 font-medium">
                  <CheckCircle2 className="w-4 h-4 text-[#202A72] shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {extraSection}

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-900">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">{PRGI_DISCLAIMER_TEXT}</p>
        </div>

        <ConsultancyEnquiryForm defaultService={defaultServiceName} />

        <div className="bg-[#0F1B4C] text-white rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-extrabold">સીધો સંપર્ક કરવા માંગો છો?</h3>
            <p className="text-xs text-gray-300 mt-0.5">સોમવાર થી શનિવાર, સવારે 10:00 થી સાંજે 07:00</p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="tel:+919099676267"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-white text-[#171F50] font-extrabold text-xs"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>+91 90996 76267</span>
            </a>
            <a
              href="https://wa.me/919099676267"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 text-white font-extrabold text-xs"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
