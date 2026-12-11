'use client';

import React from 'react';
import { Phone, Mail, MessageCircle, MapPin } from 'lucide-react';
import { ConsultancyEnquiryForm } from '../../../../components/consultancy/ConsultancyEnquiryForm';

export default function ConsultancyContactPage() {
  return (
    <div className="font-gujarati pb-16">
      <section className="bg-[#0F1B4C] text-white py-12 border-b-4 border-[#ED1C2E]">
        <div className="max-w-6xl mx-auto px-4 space-y-2">
          <span className="text-xs font-extrabold text-[#FFD600]">CONTACT BN MEDIA CONSULTANCY</span>
          <h1 className="text-2xl md:text-4xl font-black">કન્સલ્ટન્સી સંપર્ક અને પૂછપરછ</h1>
          <p className="text-xs md:text-sm text-gray-300">
            તમારા ન્યૂઝ પોર્ટલ, અખબાર અથવા સ્ટુડિયો પ્રોજેક્ટ માટે સીધો સંપર્ક કરો.
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-[#171F50]">સીધો સંપર્ક</h2>
            <a href="tel:+919099676267" className="flex items-center gap-3 text-sm font-bold text-slate-700 hover:text-[#ED1C2E]">
              <Phone className="w-4 h-4 text-[#ED1C2E]" />
              <span>+91 90996 76267</span>
            </a>
            <a href="mailto:editor@bnnewsgujarati.com" className="flex items-center gap-3 text-sm font-bold text-slate-700 hover:text-[#ED1C2E] break-all">
              <Mail className="w-4 h-4 text-[#ED1C2E]" />
              <span>editor@bnnewsgujarati.com</span>
            </a>
            <a
              href="https://wa.me/919099676267"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 text-sm font-bold text-emerald-700 hover:underline"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>WhatsApp પર મેસેજ કરો</span>
            </a>
            <div className="flex items-start gap-3 text-xs text-slate-600 pt-2 border-t border-slate-100">
              <MapPin className="w-4 h-4 text-[#202A72] shrink-0 mt-0.5" />
              <span>2nd Floor, Office No 207/1, Akshar Plaza Complex Padra, Padra, Gujarat 391440</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8">
          <ConsultancyEnquiryForm />
        </div>
      </div>
    </div>
  );
}
