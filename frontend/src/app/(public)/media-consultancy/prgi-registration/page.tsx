'use client';

import React from 'react';
import { ExternalLink, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { ServiceDetailTemplate } from '../../../../components/consultancy/ServiceDetailTemplate';
import { CONSULTANCY_SERVICES } from '../../../../components/consultancy/consultancyData';

export default function PrgiRegistrationPage() {
  const svc = CONSULTANCY_SERVICES.find((s) => s.categoryCode === 'PRGI')!;

  return (
    <ServiceDetailTemplate
      badge="PRGI & PRESS SEWA GUIDANCE"
      title={svc.title}
      titleGu={svc.titleGu}
      subtitle="યોગ્ય અખબારો (Newspapers) અને સામયિકો (Periodicals) માટે Press Registrar General of India (PRGI) અને Press Sewa Portal પ્રક્રિયામાં સ્વતંત્ર દસ્તાવેજ સહાય."
      deliverables={svc.deliverables}
      deliverablesGu={svc.deliverablesGu}
      defaultServiceName="PRGI Registration Assistance"
      extraSection={
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[#171F50] flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#ED1C2E]" />
            <span>PRGI Compliance &amp; Press Sewa Portal નિયમો</span>
          </h2>
          <ul className="space-y-2.5 text-xs md:text-sm text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#202A72] shrink-0 mt-0.5" />
              <span>PRGI રજિસ્ટ્રેશન માત્ર લાયક પ્રિન્ટ અખબારો અને સામયિકોને લાગુ પડે છે — દરેક ડિજિટલ-ઓન્લી ન્યૂઝ ચેનલ માટે નહીં.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#202A72] shrink-0 mt-0.5" />
              <span>માલિક (Owner), પ્રકાશક (Publisher) અને પ્રિન્ટર (Printer) ની જવાબદારીઓ અલગ-અલગ હોઈ શકે છે.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#202A72] shrink-0 mt-0.5" />
              <span>અમે ટાઇટલ મંજૂરીની ગેરંટી આપતા નથી; અંતિમ નિર્ણય સત્તાવાર PRGI ઓથોરિટી દ્વારા જ લેવામાં આવે છે.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#202A72] shrink-0 mt-0.5" />
              <span>કન્સલ્ટન્સી ચાર્જ અને સરકારી ફી અલગ છે. અમે ક્યારેય ક્લાયન્ટના પોર્ટલ પાસવર્ડ સ્ટોર કરતા નથી.</span>
            </li>
          </ul>
          <a
            href="https://prgi.gov.in/en/guidelines/title-registration"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#ED1C2E] hover:underline"
          >
            <span>Official PRGI Title Registration Guidelines (prgi.gov.in)</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      }
    />
  );
}
