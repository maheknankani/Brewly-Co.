import React from 'react';
import { useStore } from '../context/StoreContext';
import {
  X, Home, Coffee, Package, RefreshCw, Truck, Award, MessageSquare, ShieldCheck, ChevronRight, Clock, Info, HelpCircle, LogOut, Lock, Heart, LayoutDashboard, ShoppingCart, AlertTriangle, Tag, Bell, Compass
} from 'lucide-react';

export const Sidebar = () => {
  const {
    isSidebarOpen,
    setIsSidebarOpen,
    currentPage,
    setCurrentPage,
    role,
    isAdminAuthenticated,
    isAdminMode,
    adminUser,
    adminLogout,
    adminActiveTab,
    setAdminActiveTab,
    toggleAdminRole,
    user,
    wishlist,
    unreadNotificationCount,
    setIsWishlistOpen,
    setIsNotificationsOpen,
    setIsRewardsOpen,
    setIsChatOpen
  } = useStore();

  if (!isSidebarOpen) return null;

  const navigateTo = (page, scrollTarget = null) => {
    setCurrentPage(page);
    setIsSidebarOpen(false);
    if (scrollTarget) {
      setTimeout(() => {
        const el = document.getElementById(scrollTarget);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navItems = [
    { id: 'home', label: 'Home Ritual', icon: Home, subtitle: 'Featured roasts & customizer' },
    { id: 'shop', label: 'Shop Origins', icon: Coffee, subtitle: '12 single-origins & blends' },
    { id: 'coffee-finder', label: 'Coffee Finder', icon: Compass, subtitle: 'Personalized roast match', action: () => navigateTo('home', 'coffee-finder') },
    { id: 'subscriptions', label: 'Subscriptions', icon: RefreshCw, subtitle: 'Recurring delivery · 15% off' },
    { id: 'about', label: 'Our Story', icon: Info, subtitle: 'Roastery heritage & ethics' },
    { id: 'faq', label: 'FAQs & Support', icon: HelpCircle, subtitle: 'Shipping, brewing & payments' }
  ];

  const orderAndAccountItems = [
    {
      label: 'Track Order',
      icon: Truck,
      active: currentPage === 'track-live',
      action: () => navigateTo('track-live')
    },
    {
      label: 'Order History',
      icon: Clock,
      active: currentPage === 'order-history',
      action: () => navigateTo('order-history')
    },
    {
      label: 'Notifications',
      icon: Bell,
      badge: unreadNotificationCount > 0 ? `${unreadNotificationCount} new` : null,
      action: () => {
        setIsSidebarOpen(false);
        setIsNotificationsOpen(true);
      }
    },
    {
      label: 'Saved Wishlist',
      icon: Heart,
      iconClass: 'text-amberGold-600 fill-amberGold-500/80',
      badge: wishlist.length > 0 ? `${wishlist.length}` : null,
      action: () => {
        setIsSidebarOpen(false);
        setIsWishlistOpen(true);
      }
    },
    {
      label: 'Loyalty Rewards',
      icon: Award,
      badge: `${user.loyaltyPoints || 0} Pts`,
      action: () => {
        setIsSidebarOpen(false);
        setIsRewardsOpen(true);
      }
    },
    {
      label: 'Barista Chat',
      icon: MessageSquare,
      action: () => {
        setIsSidebarOpen(false);
        setIsChatOpen(true);
      }
    }
  ];

  const adminNavItems = [
    { id: 'products', label: 'Products', icon: Package, subtitle: 'Catalog & pricing' },
    { id: 'analytics', label: 'Analytics', icon: LayoutDashboard, subtitle: 'Revenue & PDF reports' },
    { id: 'orders', label: 'Orders', icon: ShoppingCart, subtitle: 'Fulfillment & refunds' },
    { id: 'inventory', label: 'Stock', icon: AlertTriangle, subtitle: 'Low stock alerts' },
    { id: 'subscriptions', label: 'Subscriptions', icon: RefreshCw, subtitle: 'Active delivery plans' },
    { id: 'discounts', label: 'Promos', icon: Tag, subtitle: 'Promo code controls' }
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        onClick={() => setIsSidebarOpen(false)}
        className="fixed inset-0 bg-espresso-900/50 backdrop-blur-sm transition-opacity"
      />

      <div className="fixed inset-y-0 left-0 max-w-full flex">
        <aside className="w-[82vw] max-w-[310px] sm:max-w-[340px] bg-cream-100 shadow-2xl flex flex-col border-r border-cream-300 h-full">

          {/* Compact Header */}
          <div className="px-5 py-4 border-b border-cream-300/80 flex items-center justify-between bg-cream-200/40 shrink-0">
            <div
              className="cursor-pointer min-w-0"
              onClick={() => isAdminMode ? (setAdminActiveTab('products'), navigateTo('admin')) : navigateTo('home')}
            >
              <h2 className="font-serif text-xl font-bold text-espresso-900 tracking-tight leading-tight">
                Brewly &amp; Co.
              </h2>
              <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-forest-700 font-semibold block mt-0.5">
                {isAdminMode ? 'Admin Control Suite' : 'Roastery Navigation'}
              </span>
            </div>

            <button
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Close menu"
              className="p-2 text-espresso-900/70 hover:text-espresso-900 rounded-xl hover:bg-cream-300/70 transition-colors shrink-0"
            >
              <X size={18} />
            </button>
          </div>

          {isAdminMode ? (
            <>
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
                <div>
                  <span className="px-2 text-[10px] uppercase tracking-widest font-mono font-bold text-espresso-900/45 block mb-2">
                    Management
                  </span>
                  <nav className="space-y-1">
                    {adminNavItems.map(item => {
                      const Icon = item.icon;
                      const isActive = adminActiveTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            setAdminActiveTab(item.id);
                            navigateTo('admin');
                          }}
                          className={`w-full px-3 py-2.5 rounded-xl text-left transition-all flex items-center justify-between gap-2.5 group ${
                            isActive
                              ? 'bg-espresso-900 text-amberGold-400 shadow-sm'
                              : 'text-espresso-900 hover:bg-cream-200/80'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isActive ? 'bg-espresso-800 text-amberGold-400' : 'bg-cream-200 text-forest-700'
                            }`}>
                              <Icon size={16} />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-sm leading-tight truncate">{item.label}</div>
                              <div className={`text-[11px] truncate ${isActive ? 'text-cream-200/70' : 'text-espresso-900/55'}`}>
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          <ChevronRight size={15} className={`shrink-0 ${isActive ? 'text-amberGold-400' : 'text-espresso-900/30'}`} />
                        </button>
                      );
                    })}
                  </nav>
                </div>

                <div className="pt-2 border-t border-cream-300/70">
                  <button
                    onClick={adminLogout}
                    className="w-full py-2.5 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    <LogOut size={15} />
                    <span>Logout Admin Session</span>
                  </button>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-cream-300/80 bg-cream-200/40 text-xs shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-espresso-900 text-amberGold-400 flex items-center justify-center font-bold shrink-0">
                    <ShieldCheck size={16} />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-espresso-900 truncate">{adminUser?.name || 'Head Roaster Admin'}</div>
                    <div className="text-[10px] text-forest-700 font-mono uppercase">{adminUser?.role || 'admin'} · Authenticated</div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">

                {/* Explore Links */}
                <div>
                  <span className="px-2 text-[10px] uppercase tracking-widest font-mono font-bold text-espresso-900/45 block mb-2">
                    Explore
                  </span>
                  <nav className="space-y-1">
                    {navItems.map(item => {
                      const Icon = item.icon;
                      const isActive = currentPage === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={item.action || (() => navigateTo(item.id))}
                          className={`w-full px-3 py-2.5 rounded-xl text-left transition-all flex items-center justify-between gap-2.5 group ${
                            isActive
                              ? 'bg-forest-700 text-cream-100 shadow-sm'
                              : 'text-espresso-900 hover:bg-cream-200/80'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                              isActive ? 'bg-forest-800 text-amberGold-400' : 'bg-cream-200 text-forest-700'
                            }`}>
                              <Icon size={16} />
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-sm leading-tight truncate">{item.label}</div>
                              <div className={`text-[11px] truncate ${isActive ? 'text-cream-100/75' : 'text-espresso-900/55'}`}>
                                {item.subtitle}
                              </div>
                            </div>
                          </div>
                          <ChevronRight size={15} className={`shrink-0 transition-transform group-hover:translate-x-0.5 ${isActive ? 'text-amberGold-400' : 'text-espresso-900/30'}`} />
                        </button>
                      );
                    })}
                  </nav>
                </div>

                {/* Orders & Account */}
                <div className="pt-3 border-t border-cream-300/70">
                  <span className="px-2 text-[10px] uppercase tracking-widest font-mono font-bold text-espresso-900/45 block mb-2">
                    Orders &amp; Account
                  </span>
                  <div className="space-y-0.5">
                    {orderAndAccountItems.map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={idx}
                          onClick={item.action}
                          className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                            item.active
                              ? 'bg-forest-700/10 text-forest-800'
                              : 'text-espresso-900 hover:bg-cream-200/80'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon size={15} className={item.iconClass || 'text-forest-700 shrink-0'} />
                            <span className="truncate">{item.label}</span>
                          </div>

                          {item.badge ? (
                            <span className="bg-amberGold-500/20 text-amberGold-700 font-bold px-2 py-0.5 rounded-full text-[10px] whitespace-nowrap shrink-0">
                              {item.badge}
                            </span>
                          ) : (
                            <ChevronRight size={14} className="text-espresso-900/30 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Subtle Admin Gateway */}
                <div className="pt-2 border-t border-cream-300/70">
                  <button
                    onClick={() => {
                      setIsSidebarOpen(false);
                      toggleAdminRole();
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-between ${
                      role === 'admin' && isAdminAuthenticated
                        ? 'bg-espresso-900 text-amberGold-400 shadow-sm'
                        : 'text-espresso-900/80 hover:bg-cream-200/80 hover:text-espresso-900'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {role === 'admin' && isAdminAuthenticated ? (
                        <ShieldCheck size={15} className="text-amberGold-400" />
                      ) : (
                        <Lock size={15} className="text-espresso-900/60" />
                      )}
                      <span>{role === 'admin' && isAdminAuthenticated ? 'Admin Dashboard' : 'Admin Portal'}</span>
                    </div>
                    <span className="text-[10px] uppercase font-mono text-espresso-900/50">
                      {role === 'admin' && isAdminAuthenticated ? 'Open' : 'Sign In'}
                    </span>
                  </button>
                </div>

              </div>

              {/* Compact Customer Footer */}
              <div className="px-5 py-3.5 border-t border-cream-300/80 bg-cream-200/40 text-xs shrink-0 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-forest-700 text-cream-100 flex items-center justify-center font-bold font-serif text-sm shrink-0">
                    {(user.name || 'C').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-espresso-900 truncate">{user.name || 'Coffee Enthusiast'}</div>
                    <div className="text-[10px] text-forest-700 font-semibold">{user.tier} Member · {user.loyaltyPoints || 0} Pts</div>
                  </div>
                </div>

                <div className="pt-2 border-t border-cream-300/70 text-[10px] text-espresso-900/60 font-mono flex items-center justify-between">
                  <span>Code: SLOWMORNINGS</span>
                  <span className="text-forest-700 font-bold">10% OFF</span>
                </div>
              </div>
            </>
          )}

        </aside>
      </div>
    </div>
  );
};
