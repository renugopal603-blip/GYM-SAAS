import CustomerAIChatbot from '../components/CustomerAIChatbot';
import { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { clsx } from 'clsx';
import { useAuth } from '../contexts/AuthContext';
import api from '../utils/api';
import GymoraConfirmModal from '../components/GymoraConfirmModal';
import { markAuthorizedNavigation } from '../components/NavigationGuard';
import {
  LayoutDashboard, User, CreditCard, Dumbbell,
  Utensils, Bot, CalendarCheck,
  TrendingUp, Bell, MessageSquare,
  Activity, Building2, Menu, LogOut, Clock,
  ShoppingBag, FileText, Star, Lock, Sparkles, Trophy, Award, Gift,
  CheckCircle, AlertCircle, Coins, X
} from 'lucide-react';

const MemberLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showExpiryWarning, setShowExpiryWarning] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [gym, setGym] = useState<any>(null);
  const [isExpired, setIsExpired] = useState<boolean>(() => {
    return user?.subscriptionStatus === 'Expired' || user?.subscriptionStatus === 'EXPIRED';
  });

  // Notifications State & Handlers
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const api = (await import('../utils/api')).default;
      const res = await api.get('/notifications');
      if (res.data?.success) {
        setNotifications(res.data.notifications || []);
        setUnreadCount(res.data.unreadCount ?? res.data.notifications?.filter((n: any) => !n.isRead).length ?? 0);
      }
    } catch (err: any) {
      if (import.meta.env?.DEV) {
        console.warn('Notifications fetch paused or network unavailable:', err?.message || err);
      }
    }
  };

  useEffect(() => {
    if (user?.id) {
      fetchNotifications();
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const markAsRead = async (id: string) => {
    try {
      const api = (await import('../utils/api')).default;
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to mark read', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      const api = (await import('../utils/api')).default;
      await api.put('/notifications/mark-all-read');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all read', err);
    }
  };

  const isPendingApproval = user?.approvalStatus === 'PENDING' || user?.approvalStatus === 'Pending';

  useEffect(() => {
    if ((isExpired || isPendingApproval) && location.pathname !== '/member/subscription') {
      navigate('/member/subscription', { replace: true });
    }
  }, [isExpired, isPendingApproval, location.pathname, navigate]);

  useEffect(() => {
    if (user?.subscriptionExpiry) {
      const checkExpiry = () => {
        const expiry = new Date(user.subscriptionExpiry!).getTime();
        const now = new Date().getTime();
        const diff = expiry - now;
        // If within 1 hour (3600000 ms) and not already expired
        if (diff > 0 && diff <= 3600000) {
          setShowExpiryWarning(true);
        } else {
          setShowExpiryWarning(false);
        }
      };
      
      checkExpiry();
      const interval = setInterval(checkExpiry, 60000);
      return () => clearInterval(interval);
    }
  }, [user?.subscriptionExpiry]);

  useEffect(() => {
    import('../utils/api').then(({ default: api }) => {
      if (user?.gymId) {
        api.get('/gyms/my-gym')
          .then(res => setGym(res.data?.gym || null))
          .catch(() => setGym(null));
      } else {
        setGym(null);
      }

      Promise.all([
        api.get('/memberships/my').catch(() => ({ data: { memberships: [] } })),
        api.get('/payments/my-history').catch(() => ({ data: { payments: [] } }))
      ]).then(([memRes]) => {
        const mems = memRes.data?.memberships || [];
        const now = new Date();

        const activePaid = mems.find((m: any) =>
          (m.status === 'Active' || m.status === 'APPROVED') &&
          Number(m.finalAmount || m.price || 0) > 0 &&
          (!m.endDate || new Date(m.endDate) >= now)
        );

        const activeTrial = mems.find((m: any) =>
          (m.status === 'Free Trial' || (m.status === 'Active' && (Number(m.finalAmount || 0) === 0 || m.planName?.toLowerCase().includes('trial')))) &&
          m.endDate && new Date(m.endDate) >= now
        );

        const isUserExpired = user?.subscriptionStatus === 'Expired' || user?.subscriptionStatus === 'EXPIRED';

        // New customers without any membership records yet must NOT be locked out or redirected to subscription
        if (mems.length === 0 && !isUserExpired) {
          setIsExpired(false);
        } else if (activePaid || (activeTrial && !isUserExpired)) {
          setIsExpired(false);
        } else {
          setIsExpired(true);
        }
      }).catch(err => {
        console.error('Failed to fetch memberships', err);
        if (user?.subscriptionStatus === 'Expired' || user?.subscriptionStatus === 'EXPIRED') {
          setIsExpired(true);
        }
      });
    });
  }, [user]);

  const routePrefetchMap: Record<string, string[]> = {
    '/member/dashboard': ['/memberships/my', '/trainer-sessions/member', '/workout-plans/my-plan', '/diet-progress/my'],
    '/member/my-gym': ['/gyms/my-gym', '/memberships/my'],
    '/member/find-trainers': ['/trainers/my-gym'],
    '/member/trainer-plan': ['/workout-plans/my-plan', '/diet-progress/my'],
    '/member/ai-assistant': ['/ai/member/latest', '/workout-plans/my-plan'],
    '/member/workout': ['/workout-plans/my-plan'],
    '/member/diet': ['/diet-progress/my'],
    '/member/attendance': ['/attendance/my'],
    '/member/subscription': ['/memberships/my'],
    '/member/payments': ['/payments/my'],
    '/member/store': ['/store/products'],
    '/member/referrals': ['/referrals/my'],
    '/member/challenges': ['/challenges'],
    '/member/bookings': ['/trainer-sessions/member'],
  };

  const handlePrefetch = (path: string) => {
    const endpoints = routePrefetchMap[path];
    if (endpoints && Array.isArray(endpoints)) {
      endpoints.forEach(ep => {
        (api as any).prefetch(ep);
      });
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      ['/member/dashboard', '/member/workout', '/member/diet', '/member/find-trainers', '/member/subscription'].forEach(p => {
        routePrefetchMap[p]?.forEach(ep => (api as any).prefetch(ep));
      });
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  const navGroups = [
    {
      title: 'Overview',
      items: [
        { label: 'Dashboard', path: '/member/dashboard', icon: LayoutDashboard },
        { label: 'My Gym', path: '/member/my-gym', icon: Building2 },
      ]
    },
    {
      title: 'Training',
      items: [
        { label: 'Training', path: '/member/find-trainers', icon: Dumbbell },
        { label: "Trainer's Plan", path: '/member/trainer-plan', icon: FileText },
      ]
    },
    {
      title: 'Fitness',
      items: [
        { label: 'AI Fitness Assistant', path: '/member/ai-assistant', icon: Bot },
        { label: 'My Workout Plan', path: '/member/workout', icon: Dumbbell },
        { label: 'My Diet Plan', path: '/member/diet', icon: Utensils },
        { label: 'Progress Tracking', path: '/member/progress', icon: TrendingUp },
        { label: 'Attendance', path: '/member/attendance', icon: CalendarCheck },
        { label: 'Trainer Feedback', path: '/member/trainer-review', icon: MessageSquare },
        { label: 'Reviews & Ratings', path: '/member/session-review', icon: Star },
      ]
    },
    {
      title: 'Rewards & Referrals',
      items: [
        { label: 'My Rewards & Points', path: '/member/rewards', icon: Coins },
        { label: 'Refer & Earn', path: '/member/referrals', icon: Gift },
      ]
    },
    {
      title: 'Gym Store',
      items: [
        { label: 'Gym Store', path: '/member/store', icon: ShoppingBag },
      ]
    },
    {
      title: 'Account',
      items: [
        { label: 'Messages', path: '/member/chat', icon: MessageSquare },
        { label: 'Profile', path: '/member/profile', icon: User },
        { label: 'Membership', path: '/member/subscription', icon: CreditCard },
        { label: 'Notifications', path: '/member/notifications', icon: Bell },
      ]
    }
  ];

  const displayNavGroups = isPendingApproval ? [
    {
      title: 'Membership Status',
      items: [
        { label: 'Membership Details', path: '/member/subscription', icon: CreditCard },
      ]
    }
  ] : isExpired ? [
    {
      title: 'Membership Required',
      items: [
        { label: 'Membership Plan', path: '/member/subscription', icon: CreditCard },
      ]
    }
  ] : navGroups;

  const isTrainingRoute = (location.pathname !== '/member/trainer-plan' && location.pathname !== '/member/trainers-plan') &&
    ['/member/find-trainers', '/member/training', '/member/trainer', '/member/bookings', '/member/online-sessions', '/member/book-session'].some(p => location.pathname === p || location.pathname.startsWith(p + '/'));
  const isStoreRoute = ['/member/store'].some(p => location.pathname.startsWith(p));
  const currentNav = isPendingApproval
    ? { label: 'Membership Details', path: '/member/subscription', icon: CreditCard }
    : isExpired
    ? { label: 'Membership Plan', path: '/member/subscription', icon: CreditCard }
    : (navGroups.flatMap(g => g.items).find(item => item.path === location.pathname) 
      || (location.pathname === '/member/workout-videos' ? { label: 'My Workout Plan', path: '/member/workout', icon: Dumbbell } : null)
      || (isTrainingRoute ? { label: 'Training', path: '/member/find-trainers', icon: Dumbbell } : null)
      || (isStoreRoute ? { label: 'Gym Store', path: '/member/store', icon: ShoppingBag } : null));

  const renderSidebar = () => (
    <>
      {/* Logo Header aligned with main header h-16 */}
      <div className="h-16 px-5 border-b border-[#E2E8F0] flex items-center justify-between shrink-0">
        <Link
          to="/"
          className="flex items-center space-x-2.5 cursor-pointer"
          onClick={(e) => {
            e.preventDefault();
            setSidebarOpen(false);
            setShowLeaveConfirm(true);
          }}
        >
          <div className="w-9 h-9 bg-[#C2410C] text-white font-bold rounded-xl flex items-center justify-center shadow-md shadow-orange-500/20 shrink-0">
            <Activity className="text-white" size={20} />
          </div>
          <span className="text-xl font-bold tracking-tight text-[#111827] truncate max-w-[150px]" title={gym?.name || 'Gymora'}>
            {gym?.name || 'Gymora'}
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden w-8 h-8 flex items-center justify-center bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] hover:text-[#EA580C] rounded-lg hover:bg-[#FFF7ED] active:bg-[#FFEDD5] transition-colors shrink-0 cursor-pointer"
          aria-label="Close menu"
        >
          <X size={18} />
        </button>
      </div>

      {/* Member Profile User Badge */}
      <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC]/50 flex items-center space-x-3 shrink-0">
        <div className="w-9 h-9 bg-[#FFF7ED] border border-[#FFEDD5] rounded-full flex items-center justify-center text-[#C2410C] font-bold text-sm shadow-xs shrink-0">
          {user?.firstName?.[0] || 'U'}
        </div>
        <div className="flex-1 overflow-hidden">
          <p className="font-semibold text-sm text-[#111827] truncate">{user?.firstName} {user?.lastName}</p>
          <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
            <span className="text-xs text-[#64748B] font-medium truncate">
              {isExpired
                ? 'Membership Expired'
                : isPendingApproval
                ? 'Pending Admin Approval'
                : (user?.subscriptionPlan ? `${user.subscriptionPlan} Plan` : (gym?.name || 'No Gym Selected'))}
            </span>
            <span className={`w-2 h-2 rounded-full ${
              isExpired ? 'bg-red-500' : isPendingApproval ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'
            }`} />
            {user?.customerId && (
              <span className="px-1.5 py-0.5 bg-[#FFF7ED] text-[#C2410C] border border-[#FFEDD5] rounded text-[9px] font-bold uppercase tracking-wider">
                {user.customerId}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
        {displayNavGroups.map((group, groupIdx) => (
          <div key={groupIdx}>
            <h4 className="px-3 mb-1 text-[10px] font-bold text-[#94A3B8] uppercase tracking-widest">{group.title}</h4>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isTrainingItem = item.path === '/member/find-trainers';
                const isStoreItem = item.path === '/member/store';
                const isWorkoutItem = item.path === '/member/workout';
                const isActive = location.pathname === item.path 
                  || (isWorkoutItem && location.pathname === '/member/workout-videos')
                  || (isTrainingItem && isTrainingRoute)
                  || (isStoreItem && isStoreRoute);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onMouseEnter={() => handlePrefetch(item.path)}
                    onClick={() => {
                      markAuthorizedNavigation();
                      setSidebarOpen(false);
                    }}
                    className={clsx(
                      'flex items-center space-x-3 px-3 py-2 rounded-xl transition-all duration-150 text-sm font-medium group',
                      isActive
                        ? 'bg-[#FFF7ED] text-[#C2410C] font-semibold border-l-4 border-[#F97316] shadow-xs'
                        : 'text-[#475569] hover:bg-[#FFEDD5] hover:text-[#C2410C]'
                    )}
                  >
                    <Icon
                      size={17}
                      className={clsx(
                        'shrink-0 transition-colors',
                        isActive ? 'text-[#EA580C]' : 'text-[#64748B] group-hover:text-[#EA580C]'
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Locked Menus Notice when Pending Admin Approval */}
      {isPendingApproval && (
        <div className="mx-3 my-2 p-3 bg-amber-50 border border-amber-200 rounded-xl text-center">
          <div className="w-8 h-8 mx-auto mb-1.5 bg-amber-100 rounded-full flex items-center justify-center text-amber-800">
            <Lock size={15} />
          </div>
          <p className="text-xs font-bold text-amber-900 mb-0.5">Dashboard Locked</p>
          <p className="text-[11px] text-amber-800 leading-tight">
            Awaiting Admin Approval. Dashboard features unlock once approved.
          </p>
        </div>
      )}

      {/* Locked Menus Notice when Free Trial is completed / expired */}
      {isExpired && (
        <div className="mx-3 my-2 p-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl text-center">
          <div className="w-8 h-8 mx-auto mb-1.5 bg-amber-100 rounded-full flex items-center justify-center text-[#B45309]">
            <Lock size={15} />
          </div>
          <p className="text-xs font-bold text-[#B45309] mb-0.5">Side Menus Locked</p>
          <p className="text-[11px] text-[#64748B] leading-tight">
            Complete your subscription payment below to unlock remaining side menus.
          </p>
        </div>
      )}

      {/* Logout */}
      <div className="p-3 border-t border-[#E2E8F0]">
        <button
          onClick={logout}
          className="flex items-center justify-center space-x-2 px-3 py-2.5 w-full text-center text-[#FFFFFF] bg-[#DC2626] hover:bg-[#B91C1C] active:bg-[#991B1B] rounded-xl transition-all font-bold text-sm cursor-pointer shadow-sm hover:shadow"
        >
          <LogOut size={16} className="text-[#FFFFFF]" />
          <span>Logout</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="flex h-screen bg-[#FFFFFF] text-[#1F2937] overflow-hidden">

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Expiry Warning Popup */}
      {showExpiryWarning && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-[#FFFFFF] rounded-2xl max-w-md w-full p-6 shadow-2xl relative animate-in fade-in zoom-in-95 border border-[#E2E8F0] text-center text-[#1F2937]">
            <div className="w-16 h-16 bg-amber-50 border border-amber-200 rounded-full flex items-center justify-center mx-auto mb-4">
              <Clock className="text-[#B45309]" size={32} />
            </div>
            <h2 className="text-2xl font-bold text-[#111827] mb-2">Plan Expiring Soon!</h2>
            <p className="text-[#64748B] mb-6">
              Your <span className="font-bold text-[#111827]">{user?.subscriptionPlan}</span> will expire in less than 1 hour. 
              Please renew to continue accessing the gym seamlessly.
            </p>
            <div className="flex gap-4">
              <button 
                onClick={() => setShowExpiryWarning(false)}
                className="flex-1 py-2.5 bg-[#FFFFFF] border border-[#E2E8F0] text-[#1F2937] font-semibold rounded-lg hover:bg-[#F8FAFC] transition-colors"
              >
                Dismiss
              </button>
              <Link 
                to="/member/subscription"
                onClick={() => setShowExpiryWarning(false)}
                className="flex-1 py-2.5 bg-[#C2410C] hover:bg-[#9A3412] text-white font-semibold rounded-lg transition-all flex items-center justify-center shadow-sm"
              >
                Renew Now
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <aside
        className={clsx(
          'fixed lg:static top-0 left-0 h-full w-64 bg-[#FFFFFF] text-[#1F2937] border-r border-[#E2E8F0] flex flex-col z-40 shrink-0 transition-transform duration-300 ease-in-out shadow-lg lg:shadow-none',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {renderSidebar()}
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-full overflow-hidden relative min-w-0 bg-[#FFFFFF]">
        {/* Header */}
        <header className={`h-16 pt-safe border-b border-[#E2E8F0] flex items-center px-3 sm:px-6 md:px-8 justify-between bg-[#FFFFFF] sticky top-0 shrink-0 text-[#111827] ${notifOpen ? 'z-50' : 'z-20'}`}>
          <div className="flex items-center space-x-2 sm:space-x-3">
            <button
              className="lg:hidden w-10 h-10 flex items-center justify-center text-[#64748B] hover:text-[#EA580C] transition-colors rounded-xl hover:bg-[#FFF7ED] cursor-pointer shrink-0"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={22} />
            </button>
            {currentNav && <currentNav.icon size={20} className="text-[#EA580C] hidden sm:block" />}
            <h2 className="text-sm sm:text-base md:text-lg font-bold tracking-tight text-[#111827] truncate max-w-[200px] sm:max-w-none">
              {isPendingApproval ? 'Membership Details (Pending Approval)' : (currentNav?.label || 'Customer Dashboard')}
            </h2>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-3 md:space-x-5">
            {!isExpired && !isPendingApproval && (
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setNotifOpen(!notifOpen)}
                  className="relative text-[#64748B] hover:text-[#EA580C] transition-colors p-2 rounded-xl hover:bg-[#FFF7ED] cursor-pointer"
                  title="Notifications"
                >
                  <Bell size={20} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 bg-[#C2410C] text-white font-bold text-[10px] rounded-full flex items-center justify-center shadow shadow-orange-500/30">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                {notifOpen && (
                  <>
                    {/* Mobile Backdrop for clean tap-outside dismissal and background dimming */}
                    <div 
                      className="fixed inset-0 z-40 bg-black/20 sm:hidden animate-fade-in"
                      onClick={() => setNotifOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-16 sm:top-12 sm:w-96 max-w-sm sm:max-w-md bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl shadow-2xl z-50 overflow-hidden animate-fadeIn">
                      <div className="p-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-[#111827] text-sm">Notifications</h3>
                          {unreadCount > 0 && (
                            <span className="bg-[#FFF7ED] text-[#C2410C] border border-[#FFEDD5] text-[10px] font-bold px-2 py-0.5 rounded-full">
                              {unreadCount} new
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {unreadCount > 0 && (
                            <button
                              onClick={markAllAsRead}
                              className="text-[11px] font-semibold text-[#EA580C] hover:underline cursor-pointer"
                            >
                              Mark all read
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setNotifOpen(false)}
                            className="w-7 h-7 rounded-full bg-[#FFFFFF] border border-[#E2E8F0] text-[#64748B] hover:text-[#EA580C] hover:bg-[#FFF7ED] active:bg-[#FFEDD5] flex items-center justify-center cursor-pointer transition-colors shrink-0"
                            title="Close notifications"
                            aria-label="Close notifications"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="divide-y divide-[#E2E8F0] max-h-[60vh] sm:max-h-72 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <div className="p-6 text-center text-xs text-[#64748B]">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.slice(0, 5).map(notif => (
                            <div
                              key={notif._id}
                              onClick={() => {
                                if (!notif.isRead) markAsRead(notif._id);
                                setNotifOpen(false);
                                if (notif.link) navigate(notif.link);
                                else navigate('/member/notifications');
                              }}
                              className={`flex items-start gap-3 px-4 py-3 hover:bg-[#FFF7ED] transition-colors cursor-pointer ${
                                !notif.isRead ? 'bg-[#FFF7ED]/50' : ''
                              }`}
                            >
                              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-[#F8FAFC] border border-[#E2E8F0]">
                                {notif.type === 'alert' ? <AlertCircle size={15} className="text-[#B91C1C]" /> :
                                 notif.type === 'success' ? <CheckCircle size={15} className="text-[#15803D]" /> :
                                 notif.type === 'message' ? <MessageSquare size={15} className="text-[#C2410C]" /> :
                                 <Bell size={15} className="text-[#EA580C]" />}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className={`text-xs font-semibold text-[#111827] truncate ${!notif.isRead ? 'font-bold' : ''}`}>
                                  {notif.title}
                                </p>
                                <p className="text-[11px] text-[#64748B] mt-0.5 line-clamp-2 leading-relaxed break-words">
                                  {notif.message}
                                </p>
                                <p className="text-[9px] text-[#94A3B8] mt-1">
                                  {notif.createdAt ? new Date(notif.createdAt).toLocaleDateString() : ''}
                                </p>
                              </div>
                              {!notif.isRead && (
                                <div className="w-2 h-2 bg-[#F97316] rounded-full mt-1.5 shrink-0" />
                              )}
                            </div>
                          ))
                        )}
                      </div>

                      <div className="border-t border-[#E2E8F0] bg-[#F8FAFC]">
                        <button
                          onClick={() => { setNotifOpen(false); navigate('/member/notifications'); }}
                          className="w-full py-2.5 text-xs font-bold text-[#C2410C] hover:underline transition-colors text-center block cursor-pointer"
                        >
                          View All Notifications →
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
            {isPendingApproval ? (
              <div className="flex items-center space-x-2">
                <div className="text-right hidden md:block">
                  <p className="text-sm font-semibold text-[#111827] leading-none mb-0.5">{user?.firstName} {user?.lastName}</p>
                  <span className="text-[11px] font-bold text-amber-800 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">Pending Admin Approval</span>
                </div>
                <div className="w-9 h-9 bg-amber-600 text-white rounded-full flex items-center justify-center font-bold text-sm shadow">
                  {user?.firstName?.[0] || 'U'}
                </div>
              </div>
            ) : !isExpired ? (
              <Link to="/member/profile" className="flex items-center space-x-2 hover:opacity-80 transition-opacity">
                <div className="text-right hidden md:block">
                  <p className="text-sm font-semibold text-[#111827] leading-none mb-0.5">{user?.firstName} {user?.lastName}</p>
                  <p className="text-xs text-[#64748B] leading-none capitalize">{user?.subscriptionPlan || 'Member'} Plan</p>
                </div>
                <div className="w-9 h-9 bg-[#C2410C] text-white rounded-full flex items-center justify-center font-bold text-sm shadow shadow-orange-500/20">
                  {user?.firstName?.[0] || 'U'}
                </div>
              </Link>
            ) : (
              <div className="flex items-center space-x-2">
                <div className="text-right hidden md:block">
                  <p className="text-sm font-semibold text-[#111827] leading-none mb-0.5">{user?.firstName} {user?.lastName}</p>
                  <span className="text-[11px] font-bold text-[#B45309] bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">Free Trial Completed</span>
                </div>
                <div className="w-9 h-9 bg-[#C2410C] text-white rounded-full flex items-center justify-center font-bold text-sm shadow shadow-orange-500/20">
                  {user?.firstName?.[0] || 'U'}
                </div>
              </div>
            )}
          </div>
        </header>

        {isExpired && (
          <div className="bg-[#FFFBEB] border-b border-[#FDE68A] px-4 py-3 flex items-center justify-between text-[#B45309] text-sm">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-[#B45309] shrink-0" />
              <span><strong>Free Trial / Membership Ended:</strong> Your plan has completed. Please subscribe to an active membership plan to access workouts, diet plans, and trainers.</span>
            </div>
            <Link to="/member/subscription" className="px-3 py-1 bg-[#C2410C] hover:bg-[#9A3412] text-white font-semibold rounded-lg text-xs shrink-0 transition-colors shadow-sm">
              View Plans
            </Link>
          </div>
        )}

        <div className={clsx(
          'flex-1 overflow-y-auto p-3.5 sm:p-5 md:p-6 lg:p-8',
          location.pathname.includes('/messages') ? 'pb-3 sm:pb-4 md:pb-6' : 'pb-32 sm:pb-28'
        )}>
          <Outlet />
        </div>

        {/* Floating Context-Aware AI Chatbot */}
        <CustomerAIChatbot />
      </main>

      <GymoraConfirmModal
        isOpen={showLeaveConfirm}
        title="Leave Dashboard?"
        message="Do you want to leave the dashboard and go to the home page?"
        confirmText="Continue"
        cancelText="Cancel"
        onConfirm={() => {
          setShowLeaveConfirm(false);
          markAuthorizedNavigation();
          navigate('/');
        }}
        onCancel={() => setShowLeaveConfirm(false)}
      />
    </div>
  );
};

export default MemberLayout;
