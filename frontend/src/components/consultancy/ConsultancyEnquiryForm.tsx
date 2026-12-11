'use client';

import React, { useState } from 'react';
import { Send, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import api from '../../lib/api';

const PROJECT_TYPES = [
  { value: 'PRINT_NEWSPAPER', label: 'Print Newspaper (અખબાર)' },
  { value: 'MAGAZINE_PERIODICAL', label: 'Magazine / Periodical (સામયિક)' },
  { value: 'DIGITAL_NEWS_PORTAL', label: 'Digital News Portal (ડિજિટલ પોર્ટલ)' },
  { value: 'YOUTUBE_NEWS_CHANNEL', label: 'YouTube News Channel (YouTube ચેનલ)' },
  { value: 'TELEVISION_NEWS_STUDIO', label: 'Television / News Studio (ન્યૂઝ સ્ટુડિયો)' },
  { value: 'EXISTING_MEDIA_EXPANSION', label: 'Existing Media Business Expansion' },
  { value: 'OTHER', label: 'Other (અન્ય)' },
];

const SERVICE_OPTIONS = [
  'News Media Startup Consultancy',
  'PRGI Registration Assistance',
  'Digital News Platform Development',
  'News Channel & Studio Setup',
  'Newsroom Technology & Training',
  'Ongoing Technical Support',
];

export function ConsultancyEnquiryForm({ defaultService }: { defaultService?: string }) {
  const [fullName, setFullName] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [cityState, setCityState] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('Gujarati');
  const [projectType, setProjectType] = useState('DIGITAL_NEWS_PORTAL');
  const [proposedName, setProposedName] = useState('');
  const [existingStatus, setExistingStatus] = useState('New Idea / Planning');
  const [servicesRequired, setServicesRequired] = useState<string[]>(
    defaultService ? [defaultService] : ['News Media Startup Consultancy']
  );
  const [budgetRange, setBudgetRange] = useState('');
  const [expectedLaunchDate, setExpectedLaunchDate] = useState('');
  const [requirements, setRequirements] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const toggleService = (svc: string) => {
    setServicesRequired((prev) =>
      prev.includes(svc) ? prev.filter((s) => s !== svc) : [...prev, svc]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fullName.trim() || !mobile.trim() || !email.trim() || !cityState.trim()) {
      setError('કૃપા કરીને નામ, મોબાઇલ, ઈમેલ અને શહેર/રાજ્ય ભરો.');
      return;
    }
    if (servicesRequired.length === 0) {
      setError('કૃપા કરીને ઓછામાં ઓછી એક સેવા પસંદ કરો.');
      return;
    }
    if (!consentAccepted) {
      setError('કૃપા કરીને સંપર્ક માટે સંમતિ (Consent) ચેકબોક્સ પસંદ કરો.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/consultancy/enquiries', {
        fullName,
        mobile,
        email,
        cityState,
        preferredLanguage,
        projectType,
        proposedName: proposedName || null,
        existingStatus: existingStatus || null,
        servicesRequired,
        budgetRange: budgetRange || null,
        expectedLaunchDate: expectedLaunchDate || null,
        requirements: requirements || null,
        consentAccepted: true,
      });

      if (res.data?.success) {
        setSubmittedCode(res.data.data?.enquiryCode || 'BNMC-SUBMITTED');
        setFullName('');
        setMobile('');
        setEmail('');
        setCityState('');
        setProposedName('');
        setRequirements('');
        setConsentAccepted(false);
      } else {
        setError(res.data?.message || 'પૂછપરછ સબમિટ કરવામાં ક્ષતિ આવી.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'પૂછપરછ સબમિટ કરવામાં ક્ષતિ આવી.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedCode) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-6 md:p-8 text-center space-y-3">
        <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
        <h3 className="text-lg font-extrabold text-emerald-900">
          તમારી કન્સલ્ટન્સી પૂછપરછ સફળતાપૂર્વક નોંધાઈ ગઈ છે!
        </h3>
        <p className="text-sm text-emerald-800">
          Enquiry Reference ID:{' '}
          <span className="font-mono font-black bg-white px-2.5 py-1 rounded border border-emerald-300">
            {submittedCode}
          </span>
        </p>
        <p className="text-xs text-emerald-700 max-w-md mx-auto">
          BN Media Consultancy ની ટીમ તમારી વિગતોની સમીક્ષા કરીને ટૂંક સમયમાં તમારો સંપર્ક કરશે.
        </p>
        <button
          type="button"
          onClick={() => setSubmittedCode(null)}
          className="mt-2 px-4 py-2 rounded-lg bg-[#171F50] text-white text-xs font-bold hover:bg-[#202A72]"
        >
          નવી પૂછપરછ મોકલો
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-5">
      <div>
        <h3 className="text-xl font-extrabold text-[#171F50]">
          મફત પ્રારંભિક કન્સલ્ટેશન બુક કરો (Book a Free Initial Consultation)
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          તમારા ન્યૂઝ પોર્ટલ, અખબાર અથવા મીડિયા ચેનલના આયોજન માટે વિગતો મોકલો.
        </p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">પૂરું નામ (Full Name) *</label>
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="દા.ત. રાજેશભાઈ પટેલ"
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#202A72] outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">મોબાઇલ નંબર (Mobile) *</label>
          <input
            type="tel"
            required
            value={mobile}
            onChange={(e) => setMobile(e.target.value)}
            placeholder="+91 98XXX XXXXX"
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#202A72] outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">ઈમેલ (Email) *</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#202A72] outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">શહેર અને રાજ્ય (City &amp; State) *</label>
          <input
            type="text"
            required
            value={cityState}
            onChange={(e) => setCityState(e.target.value)}
            placeholder="દા.ત. વડોદરા, ગુજરાત"
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#202A72] outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">પસંદગીની ભાષા (Preferred Language)</label>
          <select
            value={preferredLanguage}
            onChange={(e) => setPreferredLanguage(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="Gujarati">ગુજરાતી (Gujarati)</option>
            <option value="Hindi">હિન્દી (Hindi)</option>
            <option value="English">અંગ્રેજી (English)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">મીડિયા પ્રોજેક્ટનો પ્રકાર *</label>
          <select
            value={projectType}
            onChange={(e) => setProjectType(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
          >
            {PROJECT_TYPES.map((pt) => (
              <option key={pt.value} value={pt.value}>
                {pt.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">સૂચિત પ્રકાશન / ચેનલનું નામ</label>
          <input
            type="text"
            value={proposedName}
            onChange={(e) => setProposedName(e.target.value)}
            placeholder="Proposed Publication / Channel Name"
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#202A72] outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">હાલની સ્થિતિ (Existing Status)</label>
          <select
            value={existingStatus}
            onChange={(e) => setExistingStatus(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="New Idea / Planning">નવો વિચાર / આયોજન (New Idea)</option>
            <option value="Title Verification Stage">ટાઇટલ તબક્કો</option>
            <option value="Already Running Digital">હાલમાં ડિજિટલ ચલાવી રહ્યા છીએ</option>
            <option value="Existing Print Publication">હાલનું પ્રિન્ટ પ્રકાશન</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">અંદાજિત બજેટ (Approximate Budget)</label>
          <select
            value={budgetRange}
            onChange={(e) => setBudgetRange(e.target.value)}
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm bg-white"
          >
            <option value="">પસંદ કરો (Optional)</option>
            <option value="Under ₹25,000">Under ₹25,000</option>
            <option value="₹25,000 – ₹75,000">₹25,000 – ₹75,000</option>
            <option value="₹75,000 – ₹2,00,000">₹75,000 – ₹2,00,000</option>
            <option value="₹2,00,000+">₹2,00,000+</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">અપેક્ષિત લોન્ચ તારીખ (Expected Launch)</label>
          <input
            type="text"
            value={expectedLaunchDate}
            onChange={(e) => setExpectedLaunchDate(e.target.value)}
            placeholder="દા.ત. 1–2 મહિનામાં / March 2027"
            className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#202A72] outline-none"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-2">જરૂરી સેવાઓ (Services Required) *</label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {SERVICE_OPTIONS.map((svc) => {
            const checked = servicesRequired.includes(svc);
            return (
              <button
                key={svc}
                type="button"
                onClick={() => toggleService(svc)}
                className={`text-left px-3 py-2 rounded-lg border text-xs font-bold transition-all ${
                  checked
                    ? 'bg-[#171F50] text-white border-[#171F50]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#202A72]'
                }`}
              >
                {checked ? '✓ ' : '+ '}
                {svc}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-700 mb-1">વધારાની વિગતો (Additional Requirements)</label>
        <textarea
          rows={3}
          value={requirements}
          onChange={(e) => setRequirements(e.target.value)}
          placeholder="તમારી જરૂરિયાત, સ્થળ અથવા પ્રશ્નો વિશે લખો..."
          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 text-sm focus:ring-2 focus:ring-[#202A72] outline-none"
        />
      </div>

      <label className="flex items-start gap-2.5 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
        <input
          type="checkbox"
          checked={consentAccepted}
          onChange={(e) => setConsentAccepted(e.target.checked)}
          className="mt-0.5 w-4 h-4 accent-[#ED1C2E]"
        />
        <span className="text-xs text-slate-700 leading-relaxed">
          હું BN Media Consultancy ને મારી પૂછપરછ સંદર્ભે ફોન, WhatsApp અથવા ઈમેલ દ્વારા સંપર્ક કરવાની સંમતિ આપું છું. (BN Media Consultancy એ સ્વતંત્ર કન્સલ્ટન્સી છે, કોઈ સરકારી વિભાગ નથી.)
        </span>
      </label>

      <button
        type="submit"
        disabled={submitting}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#ED1C2E] hover:bg-red-700 text-white font-extrabold text-sm shadow-sm disabled:opacity-60 transition-colors"
      >
        <Send className="w-4 h-4" />
        <span>{submitting ? 'સબમિટ થઈ રહ્યું છે...' : 'કન્સલ્ટેશન પૂછપરછ મોકલો'}</span>
      </button>

      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 pt-1">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>અમે ક્યારેય પોર્ટલ પાસવર્ડ માંગતા કે સ્ટોર કરતા નથી.</span>
      </div>
    </form>
  );
}
