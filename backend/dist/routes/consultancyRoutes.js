"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.consultancyAdminRouter = exports.consultancyPublicRouter = void 0;
const express_1 = require("express");
const client_1 = require("@prisma/client");
const auth_js_1 = require("../middleware/auth.js");
const consultancyController_js_1 = require("../controllers/consultancyController.js");
exports.consultancyPublicRouter = (0, express_1.Router)();
exports.consultancyPublicRouter.get('/services', consultancyController_js_1.getPublicConsultancyServices);
exports.consultancyPublicRouter.post('/enquiries', consultancyController_js_1.submitConsultancyEnquiry);
exports.consultancyPublicRouter.get('/my-enquiries', auth_js_1.authenticate, consultancyController_js_1.getMyConsultancyEnquiries);
exports.consultancyAdminRouter = (0, express_1.Router)();
exports.consultancyAdminRouter.use(auth_js_1.authenticate);
const crmStaff = (0, auth_js_1.requireRole)(client_1.Role.SUPER_ADMIN, client_1.Role.ADMIN, client_1.Role.EDITOR, client_1.Role.TEAM_MANAGER, client_1.Role.AD_MANAGER);
const crmAdmins = (0, auth_js_1.requireRole)(client_1.Role.SUPER_ADMIN, client_1.Role.ADMIN);
exports.consultancyAdminRouter.get('/overview', crmStaff, consultancyController_js_1.getConsultancyOverview);
// Leads
exports.consultancyAdminRouter.get('/leads', crmStaff, consultancyController_js_1.getAdminLeads);
exports.consultancyAdminRouter.patch('/leads/:id', crmStaff, consultancyController_js_1.updateAdminLead);
exports.consultancyAdminRouter.post('/leads/:id/convert', crmAdmins, consultancyController_js_1.convertLeadToClient);
exports.consultancyAdminRouter.get('/leads/export/csv', crmAdmins, consultancyController_js_1.exportConsultancyLeadsCsv);
// Clients & Documents
exports.consultancyAdminRouter.get('/clients', crmStaff, consultancyController_js_1.getAdminClients);
exports.consultancyAdminRouter.post('/clients', crmAdmins, consultancyController_js_1.createAdminClient);
exports.consultancyAdminRouter.get('/clients/:id/documents', crmStaff, consultancyController_js_1.getClientDocuments);
exports.consultancyAdminRouter.post('/clients/:id/documents', crmAdmins, consultancyController_js_1.addClientDocument);
// Consultations
exports.consultancyAdminRouter.get('/consultations', crmStaff, consultancyController_js_1.getAdminMeetings);
exports.consultancyAdminRouter.post('/consultations', crmStaff, consultancyController_js_1.createAdminMeeting);
exports.consultancyAdminRouter.patch('/consultations/:id', crmStaff, consultancyController_js_1.updateAdminMeeting);
// Proposals
exports.consultancyAdminRouter.get('/proposals', crmStaff, consultancyController_js_1.getAdminProposals);
exports.consultancyAdminRouter.post('/proposals', crmAdmins, consultancyController_js_1.createAdminProposal);
exports.consultancyAdminRouter.patch('/proposals/:id', crmAdmins, consultancyController_js_1.updateAdminProposal);
// Services Catalogue
exports.consultancyAdminRouter.get('/services', crmStaff, consultancyController_js_1.getAdminServices);
exports.consultancyAdminRouter.post('/services', crmAdmins, consultancyController_js_1.upsertAdminService);
// Projects
exports.consultancyAdminRouter.get('/projects', crmStaff, consultancyController_js_1.getAdminProjects);
exports.consultancyAdminRouter.post('/projects', crmAdmins, consultancyController_js_1.createAdminProject);
exports.consultancyAdminRouter.patch('/projects/:id', crmStaff, consultancyController_js_1.updateAdminProject);
// PRGI Assistance Tracker
exports.consultancyAdminRouter.get('/prgi', crmStaff, consultancyController_js_1.getAdminPrgiCases);
exports.consultancyAdminRouter.post('/prgi', crmAdmins, consultancyController_js_1.createAdminPrgiCase);
exports.consultancyAdminRouter.patch('/prgi/:id', crmStaff, consultancyController_js_1.updateAdminPrgiCase);
// Payments & Invoices
exports.consultancyAdminRouter.get('/payments', crmAdmins, consultancyController_js_1.getAdminPaymentsAndInvoices);
exports.consultancyAdminRouter.post('/invoices', crmAdmins, consultancyController_js_1.createAdminInvoice);
exports.consultancyAdminRouter.post('/payments', crmAdmins, consultancyController_js_1.recordAdminPayment);
// Support Tickets
exports.consultancyAdminRouter.get('/tickets', crmStaff, consultancyController_js_1.getAdminTickets);
exports.consultancyAdminRouter.post('/tickets', crmStaff, consultancyController_js_1.createAdminTicket);
exports.consultancyAdminRouter.patch('/tickets/:id', crmStaff, consultancyController_js_1.updateAdminTicket);
// Reports
exports.consultancyAdminRouter.get('/reports', crmAdmins, consultancyController_js_1.getConsultancyReports);
