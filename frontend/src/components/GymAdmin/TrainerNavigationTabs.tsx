import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Dumbbell, IndianRupee, CreditCard, History, Wallet } from 'lucide-react';
import api from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';

export const TrainerNavigationTabs = () => {
  const location = useLocation();
  const { user } = useAuth();
  const [pendingWithdrawalsCount, setPendingWithdrawalsCount] = useState<number>(0);

  useEffect(() => {
    let isMounted = true;
    const fetchPendingCount = async () => {
      try {
        const branchParam = user?.branchId ? `?branchId=${user.branchId}` : '';
        const res = await api.get(`/trainer-payments/withdrawals${branchParam}`, { skipCache: true } as any);
        const requests = res.data?.requests || [];
        const count = requests.filter((r: any) =>
          ['Pending', 'Processing'].includes(r.status)
        ).length;
        if (isMounted) setPendingWithdrawalsCount(count);
      } catch {
        // silent
      }
    };
    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 20000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [user?.branchId, location.pathname]);

  const tabs = [
    {
      label: 'Trainers List',
      path: '/admin/trainers',
      icon: Dumbbell,
      isActive: location.pathname === '/admin/trainers',
    },
    {
      label: 'Trainer Fees',
      path: '/admin/trainer-fees',
      icon: IndianRupee,
      isActive: location.pathname.startsWith('/admin/trainer-fees'),
    },
    {
      label: 'Trainer Payments',
      path: '/admin/trainer-payments',
      icon: CreditCard,
      isActive: location.pathname === '/admin/trainer-payments',
    },
    {
      label: 'Payment History',
      path: '/admin/trainer-payments-history',
      icon: History,
      isActive: location.pathname === '/admin/trainer-payments-history',
    },
    {
      label: 'Withdrawals',
      path: '/admin/trainer-withdrawals',
      icon: Wallet,
      isActive: location.pathname === '/admin/trainer-withdrawals',
      badge: pendingWithdrawalsCount,
    },
  ];

  return (
    <div className="w-full pb-2">
      <div className="flex items-center gap-2 p-1.5 bg-[#FFFFFF] border border-[#E2E8F0] rounded-2xl w-full sm:w-fit overflow-x-auto shadow-xs">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm transition-all whitespace-nowrap shrink-0 ${
                tab.isActive
                  ? 'bg-[#C2410C] text-white font-bold shadow-sm'
                  : 'text-[#64748B] hover:text-[#C2410C] hover:bg-[#FFF7ED] font-medium'
              }`}
            >
              <Icon size={16} className={tab.isActive ? 'text-white' : 'text-[#64748B]'} />
              <span>{tab.label}</span>
              {typeof tab.badge === 'number' && tab.badge > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                    tab.isActive
                      ? 'bg-white text-[#C2410C]'
                      : 'bg-[#EA580C] text-white'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default TrainerNavigationTabs;
