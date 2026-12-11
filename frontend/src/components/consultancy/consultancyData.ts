export interface ConsultancyServiceDef {
  slug: string;
  route: string;
  categoryCode: 'STARTUP' | 'PRGI' | 'DIGITAL' | 'STUDIO' | 'TRAINING' | 'SUPPORT';
  title: string;
  titleGu: string;
  shortDesc: string;
  shortDescGu: string;
  deliverables: string[];
  deliverablesGu: string[];
  highlights: string[];
}

export const CONSULTANCY_SERVICES: ConsultancyServiceDef[] = [
  {
    slug: 'news-media-startup-consultancy',
    route: '/media-consultancy/services',
    categoryCode: 'STARTUP',
    title: 'News Media Startup Consultancy',
    titleGu: 'ન્યૂઝ મીડિયા સ્ટાર્ટઅપ કન્સલ્ટન્સી',
    shortDesc: 'End-to-end publication planning, brand identity, editorial structure, newsroom setup, and launch roadmap.',
    shortDescGu: 'નવું અખબાર, ડિજિટલ પોર્ટલ કે ન્યૂઝ ચેનલ શરૂ કરવા માટે બિઝનેસ પ્લાનિંગ, બ્રાન્ડ ઓળખ અને લોન્ચ રોડમેપ.',
    deliverables: [
      'Business and publication planning',
      'Brand naming and identity',
      'Editorial structure & newsroom hierarchy',
      'Newsroom workflow planning',
      'Phased launch roadmap',
    ],
    deliverablesGu: [
      'બિઝનેસ અને પ્રકાશન પ્લાનિંગ',
      'બ્રાન્ડ નામ અને વિઝ્યુઅલ ઓળખ',
      'એડિટોરિયલ સ્ટ્રક્ચર અને ન્યૂઝરૂમ આયોજન',
      'તબક્કાવાર લોન્ચ રોડમેપ',
    ],
    highlights: ['Digital Portals', 'Print Newspapers', 'Regional Networks'],
  },
  {
    slug: 'prgi-registration-assistance',
    route: '/media-consultancy/prgi-registration',
    categoryCode: 'PRGI',
    title: 'PRGI Registration Assistance',
    titleGu: 'PRGI રજિસ્ટ્રેશન સહાય',
    shortDesc: 'Independent documentation and Press Sewa Portal guidance for qualifying newspapers and periodicals.',
    shortDescGu: 'યોગ્ય અખબારો અને સામયિકો માટે Press Sewa Portal પર ટાઇટલ અને રજિસ્ટ્રેશન દસ્તાવેજ માર્ગદર્શન.',
    deliverables: [
      'Proposed title preparation & conflict-check guidance',
      'Title verification guidance as per PRGI norms',
      'Owner / applicant documentation checklist',
      'Publisher & printer coordination checklist',
      'Press Sewa Portal application guidance & clarification support',
    ],
    deliverablesGu: [
      'સૂચિત ટાઇટલ તૈયારી અને વેરિફિકેશન માર્ગદર્શન',
      'માલિક / અરજદાર દસ્તાવેજ ચેકલિસ્ટ',
      'પ્રકાશક (Publisher) અને પ્રિન્ટર સંકલન',
      'Press Sewa Portal અરજી અને ક્લેરિફિકેશન સપોર્ટ',
    ],
    highlights: ['Press Sewa Guidance', 'Owner / Publisher / Printer', 'Independent Advisory'],
  },
  {
    slug: 'digital-news-platform-development',
    route: '/media-consultancy/digital-news-platform',
    categoryCode: 'DIGITAL',
    title: 'Digital News Platform Development',
    titleGu: 'ડિજિટલ ન્યૂઝ પ્લેટફોર્મ ડેવલપમેન્ટ',
    shortDesc: 'Custom news website, Android & iOS mobile apps, admin CMS, hosting, SSL, and SEO analytics.',
    shortDescGu: 'કસ્ટમ ન્યૂઝ વેબસાઇટ, Android અને iOS મોબાઇલ એપ, એડમિન CMS, હોસ્ટિંગ, SSL અને SEO સેટઅપ.',
    deliverables: [
      'High-speed Gujarati / multilingual news website',
      'Android & iOS mobile applications (React Native / Expo)',
      'Role-based Admin Dashboard & Reporter CMS',
      'Cloud hosting, domain, SSL & business email setup',
      'SEO, Google Analytics & ad-slot management',
    ],
    deliverablesGu: [
      'ઝડપી ગુજરાતી / બહુભાષી ન્યૂઝ વેબસાઇટ',
      'Android અને iOS મોબાઇલ એપ્લિકેશન',
      'એડમિન ડેશબોર્ડ અને CMS',
      'હોસ્ટિંગ, ડોમેન, SSL, બિઝનેસ ઈમેલ અને SEO',
    ],
    highlights: ['Next.js Web', 'Android & iOS App', 'Custom CMS'],
  },
  {
    slug: 'news-channel-and-studio-setup',
    route: '/media-consultancy/studio-setup',
    categoryCode: 'STUDIO',
    title: 'News Channel & Studio Setup',
    titleGu: 'ન્યૂઝ ચેનલ અને સ્ટુડિયો સેટઅપ',
    shortDesc: 'Studio planning, camera/lighting/audio consultation, live streaming, YouTube setup, and broadcast graphics.',
    shortDescGu: 'સ્ટુડિયો પ્લાનિંગ, કેમેરા-લાઇટિંગ-માઇક સલાહ, લાઇવ સ્ટ્રીમિંગ, YouTube ચેનલ અને ટિકર ગ્રાફિક્સ.',
    deliverables: [
      'Studio space & acoustic layout planning',
      'Camera, lighting & microphone hardware consultation',
      'OBS / RTMP live streaming workflow',
      'YouTube news channel branding & monetization readiness',
      'Lower-third ticker & breaking news graphics templates',
    ],
    deliverablesGu: [
      'સ્ટુડિયો લેઆઉટ અને એકોસ્ટિક પ્લાનિંગ',
      'કેમેરા, લાઇટિંગ અને માઇક્રોફોન સલાહ',
      'લાઇવ સ્ટ્રીમિંગ અને YouTube ચેનલ સેટઅપ',
      'ન્યૂઝ ગ્રાફિક્સ અને બ્રેકિંગ ટિકર સિસ્ટમ',
    ],
    highlights: ['Studio Design', 'Live Streaming', 'Broadcast Graphics'],
  },
  {
    slug: 'newsroom-technology-and-training',
    route: '/media-consultancy/training',
    categoryCode: 'TRAINING',
    title: 'Newsroom Technology & Training',
    titleGu: 'ન્યૂઝરૂમ ટેકનોલોજી અને તાલીમ',
    shortDesc: 'Hands-on training for reporters, editors, video editors, social media teams, and digital security.',
    shortDescGu: 'રિપોર્ટર્સ, સંપાદકો અને સોશિયલ મીડિયા ટીમ માટે પબ્લિશિંગ, વિડિયો એડિટિંગ અને ડિજિટલ સુરક્ષા તાલીમ.',
    deliverables: [
      'Reporter onboarding & field filing workflow',
      'CMS news publishing & verification standards',
      'Short-form video & Reels editing workflow',
      'Social media distribution & audience growth',
      'Digital security, 2FA & account hygiene training',
    ],
    deliverablesGu: [
      'રિપોર્ટર ઓનબોર્ડિંગ અને ન્યૂઝ પબ્લિશિંગ વર્કફ્લો',
      'વિડિયો એડિટિંગ અને રીલ્સ ઓપરેશન્સ',
      'સોશિયલ મીડિયા મેનેજમેન્ટ',
      'ડિજિટલ સુરક્ષા અને એકાઉન્ટ પ્રોટેક્શન તાલીમ',
    ],
    highlights: ['Reporter Training', 'Video & Reels', 'Digital Security'],
  },
  {
    slug: 'ongoing-technical-support',
    route: '/media-consultancy/services#support',
    categoryCode: 'SUPPORT',
    title: 'Ongoing Technical Support',
    titleGu: 'સતત ટેકનિકલ સપોર્ટ અને મેઇન્ટેનન્સ',
    shortDesc: 'Reliable website & app maintenance, server management, backups, security patches, and speed tuning.',
    shortDescGu: 'વેબસાઇટ અને એપ મેઇન્ટેનન્સ, સર્વર મેનેજમેન્ટ, બેકઅપ, સિક્યોરિટી અને પર્ફોર્મન્સ ઓપ્ટિમાઇઝેશન.',
    deliverables: [
      'Website & mobile app version maintenance',
      'Linux VPS / cloud server management & monitoring',
      'Automated daily database & media backups',
      'CMS troubleshooting & editor support',
      'Core Web Vitals & performance optimization',
    ],
    deliverablesGu: [
      'વેબસાઇટ અને એપ મેઇન્ટેનન્સ',
      'સર્વર મેનેજમેન્ટ અને અપટાઇમ મોનિટરિંગ',
      'ઓટોમેટેડ બેકઅપ અને સિક્યોરિટી અપડેટ્સ',
      'CMS સપોર્ટ અને સ્પીડ ઓપ્ટિમાઇઝેશન',
    ],
    highlights: ['24x7 Monitoring', 'Auto Backups', 'CMS Support'],
  },
];

export const PRGI_DISCLAIMER_TEXT =
  'BN Media Consultancy is an independent media consultancy and technology partner. We are NOT affiliated with, endorsed by, or authorised by the Press Registrar General of India (PRGI) or any government department. PRGI registration applies only to qualifying newspapers and periodicals (not every digital-only news channel). Title approval and final registration decisions rest solely with the official PRGI authority. Consultancy service fees are separate from any statutory government fees. We never collect or store client portal passwords, and we never submit applications or e-sign without explicit client authorisation.';

export const CONSULTANCY_FAQS = [
  {
    q: 'શું દરેક ડિજિટલ ન્યૂઝ પોર્ટલ કે YouTube ચેનલ માટે PRGI રજિસ્ટ્રેશન ફરજિયાત છે?',
    a: 'ના. PRGI (Press Registrar General of India) રજિસ્ટ્રેશન મુખ્યત્વે લાયક અખબારો (Print Newspapers) અને સામયિકો (Periodicals) માટે લાગુ પડે છે. માત્ર ડિજિટલ-ઓન્લી ન્યૂઝ પોર્ટલ કે YouTube ચેનલ માટે PRGI રજિસ્ટ્રેશન લાગુ પડતું નથી. અમે તમારા પ્રોજેક્ટ મુજબ યોગ્ય માર્ગદર્શન આપીએ છીએ.',
  },
  {
    q: 'શું BN Media Consultancy ટાઇટલ મંજૂરીની ગેરંટી આપે છે?',
    a: 'ના. કોઈપણ ખાનગી કન્સલ્ટન્ટ PRGI ટાઇટલ મંજૂરી કે રજિસ્ટ્રેશનની ગેરંટી આપી શકે નહીં. અંતિમ નિર્ણય સત્તાવાર PRGI ઓથોરિટી (prgi.gov.in) દ્વારા જ લેવામાં આવે છે. અમે દસ્તાવેજો અને Press Sewa Portal પ્રક્રિયામાં સચોટ તૈયારી માટે સહાય કરીએ છીએ.',
  },
  {
    q: 'શું મારે મારા Press Sewa Portal ના પાસવર્ડ શેર કરવા પડશે?',
    a: 'બિલકુલ નહીં. અમે ક્યારેય ક્લાયન્ટના પોર્ટલ પાસવર્ડ માંગતા કે સ્ટોર કરતા નથી, અને ક્લાયન્ટની સ્પષ્ટ કાયદેસર સંમતિ વિના કોઈ અરજી કે ઈ-સાઇન કરતા નથી.',
  },
  {
    q: 'વેબસાઇટ અને મોબાઇલ એપ તૈયાર થવામાં કેટલો સમય લાગે છે?',
    a: 'તમારી જરૂરિયાત અને કસ્ટમાઇઝેશન મુજબ ડિજિટલ ન્યૂઝ પોર્ટલ, CMS અને મોબાઇલ એપનો સમયગાળો નક્કી થાય છે. પ્રારંભિક કન્સલ્ટિંગ મીટિંગમાં સ્પષ્ટ ટાઇમલાઇન અને માઇલસ્ટોન આપવામાં આવે છે.',
  },
];
