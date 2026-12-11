'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Briefcase,
  FileCheck2,
  Globe,
  Tv,
  GraduationCap,
  Wrench,
  ArrowRight,
  CheckCircle2,
  Phone,
  MessageCircle,
  ShieldAlert,
  ChevronDown,
  Layers,
  Award,
  ExternalLink,
} from 'lucide-react';
import {
  CONSULTANCY_SERVICES,
  CONSULTANCY_FAQS,
  PRGI_DISCLAIMER_TEXT,
} from '../../../components/consultancy/consultancyData';
import { ConsultancyEnquiryForm } from '../../../components/consultancy/ConsultancyEnquiryForm';

const ICON_MAP: Record<string, any> = {
  STARTUP: Briefcase,
  PRGI: FileCheck2,
  DIGITAL: Globe,
  STUDIO: Tv,
  TRAINING: GraduationCap,
  SUPPORT: Wrench,
};

const CARD_ACCENTS: Record<string, { bar: string; iconBg: string; iconText: string }> = {
  STARTUP: { bar: 'from-[#171F50] to-[#2563EB]', iconBg: 'bg-blue-50', iconText: 'text-[#171F50]' },
  PRGI: { bar: 'from-[#ED1C2E] to-[#F97316]', iconBg: 'bg-red-50', iconText: 'text-[#ED1C2E]' },
  DIGITAL: { bar: 'from-[#0284C7] to-[#202A72]', iconBg: 'bg-sky-50', iconText: 'text-sky-700' },
  STUDIO: { bar: 'from-[#DC2626] to-[#991B1B]', iconBg: 'bg-rose-50', iconText: 'text-rose-700' },
  TRAINING: { bar: 'from-[#0F766E] to-[#059669]', iconBg: 'bg-teal-50', iconText: 'text-teal-700' },
  SUPPORT: { bar: 'from-[#4338CA] to-[#171F50]', iconBg: 'bg-indigo-50', iconText: 'text-indigo-700' },
};

export default function MediaConsultancyLandingPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="font-gujarati pb-16 bg-[#F8FAFC]">
      {/* 1. CLEAN LIGHT HERO WITH OFFICIAL MEDIA CONSULTANCY BANNER */}
      <section className="relative overflow-hidden bg-gradient-to-b from-white via-[#F4F8FF] to-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 py-10 md:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#171F50]/5 border border-[#171F50]/15 text-xs font-extrabold text-[#171F50]">
              <Briefcase className="w-3.5 h-3.5 text-[#ED1C2E]" />
              <span>BN Media Consultancy • Independent Media &amp; Tech Partner</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-[#171F50] leading-tight">
              તમારું ન્યૂઝ મીડિયા શરૂ કરવાનું સપનું,{' '}
              <span className="text-[#ED1C2E]">હવે સાકાર કરો.</span>
            </h1>

            <p className="text-sm sm:text-base font-extrabold text-[#202A72] tracking-wide">
              &ldquo;From Media Idea to Registered News Publication.&rdquo;
            </p>

            <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
              તમારી પોતાની ન્યૂઝ ચેનલ, ન્યૂઝ પોર્ટલ અથવા અખબાર શરૂ કરવા માટે એક જ સ્થળે સંપૂર્ણ માર્ગદર્શન અને ટેકનિકલ સહાય.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#consultation-form"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#ED1C2E] hover:bg-red-700 text-white font-extrabold text-sm shadow-sm transition-colors"
              >
                <span>Book a Free Initial Consultation</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <Link
                href="/media-consultancy/services"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-[#171F50] font-bold text-sm transition-colors"
              >
                <span>Explore Our Services</span>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-md bg-white aspect-[16/9] flex items-center justify-center">
              <img
                src="/banners/media_consultancy_banner.jpg"
                alt="BN Media Consultancy — Newspaper, Digital Portal, YouTube & Studio Setup"
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 space-y-14 mt-12">
        {/* 2. UPGRADED PREMIUM SERVICE CATEGORY CARDS */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-xs font-extrabold text-[#ED1C2E] uppercase tracking-wider">OUR SERVICES</span>
              <h2 className="text-2xl md:text-3xl font-black text-[#171F50]">અમારી કન્સલ્ટન્સી સેવાઓ</h2>
            </div>
            <Link
              href="/media-consultancy/services"
              className="text-xs font-extrabold text-[#202A72] hover:text-[#ED1C2E] inline-flex items-center gap-1 bg-white px-3.5 py-2 rounded-lg border border-slate-200 shadow-2xs"
            >
              <span>તમામ સેવાઓ જુઓ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CONSULTANCY_SERVICES.map((svc, idx) => {
              const Icon = ICON_MAP[svc.categoryCode] || Briefcase;
              const accent = CARD_ACCENTS[svc.categoryCode] || CARD_ACCENTS.STARTUP;
              return (
                <Link
                  key={svc.slug}
                  href={svc.route}
                  className="group bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
                >
                  <div className={`h-1.5 w-full bg-gradient-to-r ${accent.bar}`} />
                  <div className="p-6 space-y-4 flex-1">
                    <div className="flex items-center justify-between">
                      <div className={`w-12 h-12 rounded-xl ${accent.iconBg} ${accent.iconText} flex items-center justify-center shadow-2xs`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-lg font-black text-slate-200 group-hover:text-slate-300 transition-colors">
                        0{idx + 1}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-extrabold text-[#171F50] group-hover:text-[#ED1C2E] transition-colors">
                        {svc.titleGu}
                      </h3>
                      <p className="text-[11px] font-bold text-slate-400 mt-0.5">{svc.title}</p>
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed">{svc.shortDescGu}</p>

                    <ul className="space-y-1.5 pt-2 border-t border-slate-100">
                      {svc.deliverablesGu.slice(0, 3).map((d, dIdx) => (
                        <li key={dIdx} className="flex items-start gap-2 text-[11.5px] text-slate-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#ED1C2E] shrink-0 mt-0.5" />
                          <span className="line-clamp-1">{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="px-6 py-3.5 bg-slate-50 group-hover:bg-[#171F50] transition-colors flex items-center justify-between text-xs font-extrabold text-[#171F50] group-hover:text-white">
                    <span>વિગતવાર જાણો</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 3. VISUAL NEWSROOM & STUDIO SHOWCASE (Clean aspect-video framing, no distortion) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col">
            <div className="aspect-video w-full overflow-hidden bg-slate-900">
              <img
                src="/images/about/studio_newsroom.jpg"
                alt="BN News Studio Newsroom"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="p-6 space-y-3 flex-1">
              <h2 className="text-lg font-black text-[#171F50] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#ED1C2E]" />
                <span>Why Choose BN Media Consultancy?</span>
              </h2>
              <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#ED1C2E] shrink-0 mt-0.5" />
                  <span>વાસ્તવિક ગુજરાતી ડિજિટલ ન્યૂઝરૂમ અને ટેકનોલોજી ચલાવવાનો પ્રત્યક્ષ અનુભવ.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#ED1C2E] shrink-0 mt-0.5" />
                  <span>કન્સલ્ટન્સી ચાર્જ અને સરકારી ફી વચ્ચે સંપૂર્ણ પારદર્શિતા.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#ED1C2E] shrink-0 mt-0.5" />
                  <span>વેબસાઇટ, મોબાઇલ એપ, CMS, સ્ટુડિયો અને ટ્રેનિંગ — એક જ ટીમ.</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs flex flex-col justify-between">
            <div className="aspect-[16/7] w-full overflow-hidden bg-slate-900">
              <img
                src="/images/about/studio_camera.jpg"
                alt="Broadcast Camera & Studio Setup"
                className="w-full h-full object-cover object-center"
              />
            </div>
            <div className="p-6 space-y-4">
              <h2 className="text-lg font-black text-[#171F50] flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#202A72]" />
                <span>How Our Process Works</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  { step: '01', t: 'પ્રારંભિક કન્સલ્ટેશન', d: 'તમારા મીડિયા વિઝન, બજેટ અને ફોર્મેટની ચર્ચા.' },
                  { step: '02', t: 'દસ્તાવેજ અને આયોજન', d: 'PRGI ચેકલિસ્ટ અથવા ડિજિટલ આર્કિટેક્ચર પ્લાન.' },
                  { step: '03', t: 'ડેવલપમેન્ટ અને સેટઅપ', d: 'વેબસાઇટ, એપ, CMS, સ્ટુડિયો અને ગ્રાફિક્સ નિર્માણ.' },
                  { step: '04', t: 'ટ્રેનિંગ અને લોન્ચ', d: 'ન્યૂઝરૂમ ટીમ તાલીમ અને સતત ટેકનિકલ સપોર્ટ.' },
                ].map((p) => (
                  <div key={p.step} className="bg-slate-50 rounded-xl p-3.5 border border-slate-200/80 space-y-1">
                    <span className="text-[#ED1C2E] font-black text-[11px]">STEP {p.step}</span>
                    <h4 className="font-extrabold text-sm text-[#171F50]">{p.t}</h4>
                    <p className="text-slate-600 leading-relaxed">{p.d}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 4. PORTFOLIO SHOWCASE (Authentic BN News Gujarati Platform Only) */}
        <section className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-[#171F50]">અમારું ટેકનોલોજી પોર્ટફોલિયો (Flagship Platform)</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                BN News Gujarati એ અમારી પોતાની ઇન-હાઉસ ન્યૂઝ ટેકનોલોજી અને ન્યૂઝરૂમ સિસ્ટમનું જીવંત ઉદાહરણ છે.
              </p>
            </div>
            <Link
              href="/media-consultancy/portfolio"
              className="text-xs font-extrabold text-[#ED1C2E] hover:underline"
            >
              સંપૂર્ણ પોર્ટફોલિયો જુઓ →
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5">
              <span className="font-black text-[#ED1C2E]">WEB PORTAL &amp; CMS</span>
              <h4 className="font-extrabold text-sm text-[#171F50]">BN News Gujarati Digital Portal</h4>
              <p className="text-slate-600">Next.js SSR વેબસાઇટ, RSS ઓટોમેશન, ઈ-પેપર, બ્રેકિંગ ટિકર અને એડ મેનેજમેન્ટ.</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5">
              <span className="font-black text-[#202A72]">MOBILE APPS</span>
              <h4 className="font-extrabold text-sm text-[#171F50]">Android &amp; iOS News App</h4>
              <p className="text-slate-600">React Native મોબાઇલ એપ, રીલ્સ, YouTube વિડિયો ફીડ અને પુશ નોટિફિકેશન.</p>
            </div>
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5">
              <span className="font-black text-emerald-700">NEWSROOM WORKFLOW</span>
              <h4 className="font-extrabold text-sm text-[#171F50]">Multi-Role Editorial System</h4>
              <p className="text-slate-600">રિપોર્ટર, એડિટર, એડ મેનેજર અને સુપર એડમિન માટે RBAC વર્કફ્લો.</p>
            </div>
          </div>
        </section>

        {/* 5. FAQs */}
        <section className="space-y-4">
          <h2 className="text-xl font-black text-[#171F50]">વારંવાર પૂછાતા પ્રશ્નો (FAQs)</h2>
          <div className="space-y-2.5">
            {CONSULTANCY_FAQS.map((f, idx) => (
              <div key={idx} className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-3.5 text-left flex items-center justify-between gap-4 font-extrabold text-sm text-[#171F50]"
                >
                  <span>{f.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 shrink-0 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-xs md:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3">
                    {f.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 6. CONSULTATION ENQUIRY FORM */}
        <section id="consultation-form">
          <ConsultancyEnquiryForm />
        </section>

        {/* 7. DIRECT CONTACT & WHATSAPP CTA */}
        <section className="bg-[#0F1B4C] text-white rounded-2xl p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="space-y-1 text-center md:text-left">
            <h3 className="text-lg font-extrabold">શું તમે તમારો મીડિયા પ્રોજેક્ટ શરૂ કરવા તૈયાર છો?</h3>
            <p className="text-xs text-gray-300">ફોન અથવા WhatsApp દ્વારા અમારી કન્સલ્ટન્સી ટીમ સાથે વાત કરો.</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="tel:+919099676267"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-[#171F50] font-extrabold text-xs"
            >
              <Phone className="w-4 h-4" />
              <span>+91 90996 76267</span>
            </a>
            <a
              href="https://wa.me/919099676267"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp પર વાત કરો</span>
            </a>
          </div>
        </section>

        {/* 8. PRGI & INDEPENDENT CONSULTANCY DISCLAIMER (At End of Page, Distinct Style & Animation) */}
        <section className="group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B143B] via-[#132259] to-[#0F172A] text-white p-6 md:p-8 border border-amber-400/30 hover:border-amber-400/70 shadow-lg transition-all duration-500">
          <div className="absolute -right-12 -top-12 w-40 h-40 rounded-full bg-amber-400/10 blur-2xl group-hover:bg-amber-400/20 transition-all duration-500 pointer-events-none" />
          <div className="relative z-10 flex flex-col md:flex-row items-start gap-5">
            <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center shrink-0 animate-pulse">
              <ShieldAlert className="w-6 h-6 text-amber-300" />
            </div>
            <div className="space-y-2.5 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-black uppercase tracking-wider">
                  LEGAL &amp; COMPLIANCE NOTICE
                </span>
                <h4 className="font-extrabold text-sm md:text-base text-white">
                  મહત્વપૂર્ણ સ્પષ્ટતા (PRGI &amp; Independent Consultancy Disclaimer)
                </h4>
              </div>
              <p className="text-xs md:text-[13px] text-gray-200 leading-relaxed">
                {PRGI_DISCLAIMER_TEXT}
              </p>
              <div className="pt-1">
                <a
                  href="https://prgi.gov.in/en/guidelines/title-registration"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-[#ED1C2E] border border-white/20 hover:border-[#ED1C2E] text-xs font-extrabold text-amber-300 hover:text-white transition-all duration-300 group/btn"
                >
                  <span>સત્તાવાર PRGI Title Registration Guidelines (prgi.gov.in)</span>
                  <ExternalLink className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
