import { useState, useEffect, useCallback } from 'react';
import {
  IndianRupee,
  CheckCircle,
  XCircle,
  Clock,
  Search,
  Filter,
  Wallet,
  Building2,
  Smartphone,
  Eye,
  X,
  MessageSquare,
  Copy,
  Check,
  Loader2,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../utils/api';
import TrainerNavigationTabs from '../../components/GymAdmin/TrainerNavigationTabs';

interface WithdrawalRequest {
  _id: string;
  transactionId?: string;
  payoutReference?: string;
  amount: number;
  withdrawalMethod: 'Bank Transfer' | 'UPI';
  bankDetails?: {
    accountHolder?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
  };
  upiDetails?: {
    upiId?: string;
    upiName?: string;
  };
  status: 'Pending' | 'Approved' | 'Processing' | 'Completed' | 'Successful' | 'Failed' | 'Rejected' | 'Cancelled';
  ownerResponse?: string;
  rejectionReason?: string;
  requestedAt: string;
  processedAt?: string;
  updatedAt?: string;
  trainerId?: {
    _id: string;
    name?: string;
    email?: string;
    profilePhoto?: string;
    phone?: string;
    specialization?: string;
  };
}

const isPendingState = (status?: string) => {
  const s = String(status || '').toLowerCase();
  return s === 'pending' || s === 'processing';
};

const isApprovedState = (status?: string) => {
  const s = String(status || '').toLowerCase();
  return s === 'approved' || s === 'completed' || s === 'successful';
};

const isRejectedState = (status?: string) => {
  const s = String(status || '').toLowerCase();
  return s === 'rejected' || s === 'failed' || s === 'cancelled';
};

const GymAdminWithdrawalRequests = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [methodFilter, setMethodFilter] = useState('All');

  // Action / Response Modal state
  const [actionModal, setActionModal] = useState<{
    request: WithdrawalRequest;
    action: 'approve' | 'pending' | 'reject';
  } | null>(null);
  const [responseNote, setResponseNote] = useState('');
  const [payoutRef, setPayoutRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // View Details Modal state
  const [selectedRequest, setSelectedRequest] = useState<WithdrawalRequest | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4500);
  };

  const handleCopy = (val: string) => {
    if (!val) return;
    navigator.clipboard.writeText(val);
    setCopiedId(val);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const branchId = user?.branchId;
  const fetchRequests = useCallback(async () => {
    try {
      const branchParam = branchId ? `?branchId=${branchId}` : '';
      const res = await api.get(`/trainer-payments/withdrawals${branchParam}`, { skipCache: true } as any);
      setRequests(res.data?.requests || []);
    } catch (err) {
      console.error('Failed to fetch withdrawal requests', err);
    } finally {
      setLoading(false);
    }
  }, [branchId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (active) await fetchRequests();
    };
    void load();
    const interval = setInterval(() => void fetchRequests(), 15000);
    const onFocus = () => void fetchRequests();
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchRequests]);

  const openActionModal = (request: WithdrawalRequest, action: 'approve' | 'pending' | 'reject') => {
    setActionModal({ request, action });
    setResponseNote(
      action === 'approve'
        ? 'Withdrawal approved and payout processed.'
        : action === 'pending'
        ? 'Withdrawal request is marked as pending and under review.'
        : ''
    );
    setPayoutRef(request.payoutReference || '');
  };

  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;

    const { request, action } = actionModal;
    const trimmedNote = responseNote.trim();
    const trimmedRef = payoutRef.trim();

    if (action === 'reject' && !trimmedNote) {
      showToast('Please enter a reason or response for rejecting this withdrawal.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (action === 'approve') {
        await api.put(`/trainer-payments/withdrawals/${request._id}/approve`, {
          status: 'Completed',
          payoutReference: trimmedRef || undefined,
          ownerResponse: trimmedNote || 'Approved & Paid by Gym Owner',
          notes: trimmedNote || undefined
        });
        showToast(`Approved withdrawal of ₹${request.amount.toLocaleString('en-IN')} for ${request.trainerId?.name || 'trainer'}.`);
      } else if (action === 'pending') {
        await api.put(`/trainer-payments/withdrawals/${request._id}/pending`, {
          status: 'Pending',
          ownerResponse: trimmedNote || 'Marked as Pending by Gym Owner',
          notes: trimmedNote || undefined
        });
        showToast(`Marked withdrawal of ₹${request.amount.toLocaleString('en-IN')} as Pending and updated ${request.trainerId?.name || 'trainer'}.`);
      } else {
        await api.put(`/trainer-payments/withdrawals/${request._id}/reject`, {
          status: 'Rejected',
          rejectionReason: trimmedNote,
          ownerResponse: trimmedNote,
          notes: trimmedNote
        });
        showToast(`Rejected withdrawal request and refunded ₹${request.amount.toLocaleString('en-IN')} to trainer's available balance.`);
      }
      setActionModal(null);
      await fetchRequests();
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Failed to update withdrawal status', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredRequests = requests.filter((req) => {
    const q = search.toLowerCase().trim();
    const trainerName = (req.trainerId?.name || '').toLowerCase();
    const trainerEmail = (req.trainerId?.email || '').toLowerCase();
    const txnId = (req.transactionId || '').toLowerCase();
    const matchSearch = !q || trainerName.includes(q) || trainerEmail.includes(q) || txnId.includes(q);

    const matchStatus =
      statusFilter === 'All' ||
      (statusFilter === 'Pending' && isPendingState(req.status)) ||
      (statusFilter === 'Approved' && isApprovedState(req.status)) ||
      (statusFilter === 'Rejected' && isRejectedState(req.status));

    const matchMethod = methodFilter === 'All' || req.withdrawalMethod === methodFilter;
    return matchSearch && matchStatus && matchMethod;
  });

  const pendingList = requests.filter((r) => isPendingState(r.status));
  const pendingTotal = pendingList.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const completedList = requests.filter((r) => isApprovedState(r.status));
  const completedTotal = completedList.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  const renderStatusBadge = (status: string) => {
    const s = String(status || '').toLowerCase();
    if (s === 'pending') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <Clock size={12} className="text-amber-600" />
          Pending
        </span>
      );
    }
    if (s === 'processing') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          <Clock size={12} className="animate-pulse text-amber-600" />
          Processing
        </span>
      );
    }
    if (isApprovedState(status)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle size={12} className="text-emerald-600" />
          Approved &amp; Paid
        </span>
      );
    }
    if (isRejectedState(status)) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle size={12} className="text-rose-600" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
        {status}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <TrainerNavigationTabs />

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-5 py-3.5 rounded-xl text-sm font-medium shadow-xl border flex items-center gap-2.5 ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : 'bg-rose-50 border-rose-300 text-rose-900'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle size={18} className="text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle size={18} className="text-rose-600 shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header + Summary Metrics */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] flex items-center gap-2.5">
            <Wallet size={24} className="text-[#EA580C]" />
            Trainer Withdrawal Requests
          </h1>
          <p className="text-sm text-[#64748B] mt-1">
            Trainer self-service withdrawal requests appear here automatically. Your approval or response syncs straight to the trainer dashboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-amber-50 border border-amber-200 px-4 py-2 rounded-xl text-right">
            <p className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">
              Pending ({pendingList.length})
            </p>
            <p className="text-lg font-bold text-amber-800">₹{pendingTotal.toLocaleString('en-IN')}</p>
          </div>
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] px-4 py-2 rounded-xl text-right shadow-xs">
            <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
              Total Paid Out ({completedList.length})
            </p>
            <p className="text-lg font-bold text-[#EA580C]">₹{completedTotal.toLocaleString('en-IN')}</p>
          </div>
        </div>
      </div>

      {/* Filters & Refresh */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-xs">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search trainer or TXN ID..."
            className="w-full pl-9 pr-4 py-2 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl text-sm text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
          />
        </div>

        <div className="flex items-center gap-2 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl px-3 py-2">
          <Filter size={14} className="text-[#64748B]" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-transparent text-sm text-[#111827] focus:outline-none cursor-pointer"
          >
            <option value="All">All Status</option>
            <option value="Pending">Pending Review</option>
            <option value="Approved">Approved &amp; Paid</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div className="flex items-center gap-2 bg-[#FFFFFF] border border-[#E2E8F0] rounded-xl px-3 py-2">
          <Filter size={14} className="text-[#64748B]" />
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="bg-transparent text-sm text-[#111827] focus:outline-none cursor-pointer"
          >
            <option value="All">All Methods</option>
            <option value="UPI">UPI</option>
            <option value="Bank Transfer">Bank Transfer</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="w-8 h-8 border-4 border-[#FDBA74] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="p-14 text-center">
            <IndianRupee size={42} className="mx-auto text-[#CBD5E1] mb-3" />
            <h3 className="text-base font-bold text-[#111827]">No Withdrawal Requests Found</h3>
            <p className="text-[#64748B] text-sm mt-1">
              {requests.length === 0
                ? 'When trainers withdraw from their available balance, their requests will automatically appear here.'
                : 'Try adjusting your search or filter criteria.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] text-xs font-bold uppercase tracking-wider">
                  <th className="py-3.5 px-4 w-14 text-center">S.No</th>
                  <th className="py-3.5 px-4">Date &amp; TXN ID</th>
                  <th className="py-3.5 px-4">Trainer</th>
                  <th className="py-3.5 px-4">Amount</th>
                  <th className="py-3.5 px-4">Payout Destination</th>
                  <th className="py-3.5 px-4 text-center">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {filteredRequests.map((req, index) => {
                  return (
                    <tr key={req._id} className="hover:bg-[#FFF7ED]/60 transition-colors">
                      <td className="py-3.5 px-4 text-center font-bold text-xs text-[#64748B]">
                        {index + 1}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-xs font-semibold text-[#111827]">
                          {new Date(req.requestedAt).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true
                          })}
                        </p>
                        <span className="font-mono text-[11px] text-[#64748B] bg-slate-100 px-1.5 py-0.5 rounded mt-1 inline-block">
                          {req.transactionId || `TXN-${req._id.slice(-8).toUpperCase()}`}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-[#FFF7ED] border border-[#FFEDD5] flex items-center justify-center text-[#C2410C] font-bold text-xs shrink-0 overflow-hidden">
                            {req.trainerId?.profilePhoto ? (
                              <img src={req.trainerId.profilePhoto} alt="" className="w-full h-full object-cover" />
                            ) : (
                              req.trainerId?.name?.[0] || 'T'
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#111827] truncate">{req.trainerId?.name || 'Trainer'}</p>
                            <p className="text-xs text-[#64748B] truncate">{req.trainerId?.email || ''}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-bold text-[#111827] whitespace-nowrap">
                        ₹{Number(req.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-start gap-2">
                          {req.withdrawalMethod === 'UPI' ? (
                            <span className="w-6 h-6 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0 border border-purple-200 mt-0.5">
                              <Smartphone size={12} />
                            </span>
                          ) : (
                            <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 border border-blue-200 mt-0.5">
                              <Building2 size={12} />
                            </span>
                          )}
                          <div className="text-xs">
                            <p className="font-semibold text-[#111827]">{req.withdrawalMethod}</p>
                            {req.withdrawalMethod === 'UPI' ? (
                              <p className="font-mono text-[11px] text-[#64748B]">{req.upiDetails?.upiId || '—'}</p>
                            ) : (
                              <p className="font-mono text-[11px] text-[#64748B]">
                                {req.bankDetails?.bankName || 'Bank'} • {req.bankDetails?.accountNumber ? `••••${req.bankDetails.accountNumber.slice(-4)}` : '—'}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        {renderStatusBadge(req.status)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {isPendingState(req.status) && (
                            <>
                              <button
                                type="button"
                                onClick={() => openActionModal(req, 'approve')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors shadow-2xs cursor-pointer"
                                title="Approve & Respond"
                              >
                                <CheckCircle size={13} />
                                <span>Approve</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openActionModal(req, 'pending')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-500 text-amber-700 hover:text-white border border-amber-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                                title="Mark Pending & Respond"
                              >
                                <Clock size={13} />
                                <span>Pending</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openActionModal(req, 'reject')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                                title="Reject & Respond"
                              >
                                <XCircle size={13} />
                                <span>Reject</span>
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedRequest(req)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#FFF7ED] text-[#EA580C] hover:bg-[#EA580C] hover:text-white border border-[#FFEDD5] rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                            title="View Full Withdrawal Details"
                          >
                            <Eye size={13} />
                            <span>View</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Approve / Reject Response Modal ── */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl max-w-md w-full shadow-2xl overflow-hidden my-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    actionModal.action === 'approve'
                      ? 'bg-emerald-50 text-emerald-600'
                      : actionModal.action === 'pending'
                      ? 'bg-amber-50 text-amber-600'
                      : 'bg-rose-50 text-rose-600'
                  }`}
                >
                  {actionModal.action === 'approve' ? (
                    <CheckCircle size={18} />
                  ) : actionModal.action === 'pending' ? (
                    <Clock size={18} />
                  ) : (
                    <XCircle size={18} />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#111827]">
                    {actionModal.action === 'approve'
                      ? 'Approve & Pay Withdrawal'
                      : actionModal.action === 'pending'
                      ? 'Mark Withdrawal as Pending'
                      : 'Reject Withdrawal Request'}
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    {actionModal.request.trainerId?.name || 'Trainer'} • ₹{actionModal.request.amount.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setActionModal(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitResponse} className="p-5 space-y-4">
              {/* Destination Quick Preview */}
              <div className="p-3 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">Method:</span>
                  <span className="font-bold text-[#111827]">{actionModal.request.withdrawalMethod}</span>
                </div>
                {actionModal.request.withdrawalMethod === 'UPI' ? (
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">UPI ID:</span>
                    <span className="font-mono font-semibold text-[#111827]">{actionModal.request.upiDetails?.upiId || '—'}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Account Holder:</span>
                      <span className="font-semibold text-[#111827]">{actionModal.request.bankDetails?.accountHolder || '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">Bank / A/C:</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {actionModal.request.bankDetails?.bankName} • {actionModal.request.bankDetails?.accountNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#64748B]">IFSC:</span>
                      <span className="font-mono font-semibold text-[#111827]">{actionModal.request.bankDetails?.ifscCode || '—'}</span>
                    </div>
                  </>
                )}
              </div>

              {actionModal.action === 'approve' && (
                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1">
                    Payout / UTR Reference ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={payoutRef}
                    onChange={(e) => setPayoutRef(e.target.value)}
                    placeholder="e.g. UTR1234567890"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#111827] mb-1 flex items-center gap-1.5">
                  <MessageSquare size={13} className="text-[#EA580C]" />
                  <span>
                    {actionModal.action === 'approve'
                      ? 'Response Message to Trainer'
                      : actionModal.action === 'pending'
                      ? 'Pending Status Note to Trainer'
                      : 'Rejection Reason / Response *'}
                  </span>
                </label>
                <textarea
                  rows={3}
                  required={actionModal.action === 'reject'}
                  value={responseNote}
                  onChange={(e) => setResponseNote(e.target.value)}
                  placeholder={
                    actionModal.action === 'approve'
                      ? 'e.g. Payout transferred via UPI / NEFT.'
                      : actionModal.action === 'pending'
                      ? 'e.g. Verification in progress, payout will be processed soon.'
                      : 'Explain why the request was rejected (amount will be refunded to trainer)...'
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C] resize-none"
                />
                <p className="text-[11px] text-[#64748B] mt-1">
                  This response will appear immediately on the trainer's dashboard.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setActionModal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60 ${
                    actionModal.action === 'approve'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : actionModal.action === 'pending'
                      ? 'bg-amber-500 hover:bg-amber-600'
                      : 'bg-rose-600 hover:bg-rose-700'
                  }`}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : actionModal.action === 'approve' ? (
                    <>
                      <CheckCircle size={14} />
                      <span>Confirm Approval &amp; Send Response</span>
                    </>
                  ) : actionModal.action === 'pending' ? (
                    <>
                      <Clock size={14} />
                      <span>Mark Pending &amp; Send Response</span>
                    </>
                  ) : (
                    <>
                      <XCircle size={14} />
                      <span>Confirm Rejection &amp; Refund</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── View Full Details Modal ── */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl max-w-md w-full shadow-2xl overflow-hidden my-auto max-h-[88vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="text-base font-bold text-[#111827]">Withdrawal Details</h3>
                <p className="text-xs text-[#64748B]">Full payout details &amp; response log</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1 text-xs">
              <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="font-semibold text-[#64748B]">Status:</span>
                {renderStatusBadge(selectedRequest.status)}
              </div>

              <div className="bg-[#FFF7ED] border border-[#FFEDD5] rounded-xl p-4 text-center">
                <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Requested Amount</p>
                <p className="text-3xl font-extrabold text-[#EA580C] mt-1">
                  ₹{Number(selectedRequest.amount || 0).toLocaleString('en-IN')}
                </p>
                <p className="text-xs text-[#111827] font-semibold mt-1">
                  {selectedRequest.trainerId?.name || 'Trainer'} ({selectedRequest.trainerId?.email || '—'})
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500">Transaction ID</span>
                  <div className="flex items-center gap-1.5 font-mono font-bold text-[#111827]">
                    <span>{selectedRequest.transactionId || `TXN-${selectedRequest._id.slice(-8).toUpperCase()}`}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(selectedRequest.transactionId || selectedRequest._id)}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {copiedId === (selectedRequest.transactionId || selectedRequest._id) ? (
                        <Check size={13} className="text-emerald-600" />
                      ) : (
                        <Copy size={13} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500">Requested At</span>
                  <span className="font-semibold text-[#111827]">
                    {new Date(selectedRequest.requestedAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true
                    })}
                  </span>
                </div>

                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                  <span className="text-slate-500">Method</span>
                  <span className="font-bold text-[#111827]">{selectedRequest.withdrawalMethod}</span>
                </div>

                {selectedRequest.withdrawalMethod === 'UPI' ? (
                  <>
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                      <span className="text-slate-500">UPI ID</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {selectedRequest.upiDetails?.upiId || '—'}
                      </span>
                    </div>
                    {selectedRequest.upiDetails?.upiName && (
                      <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                        <span className="text-slate-500">Display Name</span>
                        <span className="font-semibold text-[#111827]">{selectedRequest.upiDetails.upiName}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                      <span className="text-slate-500">Account Holder</span>
                      <span className="font-semibold text-[#111827]">{selectedRequest.bankDetails?.accountHolder || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                      <span className="text-slate-500">Bank Name</span>
                      <span className="font-semibold text-[#111827]">{selectedRequest.bankDetails?.bankName || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                      <span className="text-slate-500">Account Number</span>
                      <span className="font-mono font-semibold text-[#111827]">{selectedRequest.bankDetails?.accountNumber || '—'}</span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                      <span className="text-slate-500">IFSC Code</span>
                      <span className="font-mono font-semibold text-[#111827]">{selectedRequest.bankDetails?.ifscCode || '—'}</span>
                    </div>
                  </>
                )}

                {selectedRequest.payoutReference && (
                  <div className="flex items-center justify-between border-b border-slate-200/60 pb-2">
                    <span className="text-slate-500">Payout / UTR Ref</span>
                    <span className="font-mono font-bold text-[#EA580C]">{selectedRequest.payoutReference}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GymAdminWithdrawalRequests;
