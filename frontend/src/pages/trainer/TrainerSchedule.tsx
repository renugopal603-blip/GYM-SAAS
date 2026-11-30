import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Clock, Users, Plus, X, Calendar as CalendarIcon, Video,
  Loader2, Search, Filter, RefreshCw, ChevronRight,
  Eye, Mail, Phone, CheckCircle2, AlertTriangle
} from 'lucide-react';
import api from '../../utils/api';
import TrainerSchedulingTabs from '../../components/Trainer/TrainerSchedulingTabs';

const MONTHS_SHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const fmtDateFull = (d: string) => {
  if (!d) return '';
  const dt = new Date(d.split('T')[0]);
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString('en-IN', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
};

const fmtDay = (d: string) => {
  if (!d) return { day: '', mon: '' };
  const dt = new Date(d.split('T')[0]);
  return { day: dt.getDate().toString().padStart(2, '0'), mon: MONTHS_SHORT[dt.getMonth()].toUpperCase() };
};

const isToday = (d: string) => {
  if (!d) return false;
  const today = new Date();
  const dt = new Date(d.split('T')[0]);
  return dt.getDate() === today.getDate() && dt.getMonth() === today.getMonth() && dt.getFullYear() === today.getFullYear();
};

const isPast = (d: string) => {
  if (!d) return false;
  const today = new Date(); today.setHours(0,0,0,0);
  return new Date(d.split('T')[0]) < today;
};

const normalizeStatus = (s: string) => {
  if (['Confirmed','Upcoming','Approved'].includes(s)) return 'Confirmed';
  if (['Cancelled','Refunded','Refund Pending'].includes(s)) return 'Cancelled';
  return s;
};

const SESSION_TYPES = [
  '1-on-1 Personal Training', 'Group Training', '1-on-1 Online',
  'Consultation', 'Nutrition Session', 'Assessment',
];

const INPUT_CLS = 'w-full px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-xl focus:border-[#FDBA74] focus:outline-none bg-[#FFFFFF]';
const LABEL_CLS = 'block text-xs font-bold text-[#64748B] mb-1.5 uppercase tracking-wide';

interface SE {
  id: string; bookingId?: string; date: string; startTime: string; endTime?: string;
  type: string; client: string; clientEmail?: string; clientPhone?: string;
  clientPhoto?: string; clientId?: string; duration: string; mode: string;
  status: string; meetingLink?: string; notes?: string; sessionNotes?: any;
  rawSession?: any; isCustom?: boolean;
}

const TrainerSchedule = () => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sessions, setSessions] = useState<SE[]>([]);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState('All');
  const [filterDate, setFilterDate] = useState('All');
  const [kpiFilter, setKpiFilter] = useState<'today' | 'upcoming' | 'pending' | 'completed' | null>(null);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [detailModal, setDetailModal] = useState<SE | null>(null);
  const [addModal, setAddModal] = useState(false);

  const [addForm, setAddForm] = useState({
    type: '1-on-1 Personal Training', client: '', date: '',
    startTime: '09:00', endTime: '10:00', mode: 'Online', notes: '',
  });

  const fetchSessions = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true); else setLoading(true);
      const res = await api.get('/trainer-sessions/trainer');
      if (res.data.success) {
        const mapped: SE[] = (res.data.sessions || []).map((s: any) => ({
          id: s._id,
          bookingId: s.bookingId || s._id.slice(-6).toUpperCase(),
          date: s.date,
          startTime: s.startTime || '',
          endTime: s.endTime || '',
          type: s.mode === 'Online' ? '1-on-1 Online' : '1-on-1 Personal Training',
          client: s.customerId
            ? (s.customerId.firstName || '') + ' ' + (s.customerId.lastName || '')
            : 'Member',
          clientEmail: s.customerId?.email,
          clientPhone: s.customerId?.mobile,
          clientPhoto: s.customerId?.profilePhoto,
          clientId: s.customerId?._id,
          duration: s.duration ? (s.duration + ' min') : '60 min',
          mode: s.mode || 'Offline',
          status: normalizeStatus(s.status || 'Pending'),
          meetingLink: s.meetingLink,
          sessionNotes: s.sessionNotes,
          rawSession: s,
        }));
        mapped.sort((a, b) => {
          const da = new Date(a.date).getTime(), db = new Date(b.date).getTime();
          if (da !== db) return da - db;
          return a.startTime.localeCompare(b.startTime);
        });
        setSessions(mapped);
      }
    } catch (err) { console.error('Schedule fetch error', err); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { fetchSessions(); }, [fetchSessions]);

  const todayCount = useMemo(() => sessions.filter(s => isToday(s.date) && s.status !== 'Cancelled' && s.status !== 'Rejected').length, [sessions]);
  const upcomingCount = useMemo(() => sessions.filter(s => !isPast(s.date) && !isToday(s.date) && s.status !== 'Completed' && s.status !== 'Cancelled' && s.status !== 'Rejected').length, [sessions]);
  const pendingCount = useMemo(() => sessions.filter(s => s.status === 'Pending').length, [sessions]);
  const completedCount = useMemo(() => sessions.filter(s => s.status === 'Completed').length, [sessions]);

  const filtered = useMemo(() => sessions.filter(s => {
    if (kpiFilter === 'today') {
      if (!isToday(s.date) || s.status === 'Cancelled' || s.status === 'Rejected') return false;
    } else if (kpiFilter === 'upcoming') {
      if (isPast(s.date) || isToday(s.date) || s.status === 'Completed' || s.status === 'Cancelled' || s.status === 'Rejected') return false;
    } else if (kpiFilter === 'pending') {
      if (s.status !== 'Pending') return false;
    } else if (kpiFilter === 'completed') {
      if (s.status !== 'Completed') return false;
    }

    if (search) {
      const q = search.toLowerCase();
      if (!s.client.toLowerCase().includes(q) && !s.type.toLowerCase().includes(q) && !(s.bookingId || '').toLowerCase().includes(q)) return false;
    }
    if (filterMode !== 'All' && s.mode !== filterMode) return false;
    if (filterDate === 'Today' && !isToday(s.date)) return false;
    if (filterDate === 'This Week') {
      const now = new Date(); const day = now.getDay();
      const mon = new Date(now); mon.setDate(now.getDate() - (day === 0 ? 6 : day - 1)); mon.setHours(0,0,0,0);
      const sun = new Date(mon); sun.setDate(mon.getDate() + 6); sun.setHours(23,59,59,999);
      const dt = new Date(s.date); if (dt < mon || dt > sun) return false;
    }
    if (filterDate === 'This Month') {
      const now = new Date(); const dt = new Date(s.date);
      if (dt.getMonth() !== now.getMonth() || dt.getFullYear() !== now.getFullYear()) return false;
    }
    if (filterDate === 'Custom' && customFrom && customTo) {
      const dt = new Date(s.date.split('T')[0]);
      if (dt < new Date(customFrom) || dt > new Date(customTo)) return false;
    }
    return true;
  }), [sessions, kpiFilter, search, filterMode, filterDate, customFrom, customTo]);

  const handleAddCustomBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addForm.client.trim() || !addForm.date) { alert('Client name and date are required.'); return; }
    if (addForm.endTime <= addForm.startTime) { alert('End time must be after start time.'); return; }
    const newEvt: SE = {
      id: 'custom-' + Date.now(),
      date: addForm.date, startTime: addForm.startTime, endTime: addForm.endTime,
      type: addForm.type, client: addForm.client, duration: '60 min',
      mode: addForm.mode, status: 'Confirmed', notes: addForm.notes, isCustom: true,
    };
    setSessions(prev => [...prev, newEvt].sort((a, b) => {
      const da = new Date(a.date).getTime(), db = new Date(b.date).getTime();
      if (da !== db) return da - db;
      return a.startTime.localeCompare(b.startTime);
    }));
    setAddModal(false);
    setAddForm({ type: '1-on-1 Personal Training', client: '', date: '', startTime: '09:00', endTime: '10:00', mode: 'Online', notes: '' });
  };

  const summaryCards: {
    id: 'today' | 'upcoming' | 'pending' | 'completed';
    label: string;
    value: number;
    icon: any;
    color: string;
    activeBorder: string;
  }[] = [
    { id: 'today', label: "Today's Sessions", value: todayCount, icon: CalendarIcon, color: 'text-[#EA580C] bg-[#F8FAFC] border-[#E2E8F0]', activeBorder: 'border-[#EA580C] ring-2 ring-[#EA580C]/25 bg-[#FFF7ED]' },
    { id: 'upcoming', label: 'Upcoming', value: upcomingCount, icon: ChevronRight, color: 'text-[#EA580C] bg-[#F8FAFC] border-[#E2E8F0]', activeBorder: 'border-[#EA580C] ring-2 ring-[#EA580C]/25 bg-[#FFF7ED]' },
    { id: 'pending', label: 'Pending Requests', value: pendingCount, icon: AlertTriangle, color: 'text-amber-600 bg-amber-50 border-amber-200', activeBorder: 'border-amber-500 ring-2 ring-amber-500/25 bg-amber-50' },
    { id: 'completed', label: 'Completed', value: completedCount, icon: CheckCircle2, color: 'text-[#111827] bg-[#F8FAFC] border-[#E2E8F0]', activeBorder: 'border-slate-800 ring-2 ring-slate-800/25 bg-slate-50' },
  ];

  return (
    <div className="w-full space-y-5 pb-10">
      <TrainerSchedulingTabs />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-[#111827] tracking-tight">Schedule</h1>
          <p className="text-[#64748B] mt-0.5 text-sm">Manage your upcoming sessions, member appointments, and availability.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <button onClick={() => setAddModal(true)}
            className="px-5 py-2.5 bg-[#C2410C] text-white font-bold rounded-full font-bold flex items-center gap-2 hover:bg-[#9A3412] transition-colors shadow-sm text-sm cursor-pointer">
            <Plus size={16} /> Schedule Online Session
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {summaryCards.map(card => {
          const isActive = kpiFilter === card.id;
          return (
            <div
              key={card.label}
              onClick={() => setKpiFilter(prev => prev === card.id ? null : card.id)}
              className={`border rounded-2xl p-4 flex items-center justify-between gap-3 cursor-pointer transition-all duration-200 hover:shadow-md select-none ${
                isActive
                  ? `${card.activeBorder} shadow-sm`
                  : 'bg-[#FFFFFF] border-[#E2E8F0] hover:border-[#EA580C]/50'
              }`}
              title={`Click to ${isActive ? 'clear filter' : `filter by ${card.label}`}`}
            >
              <div className="flex items-center gap-3">
                <div className={'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ' + card.color}>
                  <card.icon size={18} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-[#111827] leading-none">{card.value}</p>
                  <p className="text-xs text-[#64748B] font-medium mt-0.5">{card.label}</p>
                </div>
              </div>
              {isActive && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#C2410C] text-white">
                  Active
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Active Filter Indicator */}
      {kpiFilter && (
        <div className="flex items-center justify-between bg-[#FFF7ED] border border-[#FDBA74] rounded-2xl px-4 py-3 text-xs shadow-xs">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#EA580C] animate-pulse" />
            <span className="text-[#111827] font-semibold">
              Filtered by:{' '}
              <span className="text-[#EA580C] font-bold">
                {summaryCards.find(c => c.id === kpiFilter)?.label}
              </span>{' '}
              ({filtered.length} session{filtered.length !== 1 ? 's' : ''})
            </span>
          </div>
          <button
            onClick={() => setKpiFilter(null)}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#FFFFFF] hover:bg-[#FFEDD5] text-[#EA580C] font-bold rounded-xl border border-[#FDBA74] transition-all cursor-pointer shadow-2xs"
          >
            <X size={13} />
            Reset Filter
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-4 space-y-3 shadow-sm">
        <div className="flex flex-col sm:flex-row gap-3 items-center">
          <div className="relative flex-1 w-full">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search member, session type, booking ID..."
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-[#E2E8F0] rounded-xl focus:border-[#FDBA74] focus:outline-none" />
          </div>
          <select value={filterMode} onChange={e => setFilterMode(e.target.value)}
            className="px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-xl focus:border-[#FDBA74] focus:outline-none bg-[#FFFFFF] text-[#64748B]">
            <option value="All">All Modes</option>
            <option value="Online">Online</option>
            <option value="Offline">In-Person</option>
          </select>
          <select value={filterDate} onChange={e => setFilterDate(e.target.value)}
            className="px-3.5 py-2.5 text-sm border border-[#E2E8F0] rounded-xl focus:border-[#FDBA74] focus:outline-none bg-[#FFFFFF] text-[#64748B]">
            <option value="All">All Dates</option>
            <option value="Today">Today</option>
            <option value="This Week">This Week</option>
            <option value="This Month">This Month</option>
            <option value="Custom">Custom Range</option>
          </select>
          <span className="flex items-center gap-1 text-xs text-[#64748B] font-medium whitespace-nowrap">
            <Filter size={12} />
            {filtered.length} session{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
        {filterDate === 'Custom' && (
          <div className="flex gap-3 items-center pt-2">
            <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
              className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-xl focus:border-[#FDBA74] focus:outline-none cursor-pointer" />
            <span className="text-[#64748B] text-sm">to</span>
            <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} onClick={(e) => { try { e.currentTarget.showPicker?.(); } catch {} }}
              className="px-3 py-2 text-sm border border-[#E2E8F0] rounded-xl focus:border-[#FDBA74] focus:outline-none cursor-pointer" />
          </div>
        )}
      </div>

      {/* Session List */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-24 gap-3">
          <Loader2 className="animate-spin text-[#EA580C]" size={40} />
          <p className="text-[#64748B] text-sm">Loading your schedule...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl p-16 text-center flex flex-col items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#F8FAFC] flex items-center justify-center">
            <CalendarIcon size={32} className="text-[#64748B]" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-[#111827]">
              {kpiFilter ? `No ${summaryCards.find(c => c.id === kpiFilter)?.label.toLowerCase()} found` : 'No scheduled sessions found'}
            </h3>
            <p className="text-[#64748B] text-sm mt-1">
              {kpiFilter
                ? `No sessions currently match the "${summaryCards.find(c => c.id === kpiFilter)?.label}" filter.`
                : 'No sessions match your search or date filter.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {kpiFilter && (
              <button
                onClick={() => setKpiFilter(null)}
                className="px-4 py-2 bg-[#F8FAFC] text-[#111827] border border-[#E2E8F0] hover:bg-[#FFF7ED] hover:border-[#FDBA74] font-bold rounded-xl text-sm transition-all cursor-pointer"
              >
                Reset Filter
              </button>
            )}
            <button onClick={() => setAddModal(true)}
              className="px-5 py-2.5 bg-[#C2410C] text-white font-bold rounded-xl font-bold text-sm hover:bg-[#9A3412] flex items-center gap-2 cursor-pointer">
              <Plus size={15} /> Add Schedule
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(s => {
            const { day, mon } = fmtDay(s.date);
            const todayBadge = isToday(s.date);
            const accentColor = s.status === 'Pending' ? 'bg-amber-400'
              : s.status === 'Confirmed' ? 'bg-[#C2410C]'
              : s.status === 'In Progress' ? 'bg-[#C2410C]'
              : s.status === 'Completed' ? 'bg-slate-400'
              : s.status === 'Awaiting Payment' ? 'bg-[#C2410C]'
              : s.status === 'Rejected' ? 'bg-rose-500'
              : 'bg-red-400';

            return (
              <div key={s.id}
                className={'bg-[#FFFFFF] border rounded-2xl overflow-hidden hover:shadow-md transition-all ' + (todayBadge ? 'border-[#FFEDD5] ring-1 ring-[#F97316]/20' : 'border-[#E2E8F0]')}>
                <div className="flex items-stretch">
                  <div className={'flex flex-col items-center justify-center px-4 py-4 min-w-[76px] shrink-0 border-r border-[#F8FAFC] ' + (todayBadge ? 'bg-[#C2410C]' : 'bg-[#F8FAFC]')}>
                    <span className={'text-2xl font-black leading-none ' + (todayBadge ? 'text-white' : 'text-[#111827]')}>{day}</span>
                    <span className={'text-[10px] font-bold tracking-widest mt-0.5 ' + (todayBadge ? 'text-[#EA580C]' : 'text-[#EA580C]')}>{mon}</span>
                    {todayBadge && <span className="text-[9px] text-white/80 font-bold mt-1 tracking-wider">TODAY</span>}
                  </div>
                  <div className="flex-1 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-[#111827] text-sm">{s.type}</h3>
                        {s.bookingId && !s.isCustom && (
                          <span className="text-[10px] font-mono text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] px-2 py-0.5 rounded-full">
                            {'#' + s.bookingId}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
                        <span className="flex items-center gap-1.5 font-semibold text-[#EA580C]">
                          <Clock size={13} />
                          {s.startTime}{s.endTime ? ' – ' + s.endTime : ''} &middot; {s.duration}
                        </span>
                        <span className="flex items-center gap-1.5 font-bold text-[#111827]">
                          <Users size={13} />{s.client}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => setDetailModal(s)}
                        title="View Details"
                        className="p-2.5 border border-[#E2E8F0] rounded-xl text-[#64748B] hover:bg-[#FFF7ED] hover:text-[#EA580C] transition-colors">
                        <Eye size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {detailModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setDetailModal(null)}>
          <div className="bg-[#FFFFFF] rounded-2xl max-w-lg w-full shadow-2xl border border-[#E2E8F0] overflow-hidden max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className={'h-1.5 w-full ' + (detailModal.status === 'Pending' ? 'bg-amber-400' : detailModal.status === 'Confirmed' ? 'bg-[#C2410C]' : detailModal.status === 'In Progress' ? 'bg-[#C2410C]' : detailModal.status === 'Completed' ? 'bg-slate-400' : 'bg-red-400')} />
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
              <div>
                <h3 className="text-base font-bold text-[#111827]">{detailModal.type}</h3>
                {detailModal.bookingId && (
                  <p className="text-[10px] font-mono text-[#EA580C] mt-0.5">{'Booking #' + detailModal.bookingId}</p>
                )}
              </div>
              <button onClick={() => setDetailModal(null)} className="p-1.5 text-[#64748B] hover:text-[#111827] rounded-lg hover:bg-[#FFF7ED]">
                <X size={18} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-[#F8FAFC] border border-[#E8EAED] rounded-xl p-4">
                <p className="text-xs font-bold text-[#EA580C] uppercase tracking-wider mb-2">Session Details</p>
                <div className="grid grid-cols-2 gap-2">
                  <div><span className="text-xs text-[#64748B] block">Date</span><span className="font-semibold text-[#111827] text-xs">{fmtDateFull(detailModal.date)}</span></div>
                  <div><span className="text-xs text-[#64748B] block">Time</span><span className="font-semibold text-[#111827] text-xs">{detailModal.startTime}{detailModal.endTime ? ' – ' + detailModal.endTime : ''}</span></div>
                  <div><span className="text-xs text-[#64748B] block">Duration</span><span className="font-semibold text-[#111827] text-xs">{detailModal.duration}</span></div>
                  <div><span className="text-xs text-[#64748B] block">Type</span><span className="font-semibold text-[#111827] text-xs">{detailModal.type}</span></div>
                </div>
              </div>
              <div className="bg-[#F8FAFC] border border-[#E8EAED] rounded-xl p-4">
                <p className="text-xs font-bold text-[#EA580C] uppercase tracking-wider mb-2">Member Information</p>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#FFF7ED] border border-[#E2E8F0] flex items-center justify-center shrink-0 overflow-hidden">
                    {detailModal.clientPhoto
                      ? <img src={detailModal.clientPhoto} alt="" className="w-full h-full object-cover" />
                      : <span className="font-bold text-[#EA580C]">{detailModal.client.charAt(0)}</span>}
                  </div>
                  <div>
                    <p className="font-bold text-[#111827] text-sm">{detailModal.client}</p>
                    {detailModal.clientEmail && <p className="text-xs text-[#64748B] flex items-center gap-1"><Mail size={10} />{detailModal.clientEmail}</p>}
                    {detailModal.clientPhone && <p className="text-xs text-[#64748B] flex items-center gap-1"><Phone size={10} />{detailModal.clientPhone}</p>}
                  </div>
                </div>
              </div>
              {detailModal.mode === 'Online' && (
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 space-y-2">
                  <p className="text-xs font-bold text-[#EA580C]">Jitsi Meeting Room</p>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <a
                      href={detailModal.meetingLink || ('https://meet.jit.si/aigym-' + detailModal.bookingId)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#EA580C] font-semibold hover:underline text-xs flex items-center gap-1.5 break-all flex-1 min-w-0"
                    >
                      <Video size={14} className="shrink-0" />
                      <span className="truncate">{detailModal.meetingLink || ('meet.jit.si/aigym-' + detailModal.bookingId)}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        const rawLink = detailModal.meetingLink || (detailModal.bookingId ? `https://meet.jit.si/aigym-${detailModal.bookingId}` : '');
                        if (!rawLink) {
                          alert('Meeting link is unavailable or invalid.');
                          return;
                        }
                        const url = rawLink.startsWith('http') ? rawLink : `https://${rawLink}`;
                        window.open(url, '_blank', 'noopener,noreferrer');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer active:scale-95"
                    >
                      <Video size={13} />
                      <span>Join Meeting</span>
                    </button>
                  </div>
                </div>
              )}
              {detailModal.sessionNotes?.exercisesCompleted && (
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 text-xs text-[#64748B]">
                  <p className="font-bold text-[#111827] mb-1">Session Notes</p>
                  <p>{detailModal.sessionNotes.exercisesCompleted}</p>
                </div>
              )}
              <div className="pt-3 border-t border-[#E2E8F0] flex justify-end">
                <button onClick={() => setDetailModal(null)} className="px-5 py-2.5 bg-[#C2410C] text-white font-bold rounded-xl text-xs font-bold hover:bg-[#9A3412]">Close</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {addModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full shadow-2xl border border-[#E2E8F0] overflow-hidden max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
              <h3 className="font-bold text-[#111827]">Add Schedule Block</h3>
              <button onClick={() => setAddModal(false)} className="p-1.5 text-[#64748B] hover:text-[#111827] rounded-lg hover:bg-[#FFF7ED]"><X size={18} /></button>
            </div>
            <form onSubmit={handleAddCustomBlock} className="p-6 space-y-4">
              <div>
                <label className={LABEL_CLS}>Member / Client Name</label>
                <input type="text" required value={addForm.client} onChange={e => setAddForm({...addForm, client: e.target.value})}
                  placeholder="e.g. John Doe" className={INPUT_CLS} />
              </div>
              <div>
                <label className={LABEL_CLS}>Session Type</label>
                <select value={addForm.type} onChange={e => setAddForm({...addForm, type: e.target.value})} className={INPUT_CLS}>
                  {SESSION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Date</label>
                  <input type="date" required value={addForm.date} onChange={e => setAddForm({...addForm, date: e.target.value})} className={INPUT_CLS} />
                </div>
                <div>
                  <label className={LABEL_CLS}>Mode</label>
                  <select value={addForm.mode} onChange={e => setAddForm({...addForm, mode: e.target.value})} className={INPUT_CLS}>
                    <option value="Online">Online</option>
                    <option value="Offline">In-Person</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={LABEL_CLS}>Start Time</label>
                  <input type="time" required value={addForm.startTime} onChange={e => setAddForm({...addForm, startTime: e.target.value})} className={INPUT_CLS} />
                </div>
                <div>
                  <label className={LABEL_CLS}>End Time</label>
                  <input type="time" required value={addForm.endTime} onChange={e => setAddForm({...addForm, endTime: e.target.value})} className={INPUT_CLS} />
                </div>
              </div>
              <div>
                <label className={LABEL_CLS}>Notes (Optional)</label>
                <textarea rows={2} value={addForm.notes} onChange={e => setAddForm({...addForm, notes: e.target.value})}
                  placeholder="Special instructions or notes..." className={INPUT_CLS} />
              </div>
              <div className="pt-2 flex gap-3 justify-end">
                <button type="button" onClick={() => setAddModal(false)} className="px-4 py-2.5 border border-[#E2E8F0] rounded-xl text-sm font-semibold text-[#64748B] hover:bg-[#FFF7ED]">Cancel</button>
                <button type="submit" className="px-5 py-2.5 bg-[#C2410C] text-white font-bold rounded-xl text-sm font-bold hover:bg-[#9A3412]">Save Schedule</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default TrainerSchedule;
