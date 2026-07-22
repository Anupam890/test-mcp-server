"use client";

import { useState, useEffect } from "react";
import { ChatPanel } from "@/components/chat-panel";
import { McpConfigHub } from "@/components/mcp-config-hub";
import { DataExplorer } from "@/components/data/data-explorer";
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { useChatStore } from "@/lib/chat-store";
import {
  MessageSquare, Settings2, Snowflake, Moon, Sun, Database,
  ChevronLeft, ChevronRight, Menu, Search, Sparkles
} from "lucide-react";
import { Toaster } from "react-hot-toast";

export default function Home() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { darkMode, toggleDarkMode, activeTab, setActiveTab } = useChatStore();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3000,
          className: "!bg-white dark:!bg-[#1a1a2e] !text-foreground dark:!text-slate-100 !border !border-border !shadow-xl !rounded-xl !text-sm",
        }}
      />
      <div className="flex h-screen bg-background text-foreground overflow-hidden">
        {/* Sidebar */}
        <aside
          className={`
            ${sidebarCollapsed ? "w-[60px]" : "w-60"}
            ${sidebarCollapsed ? "hidden md:flex" : "flex fixed md:relative z-40 h-full"}
            flex-col border-r border-border bg-card transition-all duration-200 shrink-0
          `}
        >
          {/* Logo */}
          <div className="h-14 flex items-center justify-between px-4 border-b border-border">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-md shadow-primary/20">
                <Snowflake className="h-4 w-4 text-primary-foreground" />
              </div>
              {!sidebarCollapsed && (
                <div>
                  <h1 className="font-bold text-sm tracking-tight">OrbitAI</h1>
                  <p className="text-[9px] text-muted-foreground font-medium tracking-wider uppercase">Enterprise OS</p>
                </div>
              )}
            </div>
          </div>

          {/* Navigation */}
          <div className="flex-1 overflow-y-auto custom-scrollbar py-3 px-2.5 space-y-1">
            <p className="px-2 text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-2">Platform</p>
            {[
              { id: "chat", icon: MessageSquare, label: "AI Assistant" },
              { id: "data", icon: Database, label: "SQL Workspace" },
              { id: "config", icon: Settings2, label: "MCP Studio" },
            ].map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (typeof window !== "undefined" && window.innerWidth < 768) {
                      setSidebarCollapsed(true);
                    }
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[12px] font-medium transition-all duration-150 ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent"
                  }`}
                  title={item.label}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {!sidebarCollapsed && item.label}
                </button>
              );
            })}

            {activeTab === "chat" && !sidebarCollapsed && (
              <div className="mt-4 pt-3 border-t border-border">
                <p className="px-2 text-[9px] font-bold text-muted-foreground uppercase tracking-widest mb-2">Recent</p>
                <div className="max-h-40 overflow-hidden">
                  <ChatSidebar />
                </div>
              </div>
            )}
          </div>

          {/* Sidebar footer */}
          <div className="p-2.5 border-t border-border flex items-center justify-between">
            <button
              onClick={toggleDarkMode}
              className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
              title="Toggle theme"
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
            >
              {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>
        </aside>

        {/* Mobile backdrop */}
        {!sidebarCollapsed && (
          <div
            className="md:hidden fixed inset-0 bg-black/30 backdrop-blur-sm z-30"
            onClick={() => setSidebarCollapsed(true)}
          />
        )}

        {/* Main content */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Top bar */}
          <header className="hidden md:flex items-center justify-between px-6 h-14 border-b border-border bg-card/50 backdrop-blur-sm shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold">Enterprise AI Workspace</h2>
              </div>
            </div>

            <div className="relative w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <input
                type="text"
                placeholder="Search or ask anything..."
                className="w-full pl-9 pr-10 py-2 bg-accent/50 border border-border rounded-lg text-xs outline-none focus:border-primary/50 focus:bg-card transition-colors placeholder:text-muted-foreground"
              />
              <kbd className="absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded bg-border text-[9px] font-mono text-muted-foreground">
                /
              </kbd>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-border text-[10px] font-medium text-muted-foreground">
                <Database className="h-3 w-3" />
                <span>COMPUTE_WH</span>
              </div>
            </div>
          </header>

          {/* Mobile header */}
          <div className="md:hidden flex items-center justify-between px-4 h-12 border-b border-border bg-card shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
                <Snowflake className="h-3 w-3 text-primary-foreground" />
              </div>
              <span className="font-bold text-sm">OrbitAI</span>
            </div>
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>

          {/* Tab content */}
          <div className="flex-1 overflow-hidden">
            {activeTab === "chat" && <ChatPanel />}
            {activeTab === "data" && <DataExplorer />}
            {activeTab === "config" && (
              <div className="h-full overflow-auto p-6 custom-scrollbar">
                <McpConfigHub />
              </div>
            )}
          </div>
        </main>
      </div>
    </>
  );
}
