import { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  IndianRupee,
  CheckCircle,
  ArrowDownRight,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Clock,
  AlertCircle,
  XCircle,
  X,
  Building2,
  Smartphone,
  Copy,
  Check,
  Receipt,
  ShieldCheck,
  Loader2,
  Eye
} from 'lucide-react';
import api from '../../utils/api';
import TrainerFinancialsTabs from '../../components/Trainer/TrainerFinancialsTabs';

interface WithdrawalRecord {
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
  requestedAt: string;
  processedAt?: string;
  ownerResponse?: string;
  rejectionReason?: string;
}

const TrainerEarnings = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Withdrawal records & state
  const [withdrawals, setWithdrawals] = useState<WithdrawalRecord[]>([]);
  const [withdrawalsLoading, setWithdrawalsLoading] = useState(true);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<WithdrawalRecord | null>(null);

  // Withdrawal modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'UPI' | 'Bank Transfer'>('UPI');
  const [upiId, setUpiId] = useState('');
  const [upiName, setUpiName] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');

  // Submit & feedback states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; message: string; txnId?: string } | null>(null);
  const [copiedTxnId, setCopiedTxnId] = useState<string | null>(null);

  const fetchEarnings = useCallback(async () => {
    try {
      const res = await api.get('/trainer-payments/my-earnings', { skipCache: true } as any);
      setData(res.data);
    } catch {
      /* silent */
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchWithdrawals = useCallback(async (showSpinner = false) => {
    try {
      if (showSpinner) setWithdrawalsLoading(true);
      const res = await api.get('/trainer-payments/my-withdrawals', { skipCache: true } as any);
      if (res.data?.withdrawals) {
        setWithdrawals(res.data.withdrawals);
      }
    } catch {
      /* silent */
    } finally {
      setWithdrawalsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      await Promise.all([fetchEarnings(), fetchWithdrawals(false)]);
    };
    if (active) {
      void loadInitial();
    }

    const interval = setInterval(() => {
      void fetchEarnings();
      void fetchWithdrawals(false);
    }, 15000);
    const onFocus = () => {
      void fetchEarnings();
      void fetchWithdrawals(false);
    };
    window.addEventListener('focus', onFocus);
    return () => {
      active = false;
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchEarnings, fetchWithdrawals]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [toast]);

  const availableBalance = Number(data?.trainer?.availableBalance) || 0;

  const handleOpenModal = () => {
    setFormError(null);
    setAmount('');
    setBankName('');
    setAccountNumber('');
    setAccountHolder('');
    setIfscCode('');
    setUpiId('');
    setUpiName('');
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    if (isSubmitting) return;
    setIsModalOpen(false);
    setFormError(null);
  };

  const handleCopyTxn = (txnId: string) => {
    navigator.clipboard.writeText(txnId);
    setCopiedTxnId(txnId);
    setTimeout(() => setCopiedTxnId(null), 2000);
  };

  const maskDestination = (item: WithdrawalRecord) => {
    if (item.withdrawalMethod === 'UPI' || item.upiDetails?.upiId) {
      const upi = item.upiDetails?.upiId || '';
      if (!upi.includes('@')) return upi;
      const [u, handle] = upi.split('@');
      if (u.length <= 2) return `${u[0]}*@${handle}`;
      const masked = `${u[0]}${'*'.repeat(Math.max(2, u.length - 2))}${u[u.length - 1]}`;
      return `${masked}@${handle}`;
    }
    if (item.withdrawalMethod === 'Bank Transfer' || item.bankDetails?.accountNumber) {
      const acc = item.bankDetails?.accountNumber || '';
      const last4 = acc.slice(-4);
      const bName = item.bankDetails?.bankName ? ` (${item.bankDetails.bankName})` : '';
      return `•••• ${last4}${bName}`;
    }
    return '—';
  };

  const getStatusBadge = (status: string) => {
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
    if (s === 'successful' || s === 'completed' || s === 'approved') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle size={12} className="text-emerald-600" />
          Approved &amp; Paid
        </span>
      );
    }
    if (s === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle size={12} className="text-rose-600" />
          Rejected
        </span>
      );
    }
    if (s === 'failed' || s === 'cancelled') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle size={12} className="text-rose-600" />
          Failed
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200">
        {status}
      </span>
    );
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const numAmount = Number(amount);
    if (!amount || isNaN(numAmount) || numAmount <= 0) {
      setFormError('Please enter a valid withdrawal amount greater than ₹0.');
      return;
    }

    if (numAmount > availableBalance) {
      setFormError(`Withdrawal amount (₹${numAmount.toLocaleString('en-IN')}) cannot exceed your available balance of ₹${availableBalance.toLocaleString('en-IN')}.`);
      return;
    }

    if (method === 'UPI') {
      const trimmedUpi = upiId.trim();
      if (!trimmedUpi || !/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(trimmedUpi)) {
        setFormError('Please enter a valid UPI ID (e.g. yourname@okhdfcbank or mobile@upi).');
        return;
      }
    } else if (method === 'Bank Transfer') {
      if (!accountHolder.trim()) {
        setFormError('Please enter the Account Holder Name.');
        return;
      }
      if (!bankName.trim() || !/^[A-Za-z\s]+$/.test(bankName.trim())) {
        setFormError('Please enter a valid Bank Name (letters and spaces only, e.g. HDFC BANK).');
        return;
      }
      const acc = accountNumber.trim();
      if (!acc || !/^\d{10,19}$/.test(acc)) {
        setFormError('Bank Account Number must be between 10 and 19 digits.');
        return;
      }
      const ifsc = ifscCode.trim().toUpperCase();
      if (!ifsc || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) {
        setFormError('Please enter a valid 11-character RBI IFSC code (e.g. HDFC0001234).');
        return;
      }
    }

    setIsSubmitting(true);

    try {
      const payload: any = {
        amount: numAmount,
        withdrawalMethod: method
      };

      if (method === 'UPI') {
        payload.upiDetails = {
          upiId: upiId.trim(),
          upiName: upiName.trim() || undefined
        };
      } else {
        payload.bankDetails = {
          accountHolder: accountHolder.trim(),
          bankName: bankName.trim().toUpperCase(),
          accountNumber: accountNumber.trim(),
          ifscCode: ifscCode.trim().toUpperCase()
        };
      }

      const res = await api.post('/trainer-payments/withdraw', payload);

      if (res.data?.success) {
        // Immediate balance update on UI
        const updatedBal = res.data.availableBalance !== undefined
          ? res.data.availableBalance
          : Math.max(0, availableBalance - numAmount);

        setData((prev: any) => ({
          ...prev,
          trainer: {
            ...prev?.trainer,
            availableBalance: updatedBal,
            pendingWithdrawal: (Number(prev?.trainer?.pendingWithdrawal) || 0) + numAmount
          }
        }));

        // Immediately prepend newly created withdrawal transaction
        if (res.data.withdrawal) {
          setWithdrawals((prev) => [res.data.withdrawal, ...prev]);
        } else {
          fetchWithdrawals();
        }

        // Close modal and show feedback
        setIsModalOpen(false);
        setToast({
          type: 'success',
          message: `Withdrawal of ₹${numAmount.toLocaleString('en-IN')} submitted successfully! Your payout is now processing.`,
          txnId: res.data.withdrawal?.transactionId
        });
      } else {
        setFormError(res.data?.message || 'Failed to process withdrawal request.');
      }
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Server error while submitting withdrawal. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-10 h-10 border-4 border-[#FDBA74] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const fee = data?.currentFee;
  const cycleSuffix = (cycle: string) => {
    const m: Record<string, string> = { 'Per Session': '/ Session', 'Weekly': '/ Week', 'Monthly': '/ Month', 'Custom': '' };
    return m[cycle] || '';
  };

  return (
    <div className="w-full space-y-8">
      <TrainerFinancialsTabs />

      {/* Toast Alert */}
      {toast && (
        <div
          className={`p-4 rounded-2xl flex items-start justify-between gap-3 shadow-md border ${toast.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
            : 'bg-rose-50 border-rose-200 text-rose-900'
            } animate-fadeIn`}
        >
          <div className="flex items-start gap-3">
            {toast.type === 'success' ? (
              <CheckCircle className="text-emerald-600 shrink-0 mt-0.5" size={20} />
            ) : (
              <AlertCircle className="text-rose-600 shrink-0 mt-0.5" size={20} />
            )}
            <div>
              <p className="font-semibold text-sm">{toast.message}</p>
              {toast.txnId && (
                <p className="text-xs text-emerald-700 mt-1 font-mono">
                  Transaction ID: <span className="font-bold">{toast.txnId}</span>
                </p>
              )}
            </div>
          </div>
          <button
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-600 p-1 transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Header with Withdraw Money Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827]">Earnings &amp; Balance</h1>
          <p className="text-[#64748B] text-sm mt-1">Your earnings overview, self-service withdrawal, and payout status</p>
        </div>
        <button
          onClick={handleOpenModal}
          disabled={availableBalance <= 0}
          className={`px-5 py-2.5 rounded-xl font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition-all shrink-0 ${availableBalance > 0
            ? 'bg-[#EA580C] hover:bg-[#C2410C] text-white hover:shadow-md cursor-pointer'
            : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
            }`}
          title={availableBalance <= 0 ? 'No available balance to withdraw' : 'Withdraw your available earnings'}
        >
          <Wallet size={17} />
          <span>Withdraw Money</span>
        </button>
      </div>

      {fee ? (
        /* Flowchart zigzag layout */
        <div className="max-w-3xl mx-auto py-2 w-full">
          <div className="relative flex flex-col items-center gap-0">

            {/* ── Step 1: LEFT ── */}
            <div className="w-full flex justify-start">
              <div className="w-[55%] bg-[#FFFFFF] border-2 border-[#FFEDD5] rounded-2xl p-6 shadow-md relative">
                {/* Step badge */}
                <span className="absolute -top-3 -left-3 w-8 h-8 bg-[#C2410C] text-white font-bold text-xs rounded-full flex items-center justify-center shadow">1</span>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] flex items-center justify-center">
                    <IndianRupee size={18} className="text-[#EA580C]" />
                  </div>
                  <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Current Fee (Net Payable)</p>
                </div>
                <div className="flex items-end gap-2">
                  <span className="text-3xl font-bold text-[#111827]">₹{(fee.netAmount || fee.feeAmount)?.toLocaleString('en-IN')}</span>
                  <span className="text-[#64748B] text-sm mb-0.5">{cycleSuffix(fee.billingCycle)}</span>
                </div>
                <p className="text-xs text-[#64748B] mt-1.5">{fee.trainingType}</p>
              </div>
            </div>

            {/* Arrow 1 → 2 (right-pointing down-right) */}
            <div className="w-full flex justify-center items-center py-2 relative h-14">
              <div className="absolute left-[27%] top-0 h-full w-px bg-[#FFF7ED] border-l-2 border-dashed border-[#FFEDD5]" />
              <div className="absolute left-[27%] bottom-0 w-[46%] h-px border-b-2 border-dashed border-[#FFEDD5]" />
              <div className="absolute right-[27%] bottom-0 h-1/2 w-px border-l-2 border-dashed border-[#FFEDD5]" />
              <div className="absolute right-[24%] bottom-1 bg-[#FFF7ED] rounded-full p-1">
                <ArrowDownRight size={16} className="text-[#EA580C]" />
              </div>
            </div>

            {/* ── Step 2: RIGHT ── */}
            <div className="w-full flex justify-end">
              <div className="w-[55%] bg-[#FFFFFF] border-2 border-green-500/30 rounded-2xl p-6 shadow-md relative">
                <span className="absolute -top-3 -right-3 w-8 h-8 bg-green-600 text-white text-xs font-bold rounded-full flex items-center justify-center shadow">2</span>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-green-50 flex items-center justify-center">
                    <CheckCircle size={18} className="text-green-600" />
                  </div>
                  <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Total Earned</p>
                </div>
                <p className="text-3xl font-bold text-[#111827]">₹{(data?.trainer?.totalEarnings || 0).toLocaleString('en-IN')}</p>
                <p className="text-xs text-[#64748B] mt-2">All time payments received</p>
              </div>
            </div>

            {/* Arrow 2 → 3 (left-pointing down-left) */}
            <div className="w-full flex justify-center items-center py-2 relative h-14">
              <div className="absolute right-[27%] top-0 h-full w-px border-l-2 border-dashed border-[#E2E8F0]/40" />
              <div className="absolute right-[27%] bottom-0 w-[46%] h-px border-b-2 border-dashed border-[#E2E8F0]/40" />
              <div className="absolute left-[27%] bottom-0 h-1/2 w-px border-l-2 border-dashed border-[#E2E8F0]/40" />
              <div className="absolute left-[24%] bottom-1 bg-[#F8FAFC] rounded-full p-1">
                <ArrowDownLeft size={16} className="text-[#EA580C]" />
              </div>
            </div>

            {/* ── Step 3: LEFT (Available Balance + Withdraw CTA) ── */}
            <div className="w-full flex justify-start">
              <div className="w-[55%] bg-[#FFFFFF] border-2 border-[#E2E8F0]/30 rounded-2xl p-6 shadow-md relative">
                <span className="absolute -top-3 -left-3 w-8 h-8 bg-[#C2410C] text-white font-bold text-xs rounded-full flex items-center justify-center shadow">3</span>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-[#FFF7ED] flex items-center justify-center">
                      <IndianRupee size={18} className="text-[#EA580C]" />
                    </div>
                    <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Available Balance</p>
                  </div>
                </div>
                <p className="text-3xl font-bold text-[#111827]">₹{availableBalance.toLocaleString('en-IN')}</p>
                <p className="text-xs text-[#64748B] mt-2 flex items-center gap-1.5">
                  <CheckCircle size={14} className="text-green-600 inline shrink-0" />
                  <span>Settled via gym owner • Ready for withdrawal</span>
                </p>

                {/* In-Card Withdraw CTA Button */}
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                  <button
                    onClick={handleOpenModal}
                    disabled={availableBalance <= 0}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all ${availableBalance > 0
                      ? 'bg-[#EA580C] hover:bg-[#C2410C] text-white cursor-pointer'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                      }`}
                  >
                    <ArrowUpRight size={15} />
                    <span>Withdraw Money</span>
                  </button>
                  {availableBalance <= 0 && (
                    <span className="text-[11px] text-slate-400 italic">No balance available</span>
                  )}
                </div>
              </div>
            </div>

          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
              <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Total Earnings</p>
              <p className="text-3xl font-bold text-[#111827] mt-2">₹{(data?.trainer?.totalEarnings || 0).toLocaleString('en-IN')}</p>
              <p className="text-xs text-[#64748B] mt-1">All time payments received</p>
            </div>
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
              <div>
                <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Available Balance</p>
                <p className="text-3xl font-bold text-[#111827] mt-2">₹{availableBalance.toLocaleString('en-IN')}</p>
                <p className="text-xs text-[#64748B] mt-1 flex items-center gap-1.5">
                  <CheckCircle size={14} className="text-green-600 inline shrink-0" />
                  <span>Settled via gym owner</span>
                </p>
              </div>
              <button
                onClick={handleOpenModal}
                disabled={availableBalance <= 0}
                className={`mt-4 px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all ${availableBalance > 0
                  ? 'bg-[#EA580C] hover:bg-[#C2410C] text-white cursor-pointer'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  }`}
              >
                <ArrowUpRight size={15} />
                <span>Withdraw Money</span>
              </button>
            </div>
            <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-5 shadow-sm">
              <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Pending Earnings</p>
              <p className="text-3xl font-bold text-[#111827] mt-2">₹{(data?.trainer?.pendingWithdrawal || 0).toLocaleString('en-IN')}</p>
              <p className="text-xs text-[#64748B] mt-1">Withdrawals in processing</p>
            </div>
          </div>
          <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-8 text-center shadow-sm">
            <TrendingUp size={36} className="mx-auto text-[#CBD5E1] mb-2" />
            <h3 className="text-base font-semibold text-[#111827]">No Fee Configured</h3>
            <p className="text-[#64748B] text-sm mt-1">No active fee schedule configured yet, but you can withdraw any available earnings directly.</p>
          </div>
        </div>
      )}

      {/* ── Withdrawal History Section ── */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FFF7ED] flex items-center justify-center shrink-0">
              <Receipt size={20} className="text-[#EA580C]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#111827]">Withdrawal History</h2>
              <p className="text-xs text-[#64748B] mt-0.5">Permanent log of self-service withdrawal transactions</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-[#64748B]">
            <span className="font-medium">Total Withdrawn:</span>
            <span className="font-bold text-[#111827] text-sm">
              ₹{(data?.trainer?.withdrawnAmount || withdrawals.filter(w => ['Successful', 'Completed', 'Approved'].includes(w.status)).reduce((s, w) => s + w.amount, 0)).toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {withdrawalsLoading ? (
          <div className="flex items-center justify-center py-14">
            <div className="w-8 h-8 border-4 border-[#FDBA74] border-t-transparent rounded-full animate-spin" />
          </div>
        ) : withdrawals.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-14 h-14 bg-slate-50 border border-slate-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <Receipt size={24} className="text-slate-300" />
            </div>
            <p className="text-sm font-semibold text-[#111827]">No withdrawals yet</p>
            <p className="text-xs text-[#64748B] mt-1">When you request a withdrawal, your transaction history will appear here.</p>
            {availableBalance > 0 && (
              <button
                onClick={handleOpenModal}
                className="mt-4 px-4 py-2 bg-[#EA580C] hover:bg-[#C2410C] text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <Wallet size={14} />
                <span>Withdraw Money Now</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-[#64748B] text-xs uppercase tracking-wider font-semibold">
                  <th className="py-3 px-3">Transaction ID</th>
                  <th className="py-3 px-3">Date &amp; Time</th>
                  <th className="py-3 px-3">Amount</th>
                  <th className="py-3 px-3">Method &amp; Destination</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {withdrawals.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50/70 transition-colors">
                    {/* Transaction ID */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-[#111827] bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                          {item.transactionId || `TXN-${item._id.slice(-8).toUpperCase()}`}
                        </span>
                        <button
                          onClick={() => handleCopyTxn(item.transactionId || item._id)}
                          title="Copy Transaction ID"
                          className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded cursor-pointer"
                        >
                          {copiedTxnId === (item.transactionId || item._id) ? (
                            <Check size={13} className="text-emerald-600" />
                          ) : (
                            <Copy size={13} />
                          )}
                        </button>
                      </div>
                    </td>

                    {/* Date & Time */}
                    <td className="py-3.5 px-3 text-xs text-[#64748B]">
                      {new Date(item.requestedAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                      })}
                    </td>

                    {/* Amount */}
                    <td className="py-3.5 px-3 font-bold text-[#111827]">
                      ₹{item.amount.toLocaleString('en-IN')}
                    </td>

                    {/* Method & Masked Destination */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2">
                        {item.withdrawalMethod === 'UPI' ? (
                          <span className="w-6 h-6 rounded-lg bg-purple-50 text-purple-700 flex items-center justify-center shrink-0 border border-purple-200">
                            <Smartphone size={13} />
                          </span>
                        ) : (
                          <span className="w-6 h-6 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 border border-blue-200">
                            <Building2 size={13} />
                          </span>
                        )}
                        <div>
                          <p className="text-xs font-semibold text-[#111827]">{item.withdrawalMethod}</p>
                          <p className="text-[11px] text-[#64748B] font-mono">{maskDestination(item)}</p>
                        </div>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-3 text-center">
                      {getStatusBadge(item.status)}
                    </td>

                    {/* Action: View Details */}
                    <td className="py-3.5 px-3 text-right">
                      <button
                        onClick={() => setSelectedWithdrawal(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FFF7ED] text-[#EA580C] hover:bg-[#EA580C] hover:text-white border border-[#FFEDD5] rounded-xl text-xs font-semibold transition-all shadow-xs cursor-pointer"
                        title="View full details"
                      >
                        <Eye size={13} />
                        <span>View Details</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Withdrawal Form Modal ── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-10 bg-black/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh] my-auto transform transition-all">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0 bg-white">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FFF7ED] flex items-center justify-center text-[#EA580C]">
                  <Wallet size={16} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#111827]">Withdraw Money</h3>
                  <p className="text-[11px] text-[#64748B]">Self-service transfer to your account</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={isSubmitting}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body with internal scroll */}
            <form onSubmit={handleWithdrawSubmit} autoComplete="off" className="flex flex-col flex-1 overflow-hidden">
              <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
                {/* Error Alert */}
                {formError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2 animate-fadeIn">
                    <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Available Balance Banner */}
                <div className="bg-[#FFF7ED] border border-[#FFEDD5] rounded-xl px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wide">Available Balance</p>
                    <p className="text-xl font-bold text-[#EA580C]">₹{availableBalance.toLocaleString('en-IN')}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                    <ShieldCheck size={12} />
                    Ready to Withdraw
                  </span>
                </div>

                {/* Withdrawal Amount Input */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#111827] uppercase tracking-wide">
                    Withdrawal Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">₹</span>
                    <input
                      type="number"
                      min="1"
                      max={availableBalance}
                      step="any"
                      name="wth_amount"
                      autoComplete="off"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="Enter amount to withdraw"
                      disabled={isSubmitting}
                      className="w-full pl-7 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm font-semibold text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C] focus:bg-white transition-all"
                    />
                  </div>

                  {/* Quick Preset Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {[500, 1000, 2000, 5000].map((preset) => (
                      <button
                        type="button"
                        key={preset}
                        disabled={isSubmitting || preset > availableBalance}
                        onClick={() => setAmount(String(preset))}
                        className={`text-xs px-2 py-0.5 rounded-md border transition-all ${Number(amount) === preset
                          ? 'bg-[#EA580C] text-white border-[#EA580C] font-bold'
                          : preset > availableBalance
                            ? 'bg-slate-50 text-slate-300 border-slate-100 cursor-not-allowed'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-[#EA580C] hover:text-[#EA580C]'
                          }`}
                      >
                        ₹{preset.toLocaleString('en-IN')}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={isSubmitting || availableBalance <= 0}
                      onClick={() => setAmount(String(availableBalance))}
                      className={`text-xs px-2 py-0.5 rounded-md border font-semibold transition-all ${Number(amount) === availableBalance && availableBalance > 0
                        ? 'bg-[#EA580C] text-white border-[#EA580C]'
                        : 'bg-[#FFF7ED] text-[#EA580C] border-[#FFEDD5] hover:bg-[#FFEDD5]'
                        }`}
                    >
                      Max (₹{availableBalance.toLocaleString('en-IN')})
                    </button>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#111827] uppercase tracking-wide">
                    Payment Method <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setMethod('UPI')}
                      className={`py-2 px-3 rounded-lg border flex items-center justify-center gap-2 text-xs font-semibold transition-all cursor-pointer ${method === 'UPI'
                        ? 'border-[#EA580C] bg-[#FFF7ED] text-[#EA580C] shadow-xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                      <Smartphone size={14} />
                      <span>UPI</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setMethod('Bank Transfer')}
                      className={`py-2 px-3 rounded-lg border flex items-center justify-center gap-2 text-xs font-semibold transition-all cursor-pointer ${method === 'Bank Transfer'
                        ? 'border-[#EA580C] bg-[#FFF7ED] text-[#EA580C] shadow-xs'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                      <Building2 size={14} />
                      <span>Bank Transfer</span>
                    </button>
                  </div>
                </div>

                {/* Method Specific Details */}
                {method === 'UPI' ? (
                  <div className="space-y-2.5 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                    <div>
                      <label className="block text-xs font-bold text-[#111827] mb-1">
                        UPI ID / VPA <span className="text-rose-500">*</span>
                      </label>
                      <input
                        type="text"
                        name="wth_upi_id"
                        autoComplete="off"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value.toLowerCase())}
                        placeholder="e.g. yourname@okhdfcbank, 9876543210@upi"
                        disabled={isSubmitting}
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                      />
                      <p className="text-[10px] text-[#64748B] mt-0.5">
                        Valid UPI address (e.g. name@bank, phone@upi)
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#64748B] mb-1">
                        Account / Display Name (Optional)
                      </label>
                      <input
                        type="text"
                        name="wth_upi_display_name"
                        autoComplete="off"
                        value={upiName}
                        onChange={(e) => setUpiName(e.target.value)}
                        placeholder="e.g. Naveen Kumar"
                        disabled={isSubmitting}
                        className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5 p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-[#111827] mb-1">
                          Account Holder <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          name="wth_account_holder"
                          autoComplete="off"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          value={accountHolder}
                          onChange={(e) => setAccountHolder(e.target.value)}
                          placeholder="e.g. Naveen Kumar"
                          disabled={isSubmitting}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#111827] mb-1">
                          Bank Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          name="wth_bank_institution"
                          autoComplete="off"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          value={bankName}
                          onChange={(e) => setBankName(e.target.value.toUpperCase())}
                          placeholder="e.g. HDFC BANK, SBI"
                          disabled={isSubmitting}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-bold text-[#111827] mb-1">
                          Account Number <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          name="wth_bank_account_number"
                          autoComplete="off"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          value={accountNumber}
                          onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                          placeholder="10-19 digits"
                          disabled={isSubmitting}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#111827] mb-1">
                          IFSC Code <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          name="wth_bank_ifsc"
                          autoComplete="off"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          value={ifscCode}
                          onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                          placeholder="e.g. HDFC0001234"
                          maxLength={11}
                          disabled={isSubmitting}
                          className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-xs uppercase text-[#111827] focus:outline-none focus:ring-2 focus:ring-[#EA580C]"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Informational notice */}
                <div className="text-[11px] text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-100 flex items-start gap-2">
                  <ShieldCheck size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    Self-service withdrawal deducted immediately upon submit. Payout is processed securely.
                  </span>
                </div>
              </div>

              {/* Action Buttons (Sticky Footer) */}
              <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-slate-100 bg-slate-50/50 shrink-0">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isSubmitting}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || availableBalance <= 0 || !amount || Number(amount) <= 0 || Number(amount) > availableBalance}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all ${isSubmitting || availableBalance <= 0 || !amount || Number(amount) <= 0 || Number(amount) > availableBalance
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-[#EA580C] hover:bg-[#C2410C] text-white cursor-pointer hover:shadow-md'
                    }`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle size={14} />
                      <span>Withdraw Now</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── View Withdrawal Details Modal ── */}
      {selectedWithdrawal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-xs overflow-y-auto animate-fadeIn">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col my-auto max-h-[85vh] transform transition-all">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 shrink-0 bg-white">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FFF7ED] flex items-center justify-center text-[#EA580C]">
                  <Receipt size={16} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#111827]">Withdrawal Details</h3>
                  <p className="text-[11px] text-[#64748B]">Complete payout transaction summary</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWithdrawal(null)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {/* Status Banner */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#64748B]">Status:</span>
                  {getStatusBadge(selectedWithdrawal.status)}
                </div>
                <div className="text-right">
                  <span className="font-mono text-[11px] text-slate-500">
                    {new Date(selectedWithdrawal.requestedAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric'
                    })}
                  </span>
                </div>
              </div>

              {/* Amount Banner */}
              <div className="bg-[#FFF7ED] border border-[#FFEDD5] rounded-xl p-4 text-center">
                <p className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">Withdrawal Amount</p>
                <p className="text-3xl font-extrabold text-[#EA580C] mt-1">₹{selectedWithdrawal.amount.toLocaleString('en-IN')}</p>
                <p className="text-[11px] text-slate-500 mt-1">Self-service payout request</p>
              </div>

              {/* Transaction & Destination Breakdown */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3 text-xs">
                {/* Transaction ID */}
                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                  <span className="text-slate-500 font-medium">Transaction ID</span>
                  <div className="flex items-center gap-1.5 font-mono font-bold text-[#111827]">
                    <span>{selectedWithdrawal.transactionId || `TXN-${selectedWithdrawal._id.slice(-8).toUpperCase()}`}</span>
                    <button
                      onClick={() => handleCopyTxn(selectedWithdrawal.transactionId || selectedWithdrawal._id)}
                      title="Copy Transaction ID"
                      className="text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                    >
                      {copiedTxnId === (selectedWithdrawal.transactionId || selectedWithdrawal._id) ? (
                        <Check size={13} className="text-emerald-600" />
                      ) : (
                        <Copy size={13} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Requested Date & Time */}
                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                  <span className="text-slate-500 font-medium">Requested At</span>
                  <span className="font-semibold text-[#111827]">
                    {new Date(selectedWithdrawal.requestedAt).toLocaleString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: true
                    })}
                  </span>
                </div>

                {/* Payment Method */}
                <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                  <span className="text-slate-500 font-medium">Payment Method</span>
                  <span className="inline-flex items-center gap-1 font-bold text-[#111827]">
                    {selectedWithdrawal.withdrawalMethod === 'UPI' ? (
                      <>
                        <Smartphone size={13} className="text-purple-600" />
                        <span>UPI Transfer</span>
                      </>
                    ) : (
                      <>
                        <Building2 size={13} className="text-blue-600" />
                        <span>Bank Transfer</span>
                      </>
                    )}
                  </span>
                </div>

                {/* Payment Destination Details */}
                {selectedWithdrawal.withdrawalMethod === 'UPI' ? (
                  <>
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                      <span className="text-slate-500 font-medium">UPI ID</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {selectedWithdrawal.upiDetails?.upiId || '—'}
                      </span>
                    </div>
                    {selectedWithdrawal.upiDetails?.upiName && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 font-medium">Display Name</span>
                        <span className="font-semibold text-[#111827]">{selectedWithdrawal.upiDetails.upiName}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                      <span className="text-slate-500 font-medium">Account Holder</span>
                      <span className="font-semibold text-[#111827]">
                        {selectedWithdrawal.bankDetails?.accountHolder || '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                      <span className="text-slate-500 font-medium">Bank Name</span>
                      <span className="font-semibold text-[#111827]">
                        {selectedWithdrawal.bankDetails?.bankName || '—'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-b border-slate-200/60 pb-2.5">
                      <span className="text-slate-500 font-medium">Account Number</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {maskDestination(selectedWithdrawal)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">IFSC Code</span>
                      <span className="font-mono font-semibold text-[#111827]">
                        {selectedWithdrawal.bankDetails?.ifscCode || '—'}
                      </span>
                    </div>
                  </>
                )}

                {selectedWithdrawal.payoutReference && (
                  <div className="flex items-center justify-between border-t border-slate-200/60 pt-2.5">
                    <span className="text-slate-500 font-medium">Payout / UTR Reference</span>
                    <span className="font-mono font-bold text-[#EA580C]">
                      {selectedWithdrawal.payoutReference}
                    </span>
                  </div>
                )}
              </div>

              {/* Status Note */}
              <div className="text-[11px] text-slate-500 bg-slate-50 p-3 rounded-xl border border-slate-100 flex items-start gap-2">
                <ShieldCheck size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {String(selectedWithdrawal.status).toLowerCase() === 'processing' || String(selectedWithdrawal.status).toLowerCase() === 'pending'
                    ? 'This withdrawal request is currently in processing. Payout will be disbursed directly to the designated account.'
                    : ['successful', 'completed', 'approved'].includes(String(selectedWithdrawal.status).toLowerCase())
                    ? 'This payout has been completed and disbursed to the registered payment destination.'
                    : 'This withdrawal request could not be completed.'}
                </span>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setSelectedWithdrawal(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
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

export default TrainerEarnings;
