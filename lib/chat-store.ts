import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
  pinned?: boolean;
  reactions?: { thumbsUp?: boolean; thumbsDown?: boolean };
  isStreaming?: boolean;
  model?: string;
  tokens?: number;
}

export interface SqlWorksheet {
  id: string;
  name: string;
  sql: string;
}

export interface ChatThread {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
  model: string;
  systemPrompt: string;
  temperature: number;
  maxTokens: number;
}

interface ChatState {
  threads: ChatThread[];
  activeThreadId: string | null;
  darkMode: boolean;
  activeTab: string;
  sqlWorksheets: SqlWorksheet[];
  activeWorksheetId: string | null;
  runSqlTrigger: { sql: string; timestamp: number } | null;

  // Actions
  createThread: () => string;
  deleteThread: (id: string) => void;
  setActiveThread: (id: string) => void;
  addMessage: (threadId: string, message: Message) => void;
  updateMessage: (threadId: string, messageId: string, updates: Partial<Message>) => void;
  deleteMessage: (threadId: string, messageId: string) => void;
  clearMessages: (threadId: string) => void;
  updateThreadSettings: (threadId: string, settings: Partial<Pick<ChatThread, "model" | "systemPrompt" | "temperature" | "maxTokens">>) => void;
  renameThread: (threadId: string, title: string) => void;
  togglePin: (threadId: string, messageId: string) => void;
  setReaction: (threadId: string, messageId: string, reaction: "thumbsUp" | "thumbsDown", value: boolean) => void;
  toggleDarkMode: () => void;
  
  // Tab & SQL actions
  setActiveTab: (tab: string) => void;
  addWorksheet: (sql?: string) => string;
  deleteWorksheet: (id: string) => void;
  setActiveWorksheetId: (id: string) => void;
  updateWorksheetSql: (id: string, sql: string) => void;
  renameWorksheet: (id: string, name: string) => void;
  runSqlInWorkspace: (sql: string) => void;

  // Getters
  getActiveThread: () => ChatThread | undefined;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      threads: [],
      activeThreadId: null,
      darkMode: false,
      activeTab: "chat",
      sqlWorksheets: [
        { id: "default", name: "Worksheet 1", sql: "SELECT CURRENT_TIMESTAMP() AS now;" }
      ],
      activeWorksheetId: "default",
      runSqlTrigger: null,

      createThread: () => {
        const id = crypto.randomUUID();
        const thread: ChatThread = {
          id,
          title: "New Chat",
          messages: [],
          createdAt: Date.now(),
          updatedAt: Date.now(),
          model: "llama3.3-70b",
          systemPrompt: "You are a helpful AI assistant powered by Snowflake Cortex.",
          temperature: 0.7,
          maxTokens: 4096,
        };
        set((state) => ({
          threads: [thread, ...state.threads],
          activeThreadId: id,
        }));
        return id;
      },

      deleteThread: (id) =>
        set((state) => {
          const threads = state.threads.filter((t) => t.id !== id);
          return {
            threads,
            activeThreadId:
              state.activeThreadId === id
                ? threads[0]?.id || null
                : state.activeThreadId,
          };
        }),

      setActiveThread: (id) => set({ activeThreadId: id }),

      addMessage: (threadId, message) =>
        set((state) => ({
          threads: state.threads.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  messages: [...t.messages, message],
                  updatedAt: Date.now(),
                  title:
                    t.messages.length === 0 && message.role === "user"
                      ? message.content.slice(0, 40) + (message.content.length > 40 ? "..." : "")
                      : t.title,
                }
              : t
          ),
        })),

      updateMessage: (threadId, messageId, updates) =>
        set((state) => ({
          threads: state.threads.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === messageId ? { ...m, ...updates } : m
                  ),
                }
              : t
          ),
        })),

      deleteMessage: (threadId, messageId) =>
        set((state) => ({
          threads: state.threads.map((t) =>
            t.id === threadId
              ? { ...t, messages: t.messages.filter((m) => m.id !== messageId) }
              : t
          ),
        })),

      clearMessages: (threadId) =>
        set((state) => ({
          threads: state.threads.map((t) =>
            t.id === threadId ? { ...t, messages: [], updatedAt: Date.now() } : t
          ),
        })),

      updateThreadSettings: (threadId, settings) =>
        set((state) => ({
          threads: state.threads.map((t) =>
            t.id === threadId ? { ...t, ...settings } : t
          ),
        })),

      renameThread: (threadId, title) =>
        set((state) => ({
          threads: state.threads.map((t) =>
            t.id === threadId ? { ...t, title } : t
          ),
        })),

      togglePin: (threadId, messageId) =>
        set((state) => ({
          threads: state.threads.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === messageId ? { ...m, pinned: !m.pinned } : m
                  ),
                }
              : t
          ),
        })),

      setReaction: (threadId, messageId, reaction, value) =>
        set((state) => ({
          threads: state.threads.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === messageId
                      ? { ...m, reactions: { ...m.reactions, [reaction]: value } }
                      : m
                  ),
                }
              : t
          ),
        })),

      toggleDarkMode: () =>
        set((state) => {
          const newDark = !state.darkMode;
          if (typeof document !== "undefined") {
            document.documentElement.classList.toggle("dark", newDark);
          }
          return { darkMode: newDark };
        }),

      setActiveTab: (tab) => set({ activeTab: tab }),

      addWorksheet: (sql) => {
        const id = crypto.randomUUID();
        set((state) => {
          const newWorksheets = [
            ...state.sqlWorksheets,
            { id, name: `Worksheet ${state.sqlWorksheets.length + 1}`, sql: sql || "" }
          ];
          return {
            sqlWorksheets: newWorksheets,
            activeWorksheetId: id
          };
        });
        return id;
      },

      deleteWorksheet: (id) =>
        set((state) => {
          const newWorksheets = state.sqlWorksheets.filter((w) => w.id !== id);
          let newActiveId = state.activeWorksheetId;
          if (state.activeWorksheetId === id) {
            newActiveId = newWorksheets[newWorksheets.length - 1]?.id || newWorksheets[0]?.id || null;
          }
          return {
            sqlWorksheets: newWorksheets.length > 0 ? newWorksheets : [
              { id: "default", name: "Worksheet 1", sql: "SELECT CURRENT_TIMESTAMP() AS now;" }
            ],
            activeWorksheetId: newWorksheets.length > 0 ? newActiveId : "default"
          };
        }),

      setActiveWorksheetId: (id) => set({ activeWorksheetId: id }),

      updateWorksheetSql: (id, sql) =>
        set((state) => ({
          sqlWorksheets: state.sqlWorksheets.map((w) =>
            w.id === id ? { ...w, sql } : w
          )
        })),

      renameWorksheet: (id, name) =>
        set((state) => ({
          sqlWorksheets: state.sqlWorksheets.map((w) =>
            w.id === id ? { ...w, name } : w
          )
        })),

      runSqlInWorkspace: (sql) => {
        set((state) => {
          let activeId = state.activeWorksheetId;
          let worksheets = [...state.sqlWorksheets];
          
          if (!activeId || activeId === "default" && worksheets.length === 1 && worksheets[0].sql === "SELECT CURRENT_TIMESTAMP() AS now;") {
            // Overwrite default blank worksheet
            worksheets = worksheets.map(w => w.id === activeId ? { ...w, sql } : w);
          } else {
            // Create a new worksheet for the run
            const newId = crypto.randomUUID();
            worksheets.push({
              id: newId,
              name: `Query ${worksheets.length + 1}`,
              sql
            });
            activeId = newId;
          }

          return {
            sqlWorksheets: worksheets,
            activeWorksheetId: activeId,
            activeTab: "data",
            runSqlTrigger: { sql, timestamp: Date.now() }
          };
        });
      },

      getActiveThread: () => {
        const state = get();
        return state.threads.find((t) => t.id === state.activeThreadId);
      },
    }),
    {
      name: "cortex-chat-store",
      partialize: (state) => ({
        threads: state.threads,
        activeThreadId: state.activeThreadId,
        darkMode: state.darkMode,
        sqlWorksheets: state.sqlWorksheets,
        activeWorksheetId: state.activeWorksheetId,
      }),
    }
  )
);
