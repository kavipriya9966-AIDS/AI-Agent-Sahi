import { useEffect, useState } from 'react';
import {
  BookOpen,
  FilePlus2,
  MessageSquare,
  Mic,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import type { AppView, TutorSession, UserPreferences } from '../types';
import { formatRelativeDate } from '../utils/eduLogic';

interface SidebarProps {
  open: boolean;
  mobileOpen: boolean;
  activeView: AppView;
  sessions: TutorSession[];
  activeSessionId: string;
  preferences: UserPreferences;
  onCloseMobile: () => void;
  onNavigate: (view: AppView) => void;
  onNewChat: () => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onOpenSettings: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: typeof MessageSquare }> = [
  { id: 'tutor', label: 'Chat', icon: MessageSquare },
  { id: 'search', label: 'Smart Search', icon: Search },
  { id: 'voice', label: 'Voice Assistant', icon: Mic },
  { id: 'studio', label: 'Teaching Studio', icon: FilePlus2 },
  { id: 'library', label: 'Saved Library', icon: BookOpen },
];

export function Sidebar({
  open,
  mobileOpen,
  activeView,
  sessions,
  activeSessionId,
  preferences,
  onCloseMobile,
  onNavigate,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onOpenSettings,
}: SidebarProps) {
  const [historyQuery, setHistoryQuery] = useState('');

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen, onCloseMobile]);

  const filteredSessions = historyQuery.trim()
    ? sessions.filter((s) =>
        `${s.title} ${s.subject}`.toLowerCase().includes(historyQuery.trim().toLowerCase())
      )
    : sessions;

  const displayInitial = (preferences.displayName.trim()[0] || 'S').toUpperCase();
  const displayLabel = preferences.displayName.trim() || 'Student & Educator';
  const roleShort: Record<string, string> = {
    school: 'School Student',
    college: 'College Student',
    teacher: 'Teacher',
    professor: 'Professor',
  };

  const sidebarContent = (
    <div className="flex h-full w-[272px] flex-col border-r border-[#DFE4EE] bg-white dark:border-[#1E2B45] dark:bg-[#0B1120]">
      {/* Brand + New Chat */}
      <div className="p-3.5 space-y-3">
        <div className="flex items-center justify-between px-1">
          <button
            type="button"
            onClick={() => {
              onNavigate('tutor');
              onCloseMobile();
            }}
            className="inline-flex items-center gap-2 font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] cursor-pointer"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="text-[#1D4ED8] dark:text-[#60A5FA]"
            >
              <path
                d="M12 2L20 12L12 22L4 12L12 2Z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="12" cy="12" r="2.75" fill="currentColor" />
            </svg>
            Sahi
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#EDF1F7] lg:hidden dark:text-[#94A3B8] dark:hover:bg-[#16233E] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] px-4 py-2.5 text-sm font-medium text-white shadow-xs hover:from-[#1D4ED8] hover:to-[#3B82F6] transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      {/* Main Navigation */}
      <nav aria-label="Main navigation" className="px-2.5 pb-3 space-y-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              aria-current={active ? 'page' : undefined}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-[#EFF6FF] text-[#1D4ED8] dark:bg-[#16233E] dark:text-[#60A5FA]'
                  : 'text-[#475569] hover:bg-[#F4F6FA] hover:text-[#0F172A] dark:text-[#CBD5E1] dark:hover:bg-[#131E35] dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Searchable Chat History */}
      <div className="flex min-h-0 flex-1 flex-col border-t border-[#DFE4EE] px-2.5 pt-3 dark:border-[#1E2B45]">
        <div className="mb-2 flex items-center justify-between px-1.5">
          <span className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
            Chat History
          </span>
          {sessions.length > 0 && (
            <span className="font-mono-num text-[11px] text-[#94A3B8] dark:text-[#64748B]">
              {sessions.length}
            </span>
          )}
        </div>

        {sessions.length > 3 && (
          <div className="mb-2 px-1">
            <label htmlFor="sidebar-history-search" className="sr-only">
              Filter chat history
            </label>
            <input
              id="sidebar-history-search"
              type="search"
              value={historyQuery}
              onChange={(e) => setHistoryQuery(e.target.value)}
              placeholder="Find a chat…"
              className="w-full rounded-lg border border-[#DFE4EE] bg-[#F4F6FA] px-2.5 py-1.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white dark:border-[#1E2D4A] dark:bg-[#131E35] dark:text-[#F1F5F9] dark:placeholder:text-[#64748B]"
            />
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-1 pb-3">
          {filteredSessions.length === 0 ? (
            <p className="px-2 py-3 text-xs text-[#94A3B8] dark:text-[#64748B]">
              {sessions.length === 0
                ? 'Your conversations will appear here so you can return anytime.'
                : 'No chats match your filter.'}
            </p>
          ) : (
            filteredSessions.map((sess) => {
              const isCurrent = sess.id === activeSessionId && activeView === 'tutor';
              return (
                <div
                  key={sess.id}
                  className={`group flex items-start gap-1.5 rounded-lg px-2.5 py-2 transition-colors ${
                    isCurrent
                      ? 'bg-[#EFF6FF] dark:bg-[#16233E]'
                      : 'hover:bg-[#F4F6FA] dark:hover:bg-[#131E35]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectSession(sess.id);
                      onCloseMobile();
                    }}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p
                      className={`truncate text-xs font-medium ${
                        isCurrent
                          ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                          : 'text-[#0F172A] dark:text-[#E2E8F0]'
                      }`}
                    >
                      {sess.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                      {sess.subject} · {formatRelativeDate(sess.updatedAt)}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(sess.id)}
                    aria-label={`Delete chat "${sess.title}"`}
                    className="shrink-0 rounded p-1 text-[#94A3B8] opacity-70 hover:bg-white hover:text-[#B91C1C] hover:opacity-100 dark:hover:bg-[#1E2D4A] dark:hover:text-[#FCA5A5] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* User Profile & Settings */}
      <div className="border-t border-[#DFE4EE] p-2.5 dark:border-[#1E2B45]">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile();
          }}
          className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-[#F4F6FA] dark:hover:bg-[#131E35] transition-colors cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0F2456] to-[#2563EB] text-xs font-semibold text-white"
          >
            {displayInitial}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {displayLabel}
            </span>
            <span className="block truncate text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {roleShort[preferences.role]}
            </span>
          </span>
          <Settings className="h-4 w-4 shrink-0 text-[#64748B] dark:text-[#94A3B8]" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop collapsible sidebar */}
      {open && <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{sidebarContent}</aside>}

      {/* Mobile / tablet slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full">{sidebarContent}</aside>
        </div>
      )}
    </>
  );
}
