import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  AlertCircle,
  MessageSquare,
  Info,
  CheckCircle2,
  X,
  CheckCheck,
  ExternalLink
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../utils/api';
import clsx from 'clsx';
import { markAuthorizedNavigation } from '../../components/NavigationGuard';

const TYPE_CONFIG: Record<string, { icon: any; color: string; bg: string; border: string }> = {
  info: { icon: Info, color: 'text-[#EA580C]', bg: 'bg-[#FFF7ED]', border: 'border-[#FFEDD5]' },
  success: { icon: CheckCircle2, color: 'text-[#15803D]', bg: 'bg-[#FFF7ED]', border: 'border-[#E2E8F0]/30' },
  alert: { icon: AlertCircle, color: 'text-[#B91C1C]', bg: 'bg-rose-500/15', border: 'border-rose-500/30' },
  message: { icon: MessageSquare, color: 'text-[#EA580C]', bg: 'bg-[#FFF7ED]', border: 'border-[#FFEDD5]' },
};

const getNotificationLink = (notif: any): string => {
  if (notif?.link && typeof notif.link === 'string' && notif.link.trim()) {
    return notif.link.trim();
  }
  const title = (notif?.title || '').toLowerCase();
  const msg = (notif?.message || '').toLowerCase();
  const text = `${title} ${msg}`;
  if (text.includes('withdrawal')) return '/admin/trainer-withdrawals';
  if (text.includes('enquiry') || text.includes('lead')) return '/admin/enquiries';
  if (text.includes('application') || text.includes('candidate') || text.includes('applicant')) return '/admin/hiring/applications';
  if (text.includes('interview')) return '/admin/hiring/interviews';
  if (text.includes('shortlist')) return '/admin/hiring/shortlisted';
  if (text.includes('hired')) return '/admin/hiring/hired';
  if (text.includes('job') || text.includes('vacancy')) return '/admin/hiring/jobs';
  if (text.includes('trainer fee')) return '/admin/trainer-fees';
  if (text.includes('trainer payment') || text.includes('payout')) return '/admin/trainer-payments';
  if (text.includes('trainer')) return '/admin/trainers';
  if (text.includes('member') || text.includes('registration') || text.includes('trial') || text.includes('customer')) return '/admin/members';
  if (text.includes('order')) return '/admin/store/orders';
  if (text.includes('store') || text.includes('sale') || text.includes('product') || text.includes('inventory')) return '/admin/store/sales';
  if (text.includes('subscription') || text.includes('license')) return '/admin/subscription';
  if (text.includes('payment') || text.includes('due') || text.includes('fee') || text.includes('invoice')) return '/admin/payments';
  if (text.includes('online session')) return '/admin/online-sessions';
  if (text.includes('video booking')) return '/admin/video-bookings';
  if (text.includes('booking') || text.includes('session')) return '/admin/session-bookings';
  if (text.includes('attendance')) return '/admin/attendance';
  if (text.includes('equipment') || text.includes('maintenance')) return '/admin/equipment';
  if (text.includes('ai plan') || text.includes('fitness plan')) return '/admin/ai-plans';
  if (text.includes('challenge')) return '/admin/challenges';
  if (text.includes('reward')) return '/admin/rewards';
  if (text.includes('referral')) return '/admin/referrals';
  if (text.includes('review') || text.includes('rating')) return '/admin/reviews';
  if (text.includes('branch')) return '/admin/branches';
  return '/admin/dashboard';
};

const GymAdminNotifications: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [selected, setSelected] = useState<any>(null);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const branchParam = user?.branchId ? `?branchId=${user.branchId}` : '';
      const res = await api.get(`/notifications${branchParam}`);
      setNotifications(res.data.notifications || []);
    } catch (err) {
      console.error('Failed to fetch notifications', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, [user?.branchId]);

  const markAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
    } catch (err) {
      console.error('Failed to mark notification read', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/mark-all-read');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch (err) {
      console.error('Failed to mark all as read', err);
    }
  };

  const deleteNotification = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications(prev => prev.filter(n => n._id !== id));
      if (selected?._id === id) setSelected(null);
    } catch (err) {
      console.error('Failed to delete notification', err);
    }
  };

  const openNotification = (notif: any) => {
    if (!notif.isRead) {
      markAsRead(notif._id);
    }
    setSelected(notif);
  };

  const handleOpenNotification = (notif: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!notif.isRead) {
      markAsRead(notif._id);
    }
    markAuthorizedNavigation();
    navigate(getNotificationLink(notif));
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const filteredNotifications = notifications.filter(notif => {
    if (filter === 'unread') return !notif.isRead;
    return true;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12 w-full">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#FFFFFF] via-[#FFFFFF] to-[#F8FAFC] border border-[#E2E8F0] p-6 sm:p-8 shadow-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF7ED] border border-[#FFEDD5] flex items-center justify-center text-[#EA580C] shadow-md shadow-orange-500/15 shrink-0">
            <Bell size={24} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight">
              System Notifications
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Real-time activity alerts, member actions, payment verifications, and store updates.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end flex-wrap">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFF7ED] text-[#EA580C] border border-[#FFEDD5]">
            {unreadCount} Unread
          </span>
          <button
            type="button"
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFF7ED] hover:bg-[#FFEDD5] text-xs font-bold text-[#EA580C] border border-[#FFEDD5] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-xs active:scale-95"
            title="Mark all notifications as read"
          >
            <CheckCheck size={15} className="text-[#EA580C]" />
            Mark All as Read
          </button>
          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#E2E8F0] text-xs font-bold text-[#111827] border border-[#CBD5E1] transition-all cursor-pointer shadow-xs active:scale-95"
            title="Close"
          >
            <X size={15} className="text-[#EA580C]" />
            Close
          </button>
        </div>
      </div>

      {/* Filter Tabs Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#E2E8F0] no-scrollbar">
        <button
          onClick={() => setFilter('all')}
          className={clsx(
            "px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
            filter === 'all'
              ? 'bg-[#C2410C] text-white shadow-md shadow-orange-500/15 border border-[#FDBA74]'
              : 'bg-[#FFFFFF] text-[#64748B] hover:text-[#C2410C] border border-[#E2E8F0]'
          )}
        >
          All ({notifications.length})
        </button>

        <button
          onClick={() => setFilter('unread')}
          className={clsx(
            "px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
            filter === 'unread'
              ? 'bg-[#C2410C] text-white shadow-md shadow-orange-500/15 border border-[#FDBA74]'
              : 'bg-[#FFFFFF] text-[#64748B] hover:text-[#C2410C] border border-[#E2E8F0]'
          )}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {/* Notifications List */}
      {loading ? (
        <div className="flex items-center justify-center py-20 bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl">
          <div className="w-8 h-8 border-4 border-[#FDBA74] border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredNotifications.length === 0 ? (
        <div className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl py-16 text-center shadow-xl">
          <Bell size={40} className="mx-auto text-zinc-400 mb-3" />
          <p className="text-[#111827] font-bold text-base">
            {filter === 'unread' ? "You're all caught up!" : "No notifications found"}
          </p>
          <p className="text-[#64748B] text-xs mt-1">
            {filter === 'unread' ? "No unread system notifications at this time." : "System alerts and gym events will appear here."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map((notif) => {
            const config = TYPE_CONFIG[notif.type] || TYPE_CONFIG.info;
            const Icon = config.icon;
            const isUnread = !notif.isRead;

            return (
              <div
                key={notif._id}
                onClick={() => openNotification(notif)}
                className={clsx(
                  "w-full text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 shadow-sm hover:shadow-md group",
                  isUnread
                    ? 'bg-[#FFFFFF] border-l-4 border-l-[#F97316] border-[#E2E8F0] hover:border-[#FFEDD5]'
                    : 'bg-[#FFFFFF] border-[#E2E8F0] hover:border-[#CBD5E1] opacity-90'
                )}
              >
                <div className="flex items-start gap-3.5 sm:gap-4 flex-1 min-w-0">
                  <div className={clsx("w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border mt-0.5", config.bg, config.border, config.color)}>
                    <Icon size={18} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className={clsx("text-sm sm:text-base truncate mb-1", isUnread ? 'font-bold text-[#111827]' : 'font-semibold text-[#475569]')}>
                      {notif.title}
                    </h4>
                    <p className="text-xs sm:text-sm text-[#64748B] line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>
                  </div>
                </div>

                {/* Right side: Timestamp + Open Button */}
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className="text-[11px] text-[#64748B] whitespace-nowrap">
                    {notif.createdAt ? new Date(notif.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => handleOpenNotification(notif, e)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold shadow-xs transition-all cursor-pointer active:scale-95"
                    title="Open destination page"
                  >
                    <span>Open</span>
                    <ExternalLink size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden animate-fadeIn"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-3">
                {(() => {
                  const config = TYPE_CONFIG[selected.type] || TYPE_CONFIG.info;
                  const Icon = config.icon;
                  return (
                    <div className={clsx("w-9 h-9 rounded-xl flex items-center justify-center border", config.bg, config.border, config.color)}>
                      <Icon size={18} />
                    </div>
                  );
                })()}
                <div>
                  <h3 className="font-bold text-[#111827] text-base">Notification Details</h3>
                  <p className="text-xs text-[#64748B]">Admin Activity Log</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="w-8 h-8 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] hover:text-[#EA580C] hover:bg-[#FFF7ED] active:bg-[#FFEDD5] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                aria-label="Close"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div>
                <p className="text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1">Subject</p>
                <p className="font-bold text-[#111827] text-lg">{selected.title}</p>
              </div>

              <div>
                <p className="text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1">Message</p>
                <div className="bg-[#F8FAFC] p-4 rounded-2xl border border-[#E2E8F0]">
                  <p className="text-sm text-[#1F2937] leading-relaxed whitespace-pre-wrap">{selected.message}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0] text-xs">
                <div>
                  <p className="text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1">Type</p>
                  <span className="capitalize font-semibold text-[#111827] px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                    {selected.type || 'info'}
                  </span>
                </div>
                <div>
                  <p className="text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1">Status</p>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF7ED] text-[#15803D] border border-[#E2E8F0]/30 font-semibold">
                    <CheckCircle2 size={12} />
                    Read
                  </span>
                </div>
                <div className="col-span-2">
                  <p className="text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1">Timestamp</p>
                  <span className="text-[#64748B]">
                    {selected.createdAt ? new Date(selected.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '-'}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleOpenNotification(selected);
                    setSelected(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer shadow-sm"
                >
                  <span>Open Page</span>
                  <ExternalLink size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="flex-1 py-2.5 rounded-xl bg-[#F8FAFC] hover:bg-[#FFF7ED] border border-[#E2E8F0] hover:border-[#FDBA74] text-[#111827] hover:text-[#C2410C] font-bold text-xs transition cursor-pointer shadow-sm"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GymAdminNotifications;