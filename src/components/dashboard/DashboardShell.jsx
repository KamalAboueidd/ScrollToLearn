import React, { useState } from 'react';
import {
  LayoutDashboard,
  FileText,
  PenSquare,
  FileClock,
  FolderOpen,
  MessageSquare,
  Image as ImageIcon,
  Settings,
  LogOut,
  Menu,
  X,
  ExternalLink,
} from 'lucide-react';

const BASE = '/system-dash-scrolly-dashboard';

const NAV_ITEMS = [
  { href: BASE, label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: `${BASE}/articles`, label: 'All Articles', icon: FileText },
  { href: `${BASE}/new`, label: 'New Article', icon: PenSquare },
  { href: `${BASE}/drafts`, label: 'Drafts', icon: FileClock },
  { href: `${BASE}/topics`, label: 'Topics', icon: FolderOpen },
  { href: `${BASE}/comments`, label: 'Comments', icon: MessageSquare },
  { href: `${BASE}/media`, label: 'Media Library', icon: ImageIcon },
  { href: `${BASE}/settings`, label: 'Settings', icon: Settings },
];

export default function DashboardShell({ admin, currentPath = BASE, title = '', children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = `${BASE}/login`;
  }

  function isActive(item) {
    if (item.exact) return currentPath === item.href || currentPath === `${item.href}/`;
    return currentPath.startsWith(item.href);
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full justify-between py-5 px-4">
      <div className="space-y-6">
        <div className="px-2 flex items-center justify-between">
          <a href={BASE} className="text-sm font-semibold tracking-tight text-white hover:opacity-80">
            Scroll to Learn
          </a>
          <span className="text-[10px] uppercase tracking-widest text-[#888888]">Admin</span>
        </div>

        <nav aria-label="Dashboard Navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item);
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-2 py-2 text-sm transition-opacity ${
                  active ? 'text-white font-medium' : 'text-[#888888] hover:text-white'
                }`}
              >
                <Icon size={16} strokeWidth={1.75} className="shrink-0" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
      </div>

      <div className="pt-4 border-t border-[#1F1F1F] space-y-2">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2.5 px-2 py-1.5 text-xs text-[#888888] hover:text-white transition-colors"
        >
          <ExternalLink size={14} strokeWidth={1.75} />
          <span>View public site</span>
        </a>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-2 py-1.5 text-xs text-[#888888] hover:text-white transition-colors cursor-pointer text-left"
        >
          <LogOut size={14} strokeWidth={1.75} />
          <span>Sign out ({admin?.username || 'admin'})</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090909] text-white flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-56 shrink-0 border-r border-[#1F1F1F] bg-[#090909] sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#090909] border-r border-[#1F1F1F] z-10">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute top-4 right-4 text-[#888888] hover:text-white cursor-pointer"
            >
              <X size={18} />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Small Top Navigation */}
        <header className="h-14 border-b border-[#1F1F1F] px-4 sm:px-8 flex items-center justify-between bg-[#090909]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden text-[#888888] hover:text-white cursor-pointer"
            >
              <Menu size={18} />
            </button>
            <h1 className="text-sm font-medium text-white truncate">{title}</h1>
          </div>

          <div className="flex items-center gap-4">
            <a
              href={`${BASE}/new`}
              className="px-3.5 py-1.5 text-xs font-medium bg-white text-[#090909] rounded hover:opacity-90 transition-opacity"
            >
              New Article
            </a>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
