"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateCode = generateCode;
exports.logConsultancyActivity = logConsultancyActivity;
exports.ensureConsultancyServicesSeeded = ensureConsultancyServicesSeeded;
const prisma_js_1 = require("../config/prisma.js");
function generateCode(prefix) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${y}${m}${d}-${rand}`;
}
async function logConsultancyActivity(params) {
    try {
        await prisma_js_1.prisma.consultancyActivityLog.create({
            data: {
                entityType: params.entityType,
                entityId: params.entityId,
                action: params.action,
                actorId: params.actorId || null,
                detail: params.detail || null,
            },
        });
    }
    catch {
        // Non-fatal audit log failure
    }
}
const DEFAULT_SERVICES = [
    {
        slug: 'news-media-startup-consultancy',
        categoryCode: 'STARTUP',
        title: 'News Media Startup Consultancy',
        titleGu: 'ન્યૂઝ મીડિયા સ્ટાર્ટઅપ કન્સલ્ટન્સી',
        shortDesc: 'End-to-end business planning, brand identity, editorial structure, newsroom setup, and launch roadmap for new news ventures.',
        shortDescGu: 'નવા ન્યૂઝ પોર્ટલ, અખબાર કે ચેનલ માટે બિઝનેસ પ્લાનિંગ, બ્રાન્ડ ઓળખ, એડિટોરિયલ સ્ટ્રક્ચર અને લોન્ચ રોડમેપ.',
        deliverables: [
            'Business and publication planning',
            'Brand naming and identity',
            'Editorial structure & newsroom planning',
            'Launch roadmap & monetization model',
        ],
        sortOrder: 1,
    },
    {
        slug: 'prgi-registration-assistance',
        categoryCode: 'PRGI',
        title: 'PRGI Registration Assistance',
        titleGu: 'PRGI રજિસ્ટ્રેશન સહાય',
        shortDesc: 'Independent documentation guidance for qualifying newspapers and periodicals on the Press Sewa Portal (prgi.gov.in).',
        shortDescGu: 'યોગ્ય અખબારો અને સામયિકો માટે Press Sewa Portal પર ટાઇટલ અને રજિસ્ટ્રેશન દસ્તાવેજ માર્ગદર્શન.',
        deliverables: [
            'Proposed title preparation & verification guidance',
            'Owner / Publisher / Printer documentation checklist',
            'Press Sewa Portal application & clarification support',
            'Application progress tracking (Independent consultancy)',
        ],
        sortOrder: 2,
    },
    {
        slug: 'digital-news-platform-development',
        categoryCode: 'DIGITAL',
        title: 'Digital News Platform Development',
        titleGu: 'ડિજિટલ ન્યૂઝ પ્લેટફોર્મ ડેવલપમેન્ટ',
        shortDesc: 'Custom news website, Android & iOS mobile apps, admin CMS, domain, SSL, hosting, and SEO analytics integration.',
        shortDescGu: 'ન્યૂઝ વેબસાઇટ, Android અને iOS મોબાઇલ એપ, એડમિન CMS, ડોમેન, SSL, હોસ્ટિંગ અને SEO સેટઅપ.',
        deliverables: [
            'Responsive Gujarati/multilingual news website',
            'Android & iOS mobile applications',
            'Admin CMS dashboard & reporter portal',
            'Hosting, domain, SSL, business email & SEO',
        ],
        sortOrder: 3,
    },
    {
        slug: 'news-channel-and-studio-setup',
        categoryCode: 'STUDIO',
        title: 'News Channel & Studio Setup',
        titleGu: 'ન્યૂઝ ચેનલ અને સ્ટુડિયો સેટઅપ',
        shortDesc: 'Complete studio planning, camera, lighting, audio consultation, live streaming, YouTube setup, and broadcast ticker graphics.',
        shortDescGu: 'સ્ટુડિયો પ્લાનિંગ, કેમેરા-લાઇટિંગ-માઇક સલાહ, લાઇવ સ્ટ્રીમિંગ, YouTube ચેનલ અને ન્યૂઝ ગ્રાફિક્સ.',
        deliverables: [
            'Studio layout & acoustic planning',
            'Camera, lighting & microphone consultation',
            'Live streaming & YouTube channel setup',
            'Broadcast news graphics & lower-third ticker systems',
        ],
        sortOrder: 4,
    },
    {
        slug: 'newsroom-technology-and-training',
        categoryCode: 'TRAINING',
        title: 'Newsroom Technology & Training',
        titleGu: 'ન્યૂઝરૂમ ટેકનોલોજી અને તાલીમ',
        shortDesc: 'Practical training for reporters and editors on CMS publishing, video editing, social media operations, and digital security.',
        shortDescGu: 'રિપોર્ટર્સ અને સંપાદકો માટે ન્યૂઝ પબ્લિશિંગ, વિડિયો એડિટિંગ, સોશિયલ મીડિયા અને ડિજિટલ સુરક્ષા તાલીમ.',
        deliverables: [
            'Reporter onboarding & editorial workflow',
            'News publishing & fact-checking training',
            'Video editing & social media operations',
            'Digital security & account protection training',
        ],
        sortOrder: 5,
    },
    {
        slug: 'ongoing-technical-support',
        categoryCode: 'SUPPORT',
        title: 'Ongoing Technical Support',
        titleGu: 'સતત ટેકનિકલ સપોર્ટ અને મેઇન્ટેનન્સ',
        shortDesc: 'Dedicated website & mobile app maintenance, server management, automated backups, security, and performance optimization.',
        shortDescGu: 'વેબસાઇટ અને એપ મેઇન્ટેનન્સ, સર્વર મેનેજમેન્ટ, બેકઅપ, સુરક્ષા અને સ્પીડ ઓપ્ટિમાઇઝેશન.',
        deliverables: [
            'Website & mobile app maintenance',
            'Server management & uptime monitoring',
            'Automated backup & security hardening',
            'CMS support & performance optimization',
        ],
        sortOrder: 6,
    },
];
async function ensureConsultancyServicesSeeded() {
    const count = await prisma_js_1.prisma.consultancyService.count();
    if (count > 0)
        return;
    for (const svc of DEFAULT_SERVICES) {
        await prisma_js_1.prisma.consultancyService.upsert({
            where: { slug: svc.slug },
            update: {},
            create: svc,
        });
    }
}
