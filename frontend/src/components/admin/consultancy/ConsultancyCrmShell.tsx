'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  Users,
  UserPlus,
  Calendar,
  FileText,
  Layers,
  FolderKanban,
  ShieldCheck,
  CreditCard,
  LifeBuoy,
  BarChart3,
  Settings,
  Download,
  RefreshCw,
  Plus,
  Printer,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import api from '../../../lib/api';

export type CrmTab =
  | 'overview'
  | 'leads'
  | 'clients'
  | 'consultations'
  | 'proposals'
  | 'services'
  | 'projects'
  | 'prgi'
  | 'payments'
  | 'tickets'
  | 'reports'
  | 'settings';

const TABS: { id: CrmTab; label: string; icon: any }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'leads', label: 'Enquiries / Leads', icon: UserPlus },
  { id: 'clients', label: 'Clients', icon: Users },
  { id: 'consultations', label: 'Consultations', icon: Calendar },
  { id: 'proposals', label: 'Proposals', icon: FileText },
  { id: 'services', label: 'Service Catalogue', icon: Layers },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'prgi', label: 'PRGI Tracker', icon: ShieldCheck },
  { id: 'payments', label: 'Payments & Invoices', icon: CreditCard },
  { id: 'tickets', label: 'Support Tickets', icon: LifeBuoy },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'CONSULTATION_SCHEDULED',
  'QUALIFIED',
  'PROPOSAL_SENT',
  'NEGOTIATION',
  'CONVERTED',
  'LOST',
];

const PRGI_STAGES = [
  'INITIAL_CONSULTATION',
  'DOCUMENT_COLLECTION',
  'TITLE_PREPARATION',
  'OWNER_PART_A',
  'PUBLISHER_PART_B',
  'PRINTER_CONFIRMATION',
  'APPLICATION_SUBMITTED',
  'UNDER_AUTHORITY_REVIEW',
  'CLARIFICATION_REQUIRED',
  'APPROVED',
  'CLOSED',
];

export function ConsultancyCrmShell({ initialTab = 'overview' }: { initialTab?: string }) {
  const validTab = (TABS.some((t) => t.id === initialTab) ? initialTab : 'overview') as CrmTab;
  const [tab, setTab] = useState<CrmTab>(validTab);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [leads, setLeads] = useState<any[]>([]);
  const [leadStatusFilter, setLeadStatusFilter] = useState('ALL');
  const [leadSearch, setLeadSearch] = useState('');
  const [clients, setClients] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [prgiCases, setPrgiCases] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [reports, setReports] = useState<any>(null);

  // Quick-create form states
  const [newProposalTitle, setNewProposalTitle] = useState('');
  const [newProposalClientId, setNewProposalClientId] = useState('');
  const [newProposalFee, setNewProposalFee] = useState('');
  const [newProposalExtFee, setNewProposalExtFee] = useState('');

  const [newPrgiClientId, setNewPrgiClientId] = useState('');
  const [newPrgiTitles, setNewPrgiTitles] = useState('');
  const [newPrgiPlace, setNewPrgiPlace] = useState('');
  const [newPrgiOwner, setNewPrgiOwner] = useState('');

  const [newProjClientId, setNewProjClientId] = useState('');
  const [newProjTitle, setNewProjTitle] = useState('');

  const [newInvClientId, setNewInvClientId] = useState('');
  const [newInvDesc, setNewInvDesc] = useState('');
  const [newInvFee, setNewInvFee] = useState('');

  const [newTicketClientId, setNewTicketClientId] = useState('');
  const [newTicketSubject, setNewTicketSubject] = useState('');
  const [newTicketDesc, setNewTicketDesc] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'overview') {
        const res = await api.get('/admin/consultancy/overview');
        setOverview(res.data?.data);
      } else if (tab === 'leads') {
        const res = await api.get('/admin/consultancy/leads', {
          params: { status: leadStatusFilter, search: leadSearch },
        });
        setLeads(res.data?.data || []);
      } else if (tab === 'clients') {
        const res = await api.get('/admin/consultancy/clients');
        setClients(res.data?.data || []);
      } else if (tab === 'consultations') {
        const res = await api.get('/admin/consultancy/consultations');
        setMeetings(res.data?.data || []);
      } else if (tab === 'proposals') {
        const [pRes, cRes] = await Promise.all([
          api.get('/admin/consultancy/proposals'),
          api.get('/admin/consultancy/clients'),
        ]);
        setProposals(pRes.data?.data || []);
        setClients(cRes.data?.data || []);
      } else if (tab === 'services') {
        const res = await api.get('/admin/consultancy/services');
        setServices(res.data?.data || []);
      } else if (tab === 'projects') {
        const [pRes, cRes] = await Promise.all([
          api.get('/admin/consultancy/projects'),
          api.get('/admin/consultancy/clients'),
        ]);
        setProjects(pRes.data?.data || []);
        setClients(cRes.data?.data || []);
      } else if (tab === 'prgi') {
        const [prRes, cRes] = await Promise.all([
          api.get('/admin/consultancy/prgi'),
          api.get('/admin/consultancy/clients'),
        ]);
        setPrgiCases(prRes.data?.data || []);
        setClients(cRes.data?.data || []);
      } else if (tab === 'payments') {
        const [payRes, cRes] = await Promise.all([
          api.get('/admin/consultancy/payments'),
          api.get('/admin/consultancy/clients'),
        ]);
        setInvoices(payRes.data?.data?.invoices || []);
        setPayments(payRes.data?.data?.payments || []);
        setClients(cRes.data?.data || []);
      } else if (tab === 'tickets') {
        const [tRes, cRes] = await Promise.all([
          api.get('/admin/consultancy/tickets'),
          api.get('/admin/consultancy/clients'),
        ]);
        setTickets(tRes.data?.data || []);
        setClients(cRes.data?.data || []);
      } else if (tab === 'reports') {
        const res = await api.get('/admin/consultancy/reports');
        setReports(res.data?.data);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'ડેટા લોડ કરવામાં ક્ષતિ આવી');
    } finally {
      setLoading(false);
    }
  }, [tab, leadStatusFilter, leadSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleLeadStatusChange = async (id: string, status: string) => {
    await api.patch(`/admin/consultancy/leads/${id}`, { status });
    setBanner('Lead સ્ટેટસ અપડેટ થયું.');
    loadData();
  };

  const handleConvertLead = async (id: string) => {
    const res = await api.post(`/admin/consultancy/leads/${id}/convert`);
    setBanner(res.data?.message || 'ક્લાયન્ટમાં કન્વર્ટ થયું.');
    loadData();
  };

  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/admin/consultancy/proposals', {
      clientId: newProposalClientId || null,
      title: newProposalTitle,
      consultancyFee: Number(newProposalFee) || 0,
      externalCosts: Number(newProposalExtFee) || 0,
    });
    setNewProposalTitle('');
    setNewProposalFee('');
    setNewProposalExtFee('');
    setBanner('પ્રપોઝલ તૈયાર થયું.');
    loadData();
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/admin/consultancy/projects', {
      clientId: newProjClientId,
      title: newProjTitle,
    });
    setNewProjTitle('');
    setBanner('નવો પ્રોજેક્ટ ઉમેરાયો.');
    loadData();
  };

  const handleCreatePrgi = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/admin/consultancy/prgi', {
      clientId: newPrgiClientId,
      titleOptions: newPrgiTitles.split(',').map((s) => s.trim()).filter(Boolean),
      placeOfPublication: newPrgiPlace,
      ownerApplicantName: newPrgiOwner,
    });
    setNewPrgiTitles('');
    setNewPrgiPlace('');
    setNewPrgiOwner('');
    setBanner('PRGI કેસ ઉમેરાયો.');
    loadData();
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/admin/consultancy/invoices', {
      clientId: newInvClientId,
      description: newInvDesc,
      consultancyFee: Number(newInvFee) || 0,
    });
    setNewInvDesc('');
    setNewInvFee('');
    setBanner('ઇનવોઇસ બન્યું.');
    loadData();
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/admin/consultancy/tickets', {
      clientId: newTicketClientId,
      subject: newTicketSubject,
      description: newTicketDesc,
    });
    setNewTicketSubject('');
    setNewTicketDesc('');
    setBanner('સપોર્ટ ટિકિટ બની.');
    loadData();
  };

  return (
    <div className="space-y-5 font-gujarati">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-black text-[#ED1C2E] uppercase tracking-wider">
            BN MEDIA CONSULTANCY CRM
          </span>
          <h1 className="text-xl font-black text-[#171F50]">મીડિયા કન્સલ્ટન્સી અને PRGI ટ્રેકર</h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>રિફ્રેશ</span>
          </button>
          <a
            href="/media-consultancy"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded-lg bg-[#171F50] text-white text-xs font-bold"
          >
            લાઇવ લેન્ડિંગ પેજ જુઓ
          </a>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-white p-2 rounded-xl border border-slate-200">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                active ? 'bg-[#171F50] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {banner && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {banner}
          </span>
          <button onClick={() => setBanner(null)} className="text-[11px] underline">
            બંધ કરો
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Leads', val: overview.kpi.totalLeads, cls: 'border-l-blue-600' },
              { label: 'New Enquiries', val: overview.kpi.newLeads, cls: 'border-l-[#ED1C2E]' },
              { label: 'Active Clients', val: overview.kpi.totalClients, cls: 'border-l-emerald-600' },
              { label: 'Active Projects', val: overview.kpi.activeProjects, cls: 'border-l-indigo-600' },
              { label: 'PRGI Cases', val: overview.kpi.prgiCases, cls: 'border-l-amber-600' },
              { label: 'Open Tickets', val: overview.kpi.openTickets, cls: 'border-l-purple-600' },
              { label: 'Collected Revenue', val: `₹${(overview.kpi.totalRevenue || 0).toLocaleString('en-IN')}`, cls: 'border-l-emerald-700' },
              { label: 'Pending Invoices', val: overview.kpi.pendingInvoices, cls: 'border-l-orange-600' },
            ].map((k) => (
              <div key={k.label} className={`bg-white rounded-xl border border-slate-200 border-l-4 ${k.cls} p-4`}>
                <p className="text-[11px] font-bold text-slate-500">{k.label}</p>
                <p className="text-xl font-black text-[#171F50] mt-1">{k.val}</p>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-extrabold text-[#171F50] mb-3">તાજેતરની પૂછપરછ (Recent Leads)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="p-2.5">ID</th>
                    <th className="p-2.5">નામ</th>
                    <th className="p-2.5">મોબાઇલ</th>
                    <th className="p-2.5">પ્રોજેક્ટ</th>
                    <th className="p-2.5">સ્થિતિ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(overview.recentLeads || []).map((l: any) => (
                    <tr key={l.id}>
                      <td className="p-2.5 font-mono font-bold text-[#202A72]">{l.enquiryCode}</td>
                      <td className="p-2.5 font-bold">{l.fullName}</td>
                      <td className="p-2.5">{l.mobile}</td>
                      <td className="p-2.5">{l.projectType}</td>
                      <td className="p-2.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 font-bold">{l.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: LEADS */}
      {tab === 'leads' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={leadSearch}
                onChange={(e) => setLeadSearch(e.target.value)}
                placeholder="નામ, મોબાઇલ, ID શોધો..."
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <select
                value={leadStatusFilter}
                onChange={(e) => setLeadStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white"
              >
                <option value="ALL">All Statuses</option>
                {LEAD_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <a
              href="/api/admin/consultancy/leads/export/csv"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </a>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="p-2.5">Code</th>
                  <th className="p-2.5">Applicant</th>
                  <th className="p-2.5">City / Project</th>
                  <th className="p-2.5">Services</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leads.map((l) => (
                  <tr key={l.id}>
                    <td className="p-2.5 font-mono font-bold text-[#202A72]">{l.enquiryCode}</td>
                    <td className="p-2.5">
                      <p className="font-bold">{l.fullName}</p>
                      <p className="text-[11px] text-slate-500">{l.mobile} • {l.email}</p>
                    </td>
                    <td className="p-2.5">
                      <p className="font-semibold">{l.cityState}</p>
                      <p className="text-[11px] text-slate-500">{l.projectType}</p>
                    </td>
                    <td className="p-2.5 max-w-xs">
                      {Array.isArray(l.servicesRequired) ? l.servicesRequired.join(', ') : ''}
                    </td>
                    <td className="p-2.5">
                      <select
                        value={l.status}
                        onChange={(e) => handleLeadStatusChange(l.id, e.target.value)}
                        className="px-2 py-1 rounded border border-slate-300 text-[11px] font-bold bg-white"
                      >
                        {LEAD_STATUSES.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5 text-right">
                      {l.client ? (
                        <span className="text-[11px] font-bold text-emerald-700">
                          Client {l.client.clientCode}
                        </span>
                      ) : (
                        <button
                          onClick={() => handleConvertLead(l.id)}
                          className="px-2.5 py-1 rounded bg-[#171F50] text-white text-[11px] font-bold"
                        >
                          Convert to Client
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: CLIENTS */}
      {tab === 'clients' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="p-2.5">Client Code</th>
                <th className="p-2.5">Name / Publication</th>
                <th className="p-2.5">Contact</th>
                <th className="p-2.5">Projects / PRGI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {clients.map((c) => (
                <tr key={c.id}>
                  <td className="p-2.5 font-mono font-bold text-[#202A72]">{c.clientCode}</td>
                  <td className="p-2.5">
                    <p className="font-bold">{c.fullName}</p>
                    <p className="text-[11px] text-slate-500">{c.publicationName || c.organizationName || '—'}</p>
                  </td>
                  <td className="p-2.5">{c.mobile} • {c.email}</td>
                  <td className="p-2.5">
                    Projects: {c._count?.projects ?? 0} • PRGI: {c._count?.prgiCases ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 4: CONSULTATIONS */}
      {tab === 'consultations' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="p-2.5">Title</th>
                <th className="p-2.5">Scheduled</th>
                <th className="p-2.5">Mode</th>
                <th className="p-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {meetings.map((m) => (
                <tr key={m.id}>
                  <td className="p-2.5 font-bold">{m.title}</td>
                  <td className="p-2.5">{new Date(m.scheduledAt).toLocaleString('en-IN')}</td>
                  <td className="p-2.5">{m.meetingMode}</td>
                  <td className="p-2.5 font-bold">{m.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 5: PROPOSALS */}
      {tab === 'proposals' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateProposal} className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold mb-1">Client</label>
              <select
                value={newProposalClientId}
                onChange={(e) => setNewProposalClientId(e.target.value)}
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs bg-white"
              >
                <option value="">Select Client (Optional)</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName} ({c.clientCode})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Proposal Title *</label>
              <input
                required
                value={newProposalTitle}
                onChange={(e) => setNewProposalTitle(e.target.value)}
                placeholder="Digital Portal + PRGI Package"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Consultancy Fee (₹)</label>
              <input
                type="number"
                value={newProposalFee}
                onChange={(e) => setNewProposalFee(e.target.value)}
                placeholder="25000"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Govt / External Costs (₹)</label>
              <input
                type="number"
                value={newProposalExtFee}
                onChange={(e) => setNewProposalExtFee(e.target.value)}
                placeholder="0"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#ED1C2E] text-white text-xs font-bold inline-flex items-center justify-center gap-1">
              <Plus className="w-3.5 h-3.5" />
              <span>Create Proposal</span>
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="p-2.5">Proposal #</th>
                  <th className="p-2.5">Title</th>
                  <th className="p-2.5">Fee / External</th>
                  <th className="p-2.5">Total</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5 text-right">PDF / Print</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {proposals.map((p) => (
                  <tr key={p.id}>
                    <td className="p-2.5 font-mono font-bold text-[#202A72]">{p.proposalNumber}</td>
                    <td className="p-2.5 font-bold">{p.title}</td>
                    <td className="p-2.5">₹{p.consultancyFee} + ₹{p.externalCosts}</td>
                    <td className="p-2.5 font-black">₹{p.totalAmount}</td>
                    <td className="p-2.5 font-bold">{p.status}</td>
                    <td className="p-2.5 text-right">
                      <button
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-xs font-bold"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Print Quotation</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: SERVICES */}
      {tab === 'services' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {services.map((s) => (
            <div key={s.id} className="bg-white rounded-xl border border-slate-200 p-5 space-y-2">
              <span className="text-[10px] font-black text-[#ED1C2E]">{s.categoryCode}</span>
              <h3 className="text-sm font-extrabold text-[#171F50]">{s.titleGu}</h3>
              <p className="text-xs text-slate-500">{s.title}</p>
              <p className="text-xs text-slate-600">{s.shortDescGu}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 7: PROJECTS */}
      {tab === 'projects' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateProject} className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold mb-1">Client *</label>
              <select
                required
                value={newProjClientId}
                onChange={(e) => setNewProjClientId(e.target.value)}
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs bg-white"
              >
                <option value="">Select Client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName} ({c.clientCode})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Project Title *</label>
              <input
                required
                value={newProjTitle}
                onChange={(e) => setNewProjTitle(e.target.value)}
                placeholder="News Portal + Mobile App Launch"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#171F50] text-white text-xs font-bold">
              + Create Project
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="p-2.5">Code</th>
                  <th className="p-2.5">Project</th>
                  <th className="p-2.5">Client</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td className="p-2.5 font-mono font-bold text-[#202A72]">{p.projectCode}</td>
                    <td className="p-2.5 font-bold">{p.title}</td>
                    <td className="p-2.5">{p.client?.fullName}</td>
                    <td className="p-2.5 font-bold">{p.status}</td>
                    <td className="p-2.5">{p.progressPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 8: PRGI ASSISTANCE TRACKER */}
      {tab === 'prgi' && (
        <div className="space-y-5">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-900">
            <strong>PRGI Workflow Notice:</strong> Internal workflow stages below are tracking labels only — not official PRGI portal statuses. Record confirmed official portal status separately.
          </div>

          <form onSubmit={handleCreatePrgi} className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold mb-1">Client *</label>
              <select
                required
                value={newPrgiClientId}
                onChange={(e) => setNewPrgiClientId(e.target.value)}
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs bg-white"
              >
                <option value="">Select Client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Title Options (comma-sep) *</label>
              <input
                required
                value={newPrgiTitles}
                onChange={(e) => setNewPrgiTitles(e.target.value)}
                placeholder="Gujarat Samay, NavGujarat"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Place of Publication *</label>
              <input
                required
                value={newPrgiPlace}
                onChange={(e) => setNewPrgiPlace(e.target.value)}
                placeholder="Vadodara, Gujarat"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Owner / Applicant *</label>
              <input
                required
                value={newPrgiOwner}
                onChange={(e) => setNewPrgiOwner(e.target.value)}
                placeholder="Applicant Full Name"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#ED1C2E] text-white text-xs font-bold">
              + Add PRGI Case
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="p-2.5">Case #</th>
                  <th className="p-2.5">Title Options</th>
                  <th className="p-2.5">Place / Owner</th>
                  <th className="p-2.5">Internal Stage</th>
                  <th className="p-2.5">Official Portal Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {prgiCases.map((pc) => (
                  <tr key={pc.id}>
                    <td className="p-2.5 font-mono font-bold text-[#202A72]">{pc.caseCode}</td>
                    <td className="p-2.5 font-bold">
                      {Array.isArray(pc.titleOptions) ? pc.titleOptions.join(' / ') : ''}
                    </td>
                    <td className="p-2.5">
                      {pc.placeOfPublication} • {pc.ownerApplicantName}
                    </td>
                    <td className="p-2.5">
                      <select
                        value={pc.currentStage}
                        onChange={async (e) => {
                          await api.patch(`/admin/consultancy/prgi/${pc.id}`, { currentStage: e.target.value });
                          loadData();
                        }}
                        className="px-2 py-1 rounded border border-slate-300 text-[11px] font-bold bg-white"
                      >
                        {PRGI_STAGES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5 text-slate-600">{pc.officialPortalStatus || 'Not confirmed yet'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 9: PAYMENTS & INVOICES */}
      {tab === 'payments' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateInvoice} className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold mb-1">Client *</label>
              <select
                required
                value={newInvClientId}
                onChange={(e) => setNewInvClientId(e.target.value)}
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs bg-white"
              >
                <option value="">Select Client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Description *</label>
              <input
                required
                value={newInvDesc}
                onChange={(e) => setNewInvDesc(e.target.value)}
                placeholder="Consultancy Milestone 1"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Consultancy Fee (₹) *</label>
              <input
                required
                type="number"
                value={newInvFee}
                onChange={(e) => setNewInvFee(e.target.value)}
                placeholder="15000"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#171F50] text-white text-xs font-bold">
              + Create Invoice
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
            <h3 className="text-sm font-extrabold text-[#171F50] mb-3">Invoices ({invoices.length}) &amp; Payments ({payments.length})</h3>
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="p-2.5">Invoice #</th>
                  <th className="p-2.5">Client</th>
                  <th className="p-2.5">Description</th>
                  <th className="p-2.5">Total</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="p-2.5 font-mono font-bold">{inv.invoiceNumber}</td>
                    <td className="p-2.5">{inv.client?.fullName}</td>
                    <td className="p-2.5">{inv.description}</td>
                    <td className="p-2.5 font-black">₹{inv.totalAmount}</td>
                    <td className="p-2.5 font-bold">{inv.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 10: SUPPORT TICKETS */}
      {tab === 'tickets' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateTicket} className="bg-white rounded-xl border border-slate-200 p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold mb-1">Client *</label>
              <select
                required
                value={newTicketClientId}
                onChange={(e) => setNewTicketClientId(e.target.value)}
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs bg-white"
              >
                <option value="">Select Client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Subject *</label>
              <input
                required
                value={newTicketSubject}
                onChange={(e) => setNewTicketSubject(e.target.value)}
                placeholder="SSL / CMS Assistance"
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Details *</label>
              <input
                required
                value={newTicketDesc}
                onChange={(e) => setNewTicketDesc(e.target.value)}
                placeholder="Issue description..."
                className="w-full px-2.5 py-2 rounded border border-slate-300 text-xs"
              />
            </div>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#ED1C2E] text-white text-xs font-bold">
              + Create Ticket
            </button>
          </form>

          <div className="bg-white rounded-xl border border-slate-200 p-5 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 uppercase">
                <tr>
                  <th className="p-2.5">Ticket #</th>
                  <th className="p-2.5">Client</th>
                  <th className="p-2.5">Subject</th>
                  <th className="p-2.5">Priority</th>
                  <th className="p-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tickets.map((t) => (
                  <tr key={t.id}>
                    <td className="p-2.5 font-mono font-bold">{t.ticketCode}</td>
                    <td className="p-2.5">{t.client?.fullName}</td>
                    <td className="p-2.5 font-bold">{t.subject}</td>
                    <td className="p-2.5">{t.priority}</td>
                    <td className="p-2.5 font-bold">{t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 11: REPORTS */}
      {tab === 'reports' && reports && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-extrabold text-[#171F50] mb-3">Leads by Status</h3>
            <ul className="space-y-2 text-xs">
              {(reports.leadsByStatus || []).map((r: any) => (
                <li key={r.status} className="flex justify-between font-bold">
                  <span>{r.status}</span>
                  <span>{r._count?.id || 0}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-extrabold text-[#171F50] mb-3">PRGI Cases by Internal Stage</h3>
            <ul className="space-y-2 text-xs">
              {(reports.prgiByStage || []).map((r: any) => (
                <li key={r.currentStage} className="flex justify-between font-bold">
                  <span>{r.currentStage}</span>
                  <span>{r._count?.id || 0}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* TAB 12: SETTINGS */}
      {tab === 'settings' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-3 text-xs text-slate-700">
          <h3 className="text-base font-extrabold text-[#171F50]">BN Media Consultancy Settings</h3>
          <p>
            • PRGI Reference URL:{' '}
            <a href="https://prgi.gov.in/en/guidelines/title-registration" target="_blank" rel="noreferrer" className="text-[#202A72] underline font-bold">
              https://prgi.gov.in/en/guidelines/title-registration
            </a>
          </p>
          <p>• Security Policy: Portal passwords are never collected or stored. Sensitive client identity documents are restricted to SUPER_ADMIN &amp; ADMIN roles.</p>
          <p>• Public Landing Route: <Link href="/media-consultancy" className="text-[#ED1C2E] font-bold underline">/media-consultancy</Link></p>
        </div>
      )}
    </div>
  );
}
