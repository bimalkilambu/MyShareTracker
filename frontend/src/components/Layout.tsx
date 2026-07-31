import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  ListPlus,
  TrendingUp,
  Building2,
  LineChart,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const SIDEBAR_KEY = 'sharetracker.sidebarCollapsed';

const Layout: React.FC = () => {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_KEY, String(collapsed));
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  const navItems = [
    { name: 'Dashboard', path: '/', icon: <LayoutDashboard className="w-5 h-5 shrink-0" /> },
    { name: 'My Portfolio', path: '/portfolio', icon: <Briefcase className="w-5 h-5 shrink-0" /> },
    { name: 'Transactions', path: '/transactions', icon: <ListPlus className="w-5 h-5 shrink-0" /> },
    { name: 'Companies', path: '/companies', icon: <Building2 className="w-5 h-5 shrink-0" /> },
    { name: 'Analysis', path: '/analysis', icon: <LineChart className="w-5 h-5 shrink-0" /> },
  ];

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  return (
    <div className="flex h-screen bg-gray-50">
      <aside
        className={`relative bg-white border-r border-gray-200 hidden md:flex flex-col transition-all duration-200 ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b border-gray-200 ${
            collapsed ? 'justify-center px-2' : 'px-6'
          }`}
        >
          <TrendingUp className="w-6 h-6 text-emerald-600 shrink-0" />
          {!collapsed && (
            <span className="text-lg font-bold text-gray-900 ml-2 truncate">ShareTracker</span>
          )}
        </div>
        <nav className="flex-1 py-4">
          <ul className={`space-y-1 ${collapsed ? 'px-2' : 'px-3'}`}>
            {navItems.map((item) => (
              <li key={item.path}>
                <Link
                  to={item.path}
                  title={collapsed ? item.name : undefined}
                  className={
                    'flex items-center rounded-lg transition-colors ' +
                    (collapsed ? 'justify-center px-2 py-2.5 ' : 'px-3 py-2.5 ') +
                    (isActive(item.path)
                      ? 'bg-emerald-50 text-emerald-700 font-medium'
                      : 'text-gray-700 hover:bg-gray-100')
                  }
                >
                  {item.icon}
                  {!collapsed && <span className="ml-3 truncate">{item.name}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="absolute -right-3 top-20 z-10 w-6 h-6 rounded-full bg-white border border-gray-200 shadow-sm flex items-center justify-center text-gray-500 hover:text-emerald-600 hover:border-emerald-300"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
        </button>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-gray-200 flex items-center px-6 md:hidden">
          <TrendingUp className="w-6 h-6 text-emerald-600 mr-2" />
          <span className="text-lg font-bold text-gray-900">ShareTracker</span>
        </header>
        <div className="flex-1 overflow-auto p-6">
          <div className="w-full">
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  );
};

export default Layout;
