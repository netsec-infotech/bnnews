"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPublicConsultancyServices = getPublicConsultancyServices;
exports.submitConsultancyEnquiry = submitConsultancyEnquiry;
exports.getMyConsultancyEnquiries = getMyConsultancyEnquiries;
exports.getConsultancyOverview = getConsultancyOverview;
exports.getAdminLeads = getAdminLeads;
exports.updateAdminLead = updateAdminLead;
exports.convertLeadToClient = convertLeadToClient;
exports.getAdminClients = getAdminClients;
exports.createAdminClient = createAdminClient;
exports.getClientDocuments = getClientDocuments;
exports.addClientDocument = addClientDocument;
exports.getAdminMeetings = getAdminMeetings;
exports.createAdminMeeting = createAdminMeeting;
exports.updateAdminMeeting = updateAdminMeeting;
exports.getAdminProposals = getAdminProposals;
exports.createAdminProposal = createAdminProposal;
exports.updateAdminProposal = updateAdminProposal;
exports.getAdminServices = getAdminServices;
exports.upsertAdminService = upsertAdminService;
exports.getAdminProjects = getAdminProjects;
exports.createAdminProject = createAdminProject;
exports.updateAdminProject = updateAdminProject;
exports.getAdminPrgiCases = getAdminPrgiCases;
exports.createAdminPrgiCase = createAdminPrgiCase;
exports.updateAdminPrgiCase = updateAdminPrgiCase;
exports.getAdminPaymentsAndInvoices = getAdminPaymentsAndInvoices;
exports.createAdminInvoice = createAdminInvoice;
exports.recordAdminPayment = recordAdminPayment;
exports.getAdminTickets = getAdminTickets;
exports.createAdminTicket = createAdminTicket;
exports.updateAdminTicket = updateAdminTicket;
exports.getConsultancyReports = getConsultancyReports;
exports.exportConsultancyLeadsCsv = exportConsultancyLeadsCsv;
const zod_1 = require("zod");
const prisma_js_1 = require("../config/prisma.js");
const client_1 = require("@prisma/client");
const consultancyService_js_1 = require("../services/consultancyService.js");
const enquirySchema = zod_1.z.object({
    fullName: zod_1.z.string().min(2, 'પૂરું નામ દાખલ કરો').max(120),
    mobile: zod_1.z.string().min(8, 'માન્ય મોબાઇલ નંબર દાખલ કરો').max(20),
    email: zod_1.z.string().email('માન્ય ઈમેલ સરનામું દાખલ કરો'),
    cityState: zod_1.z.string().min(2, 'શહેર અને રાજ્ય દાખલ કરો').max(120),
    preferredLanguage: zod_1.z.string().optional().default('Gujarati'),
    projectType: zod_1.z.nativeEnum(client_1.ConsultancyProjectType).default(client_1.ConsultancyProjectType.DIGITAL_NEWS_PORTAL),
    proposedName: zod_1.z.string().max(150).optional().nullable(),
    existingStatus: zod_1.z.string().max(120).optional().nullable(),
    servicesRequired: zod_1.z.array(zod_1.z.string()).min(1, 'ઓછામાં ઓછી એક સેવા પસંદ કરો'),
    budgetRange: zod_1.z.string().max(80).optional().nullable(),
    expectedLaunchDate: zod_1.z.string().max(80).optional().nullable(),
    requirements: zod_1.z.string().max(2500).optional().nullable(),
    consentAccepted: zod_1.z.literal(true, {
        errorMap: () => ({ message: 'સંપર્ક માટે સંમતિ આપવી જરૂરી છે' }),
    }),
});
// ==========================================
// PUBLIC & AUTHENTICATED MOBILE/WEB ENDPOINTS
// ==========================================
async function getPublicConsultancyServices(req, res, next) {
    try {
        await (0, consultancyService_js_1.ensureConsultancyServicesSeeded)();
        const services = await prisma_js_1.prisma.consultancyService.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
        });
        res.json({ success: true, data: services });
    }
    catch (err) {
        next(err);
    }
}
async function submitConsultancyEnquiry(req, res, next) {
    try {
        const parsed = enquirySchema.parse(req.body);
        const cleanEmail = parsed.email.trim().toLowerCase();
        const cleanMobile = parsed.mobile.trim();
        // Duplicate spam prevention: block identical email+projectType within 10 minutes
        const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
        const recentDup = await prisma_js_1.prisma.consultancyLead.findFirst({
            where: {
                email: cleanEmail,
                projectType: parsed.projectType,
                createdAt: { gte: tenMinAgo },
            },
        });
        if (recentDup) {
            res.status(429).json({
                success: false,
                message: 'તમારી પૂછપરછ પહેલેથી જ નોંધાયેલ છે. કૃપા કરીને થોડીવાર પછી ફરી પ્રયાસ કરો.',
            });
            return;
        }
        const enquiryCode = (0, consultancyService_js_1.generateCode)('BNMC');
        const lead = await prisma_js_1.prisma.consultancyLead.create({
            data: {
                enquiryCode,
                fullName: parsed.fullName.trim(),
                mobile: cleanMobile,
                email: cleanEmail,
                cityState: parsed.cityState.trim(),
                preferredLanguage: parsed.preferredLanguage || 'Gujarati',
                projectType: parsed.projectType,
                proposedName: parsed.proposedName?.trim() || null,
                existingStatus: parsed.existingStatus?.trim() || null,
                servicesRequired: parsed.servicesRequired,
                budgetRange: parsed.budgetRange?.trim() || null,
                expectedLaunchDate: parsed.expectedLaunchDate?.trim() || null,
                requirements: parsed.requirements?.trim() || null,
                consentAccepted: true,
                consentAt: new Date(),
                ipAddress: req.ip || null,
                userId: req.user?.userId || null,
            },
        });
        await (0, consultancyService_js_1.logConsultancyActivity)({
            entityType: 'LEAD',
            entityId: lead.id,
            action: 'LEAD_CREATED',
            actorId: req.user?.userId || null,
            detail: `New consultation enquiry ${enquiryCode} (${parsed.projectType})`,
        });
        res.status(201).json({
            success: true,
            message: 'તમારી કન્સલ્ટન્સી પૂછપરછ સફળતાપૂર્વક નોંધાઈ ગઈ છે. અમારી ટીમ ટૂંક સમયમાં સંપર્ક કરશે.',
            data: {
                id: lead.id,
                enquiryCode: lead.enquiryCode,
                status: lead.status,
                createdAt: lead.createdAt,
            },
        });
    }
    catch (err) {
        next(err);
    }
}
async function getMyConsultancyEnquiries(req, res, next) {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'લૉગિન જરૂરી છે' });
            return;
        }
        const leads = await prisma_js_1.prisma.consultancyLead.findMany({
            where: {
                OR: [{ userId: req.user.userId }, { email: req.user.email }],
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ success: true, data: leads });
    }
    catch (err) {
        next(err);
    }
}
// ==========================================
// ADMIN CONSULTANCY CRM ENDPOINTS
// ==========================================
async function getConsultancyOverview(req, res, next) {
    try {
        await (0, consultancyService_js_1.ensureConsultancyServicesSeeded)();
        const [totalLeads, newLeads, totalClients, activeProjects, prgiCases, openTickets, paidSum, pendingInvoices, recentLeads, recentActivities,] = await Promise.all([
            prisma_js_1.prisma.consultancyLead.count(),
            prisma_js_1.prisma.consultancyLead.count({ where: { status: client_1.ConsultancyLeadStatus.NEW } }),
            prisma_js_1.prisma.consultancyClient.count({ where: { isActive: true } }),
            prisma_js_1.prisma.consultancyProject.count({ where: { status: { in: ['PLANNING', 'IN_PROGRESS'] } } }),
            prisma_js_1.prisma.pRGIAssistanceCase.count(),
            prisma_js_1.prisma.consultancySupportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
            prisma_js_1.prisma.consultancyPayment.aggregate({ _sum: { amount: true } }),
            prisma_js_1.prisma.consultancyInvoice.count({ where: { status: client_1.InvoiceStatus.PENDING } }),
            prisma_js_1.prisma.consultancyLead.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }),
            prisma_js_1.prisma.consultancyActivityLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
        ]);
        res.json({
            success: true,
            data: {
                kpi: {
                    totalLeads,
                    newLeads,
                    totalClients,
                    activeProjects,
                    prgiCases,
                    openTickets,
                    totalRevenue: paidSum._sum.amount || 0,
                    pendingInvoices,
                },
                recentLeads,
                recentActivities,
            },
        });
    }
    catch (err) {
        next(err);
    }
}
// --- LEADS ---
async function getAdminLeads(req, res, next) {
    try {
        const status = req.query.status;
        const search = req.query.search?.trim();
        const where = {};
        if (status && status !== 'ALL')
            where.status = status;
        if (search) {
            where.OR = [
                { fullName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { mobile: { contains: search, mode: 'insensitive' } },
                { enquiryCode: { contains: search, mode: 'insensitive' } },
                { proposedName: { contains: search, mode: 'insensitive' } },
            ];
        }
        const leads = await prisma_js_1.prisma.consultancyLead.findMany({
            where,
            include: { client: { select: { id: true, clientCode: true } } },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ success: true, data: leads });
    }
    catch (err) {
        next(err);
    }
}
async function updateAdminLead(req, res, next) {
    try {
        const { id } = req.params;
        const { status, assignedToId, notes, callLogEntry } = req.body;
        const existing = await prisma_js_1.prisma.consultancyLead.findUnique({ where: { id } });
        if (!existing) {
            res.status(404).json({ success: false, message: 'Lead મળ્યો નથી' });
            return;
        }
        let callHistory = Array.isArray(existing.callHistoryJson) ? [...existing.callHistoryJson] : [];
        if (callLogEntry && typeof callLogEntry === 'string' && callLogEntry.trim()) {
            callHistory.unshift({
                ts: new Date().toISOString(),
                by: req.user?.name || req.user?.email || 'Admin',
                note: callLogEntry.trim(),
            });
        }
        const updated = await prisma_js_1.prisma.consultancyLead.update({
            where: { id },
            data: {
                ...(status && { status }),
                ...(assignedToId !== undefined && { assignedToId }),
                ...(notes !== undefined && { notes }),
                callHistoryJson: callHistory,
            },
        });
        await (0, consultancyService_js_1.logConsultancyActivity)({
            entityType: 'LEAD',
            entityId: id,
            action: 'LEAD_UPDATED',
            actorId: req.user?.userId,
            detail: `Updated lead ${existing.enquiryCode} status=${updated.status}`,
        });
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
}
async function convertLeadToClient(req, res, next) {
    try {
        const { id } = req.params;
        const lead = await prisma_js_1.prisma.consultancyLead.findUnique({ where: { id }, include: { client: true } });
        if (!lead) {
            res.status(404).json({ success: false, message: 'Lead મળ્યો નથી' });
            return;
        }
        if (lead.client) {
            res.json({ success: true, data: lead.client, message: 'આ લીડ પહેલેથી જ ક્લાયન્ટમાં કન્વર્ટ થયેલ છે.' });
            return;
        }
        const client = await prisma_js_1.prisma.consultancyClient.create({
            data: {
                leadId: lead.id,
                clientCode: (0, consultancyService_js_1.generateCode)('CL'),
                fullName: lead.fullName,
                publicationName: lead.proposedName || null,
                email: lead.email,
                mobile: lead.mobile,
                cityState: lead.cityState,
                agreedServices: lead.servicesRequired,
                assignedToId: lead.assignedToId,
                consentRecord: lead.consentAccepted,
                notes: lead.notes,
            },
        });
        await prisma_js_1.prisma.consultancyLead.update({
            where: { id },
            data: { status: client_1.ConsultancyLeadStatus.CONVERTED },
        });
        await (0, consultancyService_js_1.logConsultancyActivity)({
            entityType: 'CLIENT',
            entityId: client.id,
            action: 'LEAD_CONVERTED',
            actorId: req.user?.userId,
            detail: `Converted ${lead.enquiryCode} to Client ${client.clientCode}`,
        });
        res.status(201).json({ success: true, data: client, message: 'લીડ સફળતાપૂર્વક ક્લાયન્ટમાં કન્વર્ટ થઈ!' });
    }
    catch (err) {
        next(err);
    }
}
// --- CLIENTS & DOCUMENTS ---
async function getAdminClients(req, res, next) {
    try {
        const clients = await prisma_js_1.prisma.consultancyClient.findMany({
            include: {
                _count: { select: { projects: true, prgiCases: true, invoices: true, tickets: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ success: true, data: clients });
    }
    catch (err) {
        next(err);
    }
}
async function createAdminClient(req, res, next) {
    try {
        const { fullName, organizationName, publicationName, email, mobile, cityState, notes } = req.body;
        if (!fullName || !email || !mobile) {
            res.status(400).json({ success: false, message: 'નામ, ઈમેલ અને મોબાઇલ જરૂરી છે' });
            return;
        }
        const client = await prisma_js_1.prisma.consultancyClient.create({
            data: {
                clientCode: (0, consultancyService_js_1.generateCode)('CL'),
                fullName,
                organizationName: organizationName || null,
                publicationName: publicationName || null,
                email: String(email).trim().toLowerCase(),
                mobile: String(mobile).trim(),
                cityState: cityState || null,
                notes: notes || null,
            },
        });
        res.status(201).json({ success: true, data: client });
    }
    catch (err) {
        next(err);
    }
}
async function getClientDocuments(req, res, next) {
    try {
        const { id } = req.params;
        const canViewSensitive = req.user?.role === 'SUPER_ADMIN' || req.user?.role === 'ADMIN';
        const docs = await prisma_js_1.prisma.clientDocument.findMany({
            where: {
                clientId: id,
                ...(canViewSensitive ? {} : { isSensitive: false }),
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ success: true, data: docs });
    }
    catch (err) {
        next(err);
    }
}
async function addClientDocument(req, res, next) {
    try {
        const { id } = req.params;
        const { title, docType, fileUrl, isSensitive, projectId } = req.body;
        if (!title || !fileUrl) {
            res.status(400).json({ success: false, message: 'દસ્તાવેજનું શીર્ષક અને URL જરૂરી છે' });
            return;
        }
        const doc = await prisma_js_1.prisma.clientDocument.create({
            data: {
                clientId: id,
                projectId: projectId || null,
                title,
                docType: docType || 'GENERAL',
                fileUrl,
                isSensitive: Boolean(isSensitive),
                uploadedById: req.user?.userId || null,
            },
        });
        res.status(201).json({ success: true, data: doc });
    }
    catch (err) {
        next(err);
    }
}
// --- CONSULTATION MEETINGS ---
async function getAdminMeetings(req, res, next) {
    try {
        const meetings = await prisma_js_1.prisma.consultationMeeting.findMany({
            include: {
                lead: { select: { fullName: true, enquiryCode: true, mobile: true } },
                client: { select: { fullName: true, clientCode: true } },
            },
            orderBy: { scheduledAt: 'desc' },
        });
        res.json({ success: true, data: meetings });
    }
    catch (err) {
        next(err);
    }
}
async function createAdminMeeting(req, res, next) {
    try {
        const { leadId, clientId, title, scheduledAt, durationMin, meetingMode, meetingLink, summaryNotes } = req.body;
        if (!title || !scheduledAt) {
            res.status(400).json({ success: false, message: 'મીટિંગ શીર્ષક અને સમય જરૂરી છે' });
            return;
        }
        const meeting = await prisma_js_1.prisma.consultationMeeting.create({
            data: {
                leadId: leadId || null,
                clientId: clientId || null,
                title,
                scheduledAt: new Date(scheduledAt),
                durationMin: Number(durationMin) || 30,
                meetingMode: meetingMode || 'PHONE_VIDEO',
                meetingLink: meetingLink || null,
                consultantId: req.user?.userId || null,
                summaryNotes: summaryNotes || null,
            },
        });
        if (leadId) {
            await prisma_js_1.prisma.consultancyLead.update({
                where: { id: leadId },
                data: { status: client_1.ConsultancyLeadStatus.CONSULTATION_SCHEDULED },
            }).catch(() => { });
        }
        res.status(201).json({ success: true, data: meeting });
    }
    catch (err) {
        next(err);
    }
}
async function updateAdminMeeting(req, res, next) {
    try {
        const { id } = req.params;
        const { status, summaryNotes } = req.body;
        const updated = await prisma_js_1.prisma.consultationMeeting.update({
            where: { id },
            data: { ...(status && { status }), ...(summaryNotes !== undefined && { summaryNotes }) },
        });
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
}
// --- PROPOSALS ---
async function getAdminProposals(req, res, next) {
    try {
        const proposals = await prisma_js_1.prisma.consultancyProposal.findMany({
            include: {
                lead: { select: { fullName: true, enquiryCode: true, email: true } },
                client: { select: { fullName: true, clientCode: true, email: true } },
                items: true,
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ success: true, data: proposals });
    }
    catch (err) {
        next(err);
    }
}
async function createAdminProposal(req, res, next) {
    try {
        const { leadId, clientId, title, customScope, deliverables, milestonesText, consultancyFee, externalCosts, validUntil, items, } = req.body;
        if (!title) {
            res.status(400).json({ success: false, message: 'પ્રપોઝલ શીર્ષક જરૂરી છે' });
            return;
        }
        const cFee = Number(consultancyFee) || 0;
        const eFee = Number(externalCosts) || 0;
        const proposal = await prisma_js_1.prisma.consultancyProposal.create({
            data: {
                proposalNumber: (0, consultancyService_js_1.generateCode)('PROP'),
                leadId: leadId || null,
                clientId: clientId || null,
                title,
                customScope: customScope || null,
                deliverables: deliverables || null,
                milestonesText: milestonesText || null,
                consultancyFee: cFee,
                externalCosts: eFee,
                totalAmount: cFee + eFee,
                validUntil: validUntil ? new Date(validUntil) : null,
                createdById: req.user?.userId || null,
                items: Array.isArray(items) && items.length > 0
                    ? {
                        create: items.map((it) => ({
                            serviceId: it.serviceId || null,
                            label: it.label || 'Consultancy Service',
                            description: it.description || null,
                            amount: Number(it.amount) || 0,
                        })),
                    }
                    : undefined,
            },
            include: { items: true },
        });
        res.status(201).json({ success: true, data: proposal });
    }
    catch (err) {
        next(err);
    }
}
async function updateAdminProposal(req, res, next) {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const updated = await prisma_js_1.prisma.consultancyProposal.update({
            where: { id },
            data: { ...(status && { status }) },
        });
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
}
// --- SERVICE CATALOGUE ---
async function getAdminServices(req, res, next) {
    try {
        await (0, consultancyService_js_1.ensureConsultancyServicesSeeded)();
        const services = await prisma_js_1.prisma.consultancyService.findMany({ orderBy: { sortOrder: 'asc' } });
        res.json({ success: true, data: services });
    }
    catch (err) {
        next(err);
    }
}
async function upsertAdminService(req, res, next) {
    try {
        const { id, slug, categoryCode, title, titleGu, shortDesc, shortDescGu, startingPrice, priceNote, isActive } = req.body;
        if (id) {
            const updated = await prisma_js_1.prisma.consultancyService.update({
                where: { id },
                data: { title, titleGu, shortDesc, shortDescGu, startingPrice: startingPrice ? Number(startingPrice) : null, priceNote, isActive },
            });
            res.json({ success: true, data: updated });
            return;
        }
        const created = await prisma_js_1.prisma.consultancyService.create({
            data: {
                slug: slug || `svc-${Date.now()}`,
                categoryCode: categoryCode || 'STARTUP',
                title,
                titleGu: titleGu || title,
                shortDesc: shortDesc || '',
                shortDescGu: shortDescGu || shortDesc || '',
                startingPrice: startingPrice ? Number(startingPrice) : null,
                priceNote: priceNote || null,
                isActive: isActive !== false,
            },
        });
        res.status(201).json({ success: true, data: created });
    }
    catch (err) {
        next(err);
    }
}
// --- PROJECTS ---
async function getAdminProjects(req, res, next) {
    try {
        const projects = await prisma_js_1.prisma.consultancyProject.findMany({
            include: {
                client: { select: { fullName: true, clientCode: true, publicationName: true } },
                milestones: { orderBy: { sortOrder: 'asc' } },
                tasks: true,
            },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ success: true, data: projects });
    }
    catch (err) {
        next(err);
    }
}
async function createAdminProject(req, res, next) {
    try {
        const { clientId, title, scopeOfWork, assignedTeam, startDate, expectedCompletion } = req.body;
        if (!clientId || !title) {
            res.status(400).json({ success: false, message: 'ક્લાયન્ટ અને પ્રોજેક્ટ શીર્ષક જરૂરી છે' });
            return;
        }
        const project = await prisma_js_1.prisma.consultancyProject.create({
            data: {
                projectCode: (0, consultancyService_js_1.generateCode)('PRJ'),
                clientId,
                title,
                scopeOfWork: scopeOfWork || null,
                assignedTeam: assignedTeam || null,
                startDate: startDate ? new Date(startDate) : new Date(),
                expectedCompletion: expectedCompletion ? new Date(expectedCompletion) : null,
            },
        });
        res.status(201).json({ success: true, data: project });
    }
    catch (err) {
        next(err);
    }
}
async function updateAdminProject(req, res, next) {
    try {
        const { id } = req.params;
        const { status, progressPct, milestoneTitle, taskTitle } = req.body;
        if (milestoneTitle) {
            await prisma_js_1.prisma.projectMilestone.create({ data: { projectId: id, title: milestoneTitle } });
        }
        if (taskTitle) {
            await prisma_js_1.prisma.projectTask.create({ data: { projectId: id, title: taskTitle } });
        }
        const updated = await prisma_js_1.prisma.consultancyProject.update({
            where: { id },
            data: {
                ...(status && { status }),
                ...(progressPct !== undefined && { progressPct: Number(progressPct) }),
            },
            include: { milestones: true, tasks: true },
        });
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
}
// --- PRGI ASSISTANCE TRACKER ---
async function getAdminPrgiCases(req, res, next) {
    try {
        const cases = await prisma_js_1.prisma.pRGIAssistanceCase.findMany({
            include: {
                client: { select: { fullName: true, clientCode: true, mobile: true, email: true } },
                project: { select: { projectCode: true, title: true } },
            },
            orderBy: { updatedAt: 'desc' },
        });
        res.json({ success: true, data: cases });
    }
    catch (err) {
        next(err);
    }
}
async function createAdminPrgiCase(req, res, next) {
    try {
        const { clientId, projectId, titleOptions, language, periodicity, placeOfPublication, ownershipType, ownerApplicantName, publisherName, printerName, applicationType, arnNumber, nextFollowUpDate, } = req.body;
        if (!clientId || !placeOfPublication || !ownerApplicantName) {
            res.status(400).json({ success: false, message: 'ક્લાયન્ટ, પ્રકાશન સ્થળ અને અરજદારનું નામ જરૂરી છે' });
            return;
        }
        const prgiCase = await prisma_js_1.prisma.pRGIAssistanceCase.create({
            data: {
                caseCode: (0, consultancyService_js_1.generateCode)('PRGI'),
                clientId,
                projectId: projectId || null,
                titleOptions: Array.isArray(titleOptions) ? titleOptions : [String(titleOptions || '')].filter(Boolean),
                language: language || 'Gujarati',
                periodicity: periodicity || 'Daily',
                placeOfPublication,
                ownershipType: ownershipType || 'Individual',
                ownerApplicantName,
                publisherName: publisherName || null,
                printerName: printerName || null,
                applicationType: applicationType || 'New Title Registration',
                arnNumber: arnNumber || null,
                nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate) : null,
            },
        });
        res.status(201).json({ success: true, data: prgiCase });
    }
    catch (err) {
        next(err);
    }
}
async function updateAdminPrgiCase(req, res, next) {
    try {
        const { id } = req.params;
        const { currentStage, officialPortalStatus, arnNumber, pendingDocumentation, correctionRequests, clientApprovedNotes, nextFollowUpDate, } = req.body;
        const updated = await prisma_js_1.prisma.pRGIAssistanceCase.update({
            where: { id },
            data: {
                ...(currentStage && { currentStage: currentStage }),
                ...(officialPortalStatus !== undefined && { officialPortalStatus }),
                ...(arnNumber !== undefined && { arnNumber }),
                ...(pendingDocumentation !== undefined && { pendingDocumentation }),
                ...(correctionRequests !== undefined && { correctionRequests }),
                ...(clientApprovedNotes !== undefined && { clientApprovedNotes }),
                ...(nextFollowUpDate !== undefined && {
                    nextFollowUpDate: nextFollowUpDate ? new Date(nextFollowUpDate) : null,
                }),
            },
        });
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
}
// --- INVOICES & PAYMENTS ---
async function getAdminPaymentsAndInvoices(req, res, next) {
    try {
        const [invoices, payments] = await Promise.all([
            prisma_js_1.prisma.consultancyInvoice.findMany({
                include: { client: { select: { fullName: true, clientCode: true } } },
                orderBy: { createdAt: 'desc' },
            }),
            prisma_js_1.prisma.consultancyPayment.findMany({
                include: {
                    client: { select: { fullName: true, clientCode: true } },
                    invoice: { select: { invoiceNumber: true } },
                },
                orderBy: { paidAt: 'desc' },
            }),
        ]);
        res.json({ success: true, data: { invoices, payments } });
    }
    catch (err) {
        next(err);
    }
}
async function createAdminInvoice(req, res, next) {
    try {
        const { clientId, description, consultancyFee, govtExternalFee, dueDate } = req.body;
        if (!clientId || !description) {
            res.status(400).json({ success: false, message: 'ક્લાયન્ટ અને વિગત જરૂરી છે' });
            return;
        }
        const cFee = Number(consultancyFee) || 0;
        const gFee = Number(govtExternalFee) || 0;
        const invoice = await prisma_js_1.prisma.consultancyInvoice.create({
            data: {
                invoiceNumber: (0, consultancyService_js_1.generateCode)('INV'),
                clientId,
                description,
                consultancyFee: cFee,
                govtExternalFee: gFee,
                totalAmount: cFee + gFee,
                dueDate: dueDate ? new Date(dueDate) : null,
            },
        });
        res.status(201).json({ success: true, data: invoice });
    }
    catch (err) {
        next(err);
    }
}
async function recordAdminPayment(req, res, next) {
    try {
        const { clientId, invoiceId, amount, paymentMethod, referenceNo, notes } = req.body;
        if (!clientId || !amount) {
            res.status(400).json({ success: false, message: 'ક્લાયન્ટ અને રકમ જરૂરી છે' });
            return;
        }
        const payment = await prisma_js_1.prisma.consultancyPayment.create({
            data: {
                clientId,
                invoiceId: invoiceId || null,
                amount: Number(amount),
                paymentMethod: paymentMethod || 'BANK_TRANSFER',
                referenceNo: referenceNo || null,
                verifiedById: req.user?.userId || null,
                notes: notes || null,
            },
        });
        if (invoiceId) {
            await prisma_js_1.prisma.consultancyInvoice.update({
                where: { id: invoiceId },
                data: { status: client_1.InvoiceStatus.PAID },
            }).catch(() => { });
        }
        res.status(201).json({ success: true, data: payment });
    }
    catch (err) {
        next(err);
    }
}
// --- SUPPORT TICKETS ---
async function getAdminTickets(req, res, next) {
    try {
        const tickets = await prisma_js_1.prisma.consultancySupportTicket.findMany({
            include: { client: { select: { fullName: true, clientCode: true } } },
            orderBy: { createdAt: 'desc' },
        });
        res.json({ success: true, data: tickets });
    }
    catch (err) {
        next(err);
    }
}
async function createAdminTicket(req, res, next) {
    try {
        const { clientId, subject, description, priority } = req.body;
        if (!clientId || !subject || !description) {
            res.status(400).json({ success: false, message: 'ક્લાયન્ટ, વિષય અને વિગત જરૂરી છે' });
            return;
        }
        const ticket = await prisma_js_1.prisma.consultancySupportTicket.create({
            data: {
                ticketCode: (0, consultancyService_js_1.generateCode)('TKT'),
                clientId,
                subject,
                description,
                priority: priority || 'MEDIUM',
            },
        });
        res.status(201).json({ success: true, data: ticket });
    }
    catch (err) {
        next(err);
    }
}
async function updateAdminTicket(req, res, next) {
    try {
        const { id } = req.params;
        const { status, priority, assignedTo } = req.body;
        const updated = await prisma_js_1.prisma.consultancySupportTicket.update({
            where: { id },
            data: {
                ...(status && { status }),
                ...(priority && { priority }),
                ...(assignedTo !== undefined && { assignedTo }),
            },
        });
        res.json({ success: true, data: updated });
    }
    catch (err) {
        next(err);
    }
}
// --- REPORTS & CSV EXPORT ---
async function getConsultancyReports(req, res, next) {
    try {
        const [leadsByStatus, leadsByType, prgiByStage, projectsByStatus] = await Promise.all([
            prisma_js_1.prisma.consultancyLead.groupBy({ by: ['status'], _count: { id: true } }),
            prisma_js_1.prisma.consultancyLead.groupBy({ by: ['projectType'], _count: { id: true } }),
            prisma_js_1.prisma.pRGIAssistanceCase.groupBy({ by: ['currentStage'], _count: { id: true } }),
            prisma_js_1.prisma.consultancyProject.groupBy({ by: ['status'], _count: { id: true } }),
        ]);
        res.json({
            success: true,
            data: { leadsByStatus, leadsByType, prgiByStage, projectsByStatus },
        });
    }
    catch (err) {
        next(err);
    }
}
async function exportConsultancyLeadsCsv(req, res, next) {
    try {
        const leads = await prisma_js_1.prisma.consultancyLead.findMany({ orderBy: { createdAt: 'desc' } });
        const header = 'EnquiryCode,FullName,Mobile,Email,CityState,ProjectType,ProposedName,Status,CreatedAt\n';
        const rows = leads
            .map((l) => [
            l.enquiryCode,
            `"${(l.fullName || '').replace(/"/g, '""')}"`,
            l.mobile,
            l.email,
            `"${(l.cityState || '').replace(/"/g, '""')}"`,
            l.projectType,
            `"${(l.proposedName || '').replace(/"/g, '""')}"`,
            l.status,
            l.createdAt.toISOString(),
        ].join(','))
            .join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="bn-media-consultancy-leads.csv"');
        res.send(header + rows);
    }
    catch (err) {
        next(err);
    }
}
