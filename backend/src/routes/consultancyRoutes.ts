import { Router } from 'express';
import { Role } from '@prisma/client';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  getPublicConsultancyServices,
  submitConsultancyEnquiry,
  getMyConsultancyEnquiries,
  getConsultancyOverview,
  getAdminLeads,
  updateAdminLead,
  convertLeadToClient,
  getAdminClients,
  createAdminClient,
  getClientDocuments,
  addClientDocument,
  getAdminMeetings,
  createAdminMeeting,
  updateAdminMeeting,
  getAdminProposals,
  createAdminProposal,
  updateAdminProposal,
  getAdminServices,
  upsertAdminService,
  getAdminProjects,
  createAdminProject,
  updateAdminProject,
  getAdminPrgiCases,
  createAdminPrgiCase,
  updateAdminPrgiCase,
  getAdminPaymentsAndInvoices,
  createAdminInvoice,
  recordAdminPayment,
  getAdminTickets,
  createAdminTicket,
  updateAdminTicket,
  getConsultancyReports,
  exportConsultancyLeadsCsv,
} from '../controllers/consultancyController.js';

export const consultancyPublicRouter = Router();
consultancyPublicRouter.get('/services', getPublicConsultancyServices);
consultancyPublicRouter.post('/enquiries', submitConsultancyEnquiry);
consultancyPublicRouter.get('/my-enquiries', authenticate, getMyConsultancyEnquiries);

export const consultancyAdminRouter = Router();
consultancyAdminRouter.use(authenticate);
const crmStaff = requireRole(Role.SUPER_ADMIN, Role.ADMIN, Role.EDITOR, Role.TEAM_MANAGER, Role.AD_MANAGER);
const crmAdmins = requireRole(Role.SUPER_ADMIN, Role.ADMIN);

consultancyAdminRouter.get('/overview', crmStaff, getConsultancyOverview);

// Leads
consultancyAdminRouter.get('/leads', crmStaff, getAdminLeads);
consultancyAdminRouter.patch('/leads/:id', crmStaff, updateAdminLead);
consultancyAdminRouter.post('/leads/:id/convert', crmAdmins, convertLeadToClient);
consultancyAdminRouter.get('/leads/export/csv', crmAdmins, exportConsultancyLeadsCsv);

// Clients & Documents
consultancyAdminRouter.get('/clients', crmStaff, getAdminClients);
consultancyAdminRouter.post('/clients', crmAdmins, createAdminClient);
consultancyAdminRouter.get('/clients/:id/documents', crmStaff, getClientDocuments);
consultancyAdminRouter.post('/clients/:id/documents', crmAdmins, addClientDocument);

// Consultations
consultancyAdminRouter.get('/consultations', crmStaff, getAdminMeetings);
consultancyAdminRouter.post('/consultations', crmStaff, createAdminMeeting);
consultancyAdminRouter.patch('/consultations/:id', crmStaff, updateAdminMeeting);

// Proposals
consultancyAdminRouter.get('/proposals', crmStaff, getAdminProposals);
consultancyAdminRouter.post('/proposals', crmAdmins, createAdminProposal);
consultancyAdminRouter.patch('/proposals/:id', crmAdmins, updateAdminProposal);

// Services Catalogue
consultancyAdminRouter.get('/services', crmStaff, getAdminServices);
consultancyAdminRouter.post('/services', crmAdmins, upsertAdminService);

// Projects
consultancyAdminRouter.get('/projects', crmStaff, getAdminProjects);
consultancyAdminRouter.post('/projects', crmAdmins, createAdminProject);
consultancyAdminRouter.patch('/projects/:id', crmStaff, updateAdminProject);

// PRGI Assistance Tracker
consultancyAdminRouter.get('/prgi', crmStaff, getAdminPrgiCases);
consultancyAdminRouter.post('/prgi', crmAdmins, createAdminPrgiCase);
consultancyAdminRouter.patch('/prgi/:id', crmStaff, updateAdminPrgiCase);

// Payments & Invoices
consultancyAdminRouter.get('/payments', crmAdmins, getAdminPaymentsAndInvoices);
consultancyAdminRouter.post('/invoices', crmAdmins, createAdminInvoice);
consultancyAdminRouter.post('/payments', crmAdmins, recordAdminPayment);

// Support Tickets
consultancyAdminRouter.get('/tickets', crmStaff, getAdminTickets);
consultancyAdminRouter.post('/tickets', crmStaff, createAdminTicket);
consultancyAdminRouter.patch('/tickets/:id', crmStaff, updateAdminTicket);

// Reports
consultancyAdminRouter.get('/reports', crmAdmins, getConsultancyReports);
