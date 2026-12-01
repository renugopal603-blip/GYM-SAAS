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
  Trash2,
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import api from '../../utils/api';
import clsx from 'clsx';
import { markAuthorizedNavigation } from '../../components/NavigationGuard';

const TYPE_CONFIG: Record<string, { icon: any; color: string; bg: string; border: string }> = {
  info: { icon: Info, color: 'text-[#EA580C]', bg: 'bg-[#FFF7ED]', border: 'border-[#FFEDD5]' },
  success: { icon: CheckCircle2, color: 'text-[#15803D]', bg: 'bg-[#FFF7ED]', border: 'border-[#E2E8F0]/30' },
  alert: { icon: AlertCircle, color: 'text-[#B91C1C]', bg: 'bg-rose-500/15', border: 'border-rose-500/30' },
  message: { icon: MessageSquare, color: 'text-[#EA580C]', bg: 'bg-[#FFF7ED]', border: 'border-[#FFEDD5]' },
};

const INITIAL_SUPER_ADMIN_NOTIFS = [
  {
    _id: 'sa-notif-1',
    title: 'New Gym Registration & SaaS License',
    message: 'Perfect Fitness Studio has completed onboarding and activated their Annual Gold SaaS License.',
    type: 'success',
    isRead: false,
    link: '/super-admin/gym-owners',
    createdAt: new Date(Date.now() - 1000 * 60 * 25).toISOString()
  },
  {
    _id: 'sa-notif-2',
    title: 'Platform Subscription Payment Received',
    message: 'Razorpay transaction #RZP-SUB-84920 of ₹17,988 settled successfully for Gym Owner License.',
    type: 'info',
    isRead: false,
    link: '/super-admin/subscriptions',
    createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString()
  },
  {
    _id: 'sa-notif-3',
    title: 'Automated System Diagnostics OK',
    message: 'Daily health check completed. All MongoDB clusters, Redis caches, and API workers operating at 99.98% uptime.',
    type: 'info',
    isRead: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 360).toISOString()
  },
  {
    _id: 'sa-notif-4',
    title: 'High Resource Alert Resolved',
    message: 'Spike in media uploads mitigated automatically. CDN bandwidth throttled within nominal parameters.',
    type: 'alert',
    isRead: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 720).toISOString()
  },
  {
    _id: 'sa-notif-5',
    title: 'New Enterprise Partnership Enquiry',
    message: 'Iron Core Fitness Franchise submitted an enterprise enquiry for multi-location multi-tenant deployment.',
    type: 'message',
    isRead: false,
    link: '/super-admin/enquiries',
    createdAt: new Date(Date.now() - 1000 * 60 * 1440).toISOString()
  }
];

const SuperAdminNotifications: React.FC = () => {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [selected, setSelected] = useState<any>(null);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await api.get('/notifications');
      const data = res.data?.notifications;
      if (Array.isArray(data) && data.length > 0) {
        setNotifications(data);
      } else {
        setNotifications(INITIAL_SUPER_ADMIN_NOTIFS);
      }
    } catch (err) {
      console.error('Failed to fetch notifications', err);
      setNotifications(INITIAL_SUPER_ADMIN_NOTIFS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const markAsRead = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
    } catch {
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifications/mark-all-read');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    } catch {
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    }
  };

  const deleteNotification = async (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications(prev => prev.filter(n => n._id !== id));
      if (selected?._id === id) setSelected(null);
    } catch {
      setNotifications(prev => prev.filter(n => n._id !== id));
      if (selected?._id === id) setSelected(null);
    }
  };

  const openNotification = (notif: any) => {
    if (!notif.isRead) markAsRead(notif._id);
    setSelected(notif);
  };

  const resolveNotificationDestination = (notif: any): string => {
    if (notif?.link && typeof notif.link === 'string' && notif.link.trim()) {
      const trimmed = notif.link.trim();
      return trimmed === '/super-admin/gyms' ? '/super-admin/gym-owners' : trimmed;
    }
    const text = `${notif?.title || ''} ${notif?.message || ''}`.toLowerCase();
    if (text.includes('subscription') || text.includes('license') || text.includes('razorpay') || text.includes('plan')) {
      return '/super-admin/subscriptions';
    }
    if (text.includes('approval') || text.includes('pending gym')) {
      return '/super-admin/gym-approvals';
    }
    if (text.includes('invitation') || text.includes('invite')) {
      return '/super-admin/invitations';
    }
    if (text.includes('enquiry') || text.includes('inquiry') || text.includes('enterprise')) {
      return '/super-admin/enquiries';
    }
    if (text.includes('payout') || text.includes('withdrawal')) {
      return '/super-admin/payouts';
    }
    if (text.includes('revenue') || text.includes('analytics')) {
      return '/super-admin/revenue-analytics';
    }
    if (text.includes('customer') || text.includes('member')) {
      return '/super-admin/customers';
    }
    if (text.includes('lead')) {
      return '/super-admin/leads';
    }
    if (text.includes('store')) {
      return '/super-admin/store';
    }
    if (text.includes('gym') || text.includes('owner') || text.includes('tenant')) {
      return '/super-admin/gym-owners';
    }
    return '/super-admin/dashboard';
  };

  const handleOpenNotification = (notif: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!notif.isRead) {
      markAsRead(notif._id);
    }
    markAuthorizedNavigation();
    navigate(resolveNotificationDestination(notif));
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
            <ShieldCheck size={24} />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#111827] tracking-tight">
              Root System Notifications
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
              Platform-level subscription registrations, system diagnostics, and tenant notifications.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFF7ED] text-[#EA580C] border border-[#FFEDD5]">
            {unreadCount} Unread
          </span>
          <button
            onClick={markAllAsRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-[#E2E8F0] text-xs font-bold text-[#111827] border-2 border-[#CBD5E1] transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-sm"
          >
            <CheckCheck size={14} className="text-[#EA580C]" />
            Mark all read
          </button>
        </div>
      </div>

      {/* Filter Tabs Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#E2E8F0] no-scrollbar">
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
          <Bell size={40} className="mx-auto text-[#EA580C] mb-3" />
          <p className="text-[#111827] font-bold text-base">No notifications found</p>
          <p className="text-[#64748B] text-xs mt-1">
            {filter === 'unread' ? "You're all caught up! No unread root notifications." : "System and tenant alerts will appear here."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotifications.map(notif => {
            const config = TYPE_CONFIG[notif.type] || TYPE_CONFIG.info;
            const Icon = config.icon;
            const isUnread = !notif.isRead;

            return (
              <div
                key={notif._id}
                onClick={() => openNotification(notif)}
                className={clsx(
                  "w-full text-left p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-4 shadow-sm hover:shadow-md",
                  isUnread
                    ? 'bg-[#FFFFFF] border-l-4 border-l-[#F97316] border-[#E2E8F0] hover:border-[#FFEDD5]'
                    : 'bg-[#FFFFFF] border-[#E2E8F0] hover:border-[#CBD5E1] opacity-90'
                )}
              >
                <div className="flex items-start gap-3.5 sm:gap-4 flex-1 min-w-0">
                  <div className={clsx("w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border", config.bg, config.border, config.color)}>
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

                {/* Right side: Timestamp + Actions + Open Button */}
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className="text-[11px] text-zinc-500 whitespace-nowrap">
                    {notif.createdAt ? new Date(notif.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isUnread && (
                      <button
                        type="button"
                        onClick={(e) => markAsRead(notif._id, e)}
                        title="Mark as read"
                        className="p-1.5 rounded-lg hover:bg-[#FFF7ED] text-[#EA580C] transition cursor-pointer"
                      >
                        <CheckCheck size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => deleteNotification(notif._id, e)}
                      title="Dismiss"
                      className="p-1.5 rounded-lg hover:bg-red-50 text-zinc-500 hover:text-[#B91C1C] transition cursor-pointer"
                    >
                      <Trash2 size={15} />
                    </button>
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
              </div>
            );
          })}
        </div>
      )}

      {/* Details Modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setSelected(null)}
        >
          <div
            className="bg-[#FFFFFF] border border-[#E2E8F0] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-fadeIn"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-3">
                {(() => {
                  const config = TYPE_CONFIG[selected.type] || TYPE_CONFIG.info;
                  const Icon = config.icon;
                  return (
                    <div className={clsx("w-8 h-8 rounded-xl flex items-center justify-center border", config.bg, config.border, config.color)}>
                      <Icon size={16} />
                    </div>
                  );
                })()}
                <h3 className="font-bold text-[#111827] text-base">Notification Details</h3>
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
                <p className="text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1">Title</p>
                <p className="font-bold text-[#111827] text-base">{selected.title}</p>
              </div>

              <div>
                <p className="text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1">Message</p>
                <p className="text-sm text-[#334155] leading-relaxed bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0]">
                  {selected.message}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#E2E8F0] text-xs">
                <div>
                  <p className="text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1">Category</p>
                  <span className="capitalize font-semibold text-[#111827] px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                    {selected.type || 'info'}
                  </span>
                </div>
                <div>
                  <p className="text-[10px] text-[#64748B] uppercase tracking-wider font-bold mb-1">Received</p>
                  <span className="text-[#64748B] font-medium">
                    {selected.createdAt ? new Date(selected.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '-'}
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

export default SuperAdminNotifications;