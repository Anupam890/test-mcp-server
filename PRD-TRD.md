# OrbitAI — Product Requirements Document (PRD) & Technical Requirements Document (TRD)

**Version:** 2.8  
**Author:** Anupam Mandal  
**Last Updated:** July 2026  
**Status:** Active Development

---

## Part 1: Product Requirements Document (PRD)

### 1.1 Product Vision

OrbitAI is an Enterprise AI Assistant purpose-built for Snowflake database management. It combines natural language processing, real-time schema inspection, and agentic SQL execution into a unified workspace — enabling data teams to query, explore, and manage their Snowflake environment through conversational AI.

### 1.2 Target Users

| Persona | Description |
|---------|-------------|
| Data Engineers | Build and maintain pipelines, need fast SQL execution and schema inspection |
| Data Analysts | Query databases, generate reports, need AI-assisted SQL generation |
| DBAs | Monitor warehouses, manage roles/permissions, optimize queries |
| Platform Teams | Integrate multiple data tools via MCP, oversee infrastructure |

### 1.3 Core Features

#### F1: AI Chat Assistant
- Multi-thread conversations with full history persistence
- Streaming responses (word-by-word) via Server-Sent Events
- Agentic tool use — AI autonomously calls MCP tools to gather data before answering
- Voice input via Web Speech API
- Model selection: 7 Snowflake Cortex models (Llama 3.3 70B, Mistral Large 2, Snowflake Arctic, etc.)
- Configurable temperature (0-1) and max tokens (256-16384)
- Custom system prompts per thread
- Message actions: copy, pin, react (thumbs up/down), edit & resend, retry, delete
- Export conversations as Markdown or JSON
- "Run SQL" button on AI-generated SQL code blocks — sends directly to SQL Workspace

#### F2: SQL Workspace
- Multi-tab worksheets (create, rename, delete)
- SQL editor with keyboard execution (Ctrl+Enter)
- Query execution against Snowflake with timing and row count metadata
- Results displayed as table or chart (toggle view)
- Schema Explorer — hierarchical tree: Databases > Schemas > Tables > Columns (with types)
- One-click table preview (SELECT * LIMIT 100)
- 6 pre-built SQL snippet templates
- Query history (last 100 queries with duration/status)
- Save/bookmark queries by name
- SQL keyword formatting (auto-uppercase)

#### F3: MCP Integration Hub ("MCP Studio")
- Visual marketplace of 21 service connectors across 6 categories:
  - **Development:** GitHub, Linear, Docker, Custom Server
  - **Communication:** Slack, Discord
  - **Cloud:** AWS, Azure, Google Cloud
  - **Database:** PostgreSQL, MongoDB, Redis, Elasticsearch, Databricks
  - **Productivity:** Notion, Confluence, Trello, Jira
  - **Business:** Stripe, Twilio, Salesforce
- CRUD operations for MCP server configurations
- Enable/disable toggle per server
- Connection health testing
- Stdio and HTTP transport support
- Environment variable management per connection

#### F4: Data Exploration
- Collapsible schema explorer panel
- Database/schema/table/column hierarchy with lazy loading
- Column type display
- Table data preview

#### F5: Built-in Cortex AI Tools (via MCP Server)
- `cortex_complete` — general LLM completion
- `cortex_summarize` — text summarization
- `cortex_sentiment` — sentiment analysis (-1 to 1 score)
- `cortex_translate` — language translation
- `snowflake_query` — execute SQL queries

#### F6: UI/UX
- Dark/light mode toggle (persisted)
- Collapsible sidebar with responsive mobile layout
- Top navigation bar: greeting, global search (Cmd+K), warehouse indicator, credits display, notifications
- Toast notifications
- Enterprise purple/blue theme

### 1.4 User Flows

#### Primary Flow: AI-Assisted Query
1. User types natural language question in chat input
2. AI generates SQL using Snowflake Cortex LLM
3. User clicks "Run SQL" on the code block
4. Query executes in SQL Workspace
5. Results display in table/chart view

#### Secondary Flow: Direct SQL Execution
1. User opens SQL Workspace tab
2. Browses schema tree to find target table
3. Writes or selects a snippet
4. Executes with Ctrl+Enter
5. Views results as table or chart

#### Tertiary Flow: MCP Tool Integration
1. User configures MCP server in MCP Studio
2. AI chat detects available tools from connected servers
3. User asks question requiring external data
4. Agent loop calls MCP tools, gathers results
5. AI synthesizes answer from tool responses

### 1.5 Success Metrics

| Metric | Target |
|--------|--------|
| Query generation accuracy | >90% valid SQL from natural language |
| Response latency (streaming start) | <2 seconds |
| SQL execution feedback | Results within 5 seconds for standard queries |
| Tool call success rate | >95% for connected MCP servers |
| User session duration | >15 minutes average |

### 1.6 Non-Functional Requirements

- **Performance:** Streaming responses must begin within 2s; SQL results within 5s for queries under 10M rows
- **Security:** Snowflake credentials stored server-side only (env vars); no secrets in browser localStorage
- **Availability:** Standard Next.js deployment (Vercel, Docker, or self-hosted)
- **Data Privacy:** All LLM processing happens inside Snowflake Cortex (no data leaves the Snowflake environment)
- **Browser Support:** Chrome, Firefox, Safari, Edge (latest 2 versions)

---

## Part 2: Technical Requirements Document (TRD)

### 2.1 System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Browser (Client)                         │
│  ┌──────────┐  ┌──────────────┐  ┌────────────────────────┐ │
│  │ Chat UI  │  │ SQL Workspace│  │ MCP Config Hub         │ │
│  │ (React)  │  │ (React)      │  │ (React)                │ │
│  └────┬─────┘  └──────┬───────┘  └────────────┬───────────┘ │
│       │                │                       │             │
│  ┌────┴────────────────┴───────────────────────┴───────────┐ │
│  │            Zustand Store (localStorage persist)          │ │
│  └─────────────────────────┬───────────────────────────────┘ │
└────────────────────────────┼─────────────────────────────────┘
                             │ HTTP / SSE
┌────────────────────────────┼─────────────────────────────────┐
│                    Next.js API Routes                         │
│  ┌─────────────┐  ┌───────────┐  ┌──────────┐  ┌─────────┐ │
│  │/api/chat/   │  │/api/query │  │/api/schema│  │/api/mcp │ │
│  │  stream     │  │           │  │           │  │         │ │
│  └──────┬──────┘  └─────┬─────┘  └─────┬─────┘  └────┬────┘ │
│         │                │              │              │      │
│  ┌──────┴──────┐   ┌────┴──────────────┴────┐   ┌────┴────┐ │
│  │ Agent Loop  │   │    Snowflake SDK        │   │MCP Client│ │
│  │(lib/agent-  │   │  (lib/snowflake.ts)     │   │ Manager  │ │
│  │ loop.ts)    │   │                         │   │          │ │
│  └──────┬──────┘   └────────────┬────────────┘   └────┬────┘ │
└─────────┼───────────────────────┼─────────────────────┼──────┘
          │                       │                     │
          ▼                       ▼                     ▼
┌──────────────────┐   ┌──────────────────┐   ┌──────────────────┐
│  Snowflake       │   │   Snowflake      │   │  External MCP    │
│  Cortex AI       │   │   Data Engine    │   │  Servers         │
│  (AI_COMPLETE)   │   │   (SQL)          │   │  (GitHub, Slack  │
│                  │   │                  │   │   AWS, etc.)     │
└──────────────────┘   └──────────────────┘   └──────────────────┘
```

### 2.2 Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| Framework | Next.js (App Router) | 16.2.10 |
| UI Library | React | 19.2.4 |
| Language | TypeScript | 5.x |
| Styling | Tailwind CSS | v4 |
| State Management | Zustand (+ persist middleware) | 5.0.14 |
| Database Driver | snowflake-sdk | 3.1.0 |
| MCP Protocol | @modelcontextprotocol/sdk | 1.29.0 |
| HTTP Server (MCP) | Express | 5.2.1 |
| Markdown | react-markdown + remark-gfm | 10.1.0 |
| Code Highlighting | react-syntax-highlighter | 16.1.1 |
| Icons | lucide-react | 1.25.0 |
| UI Components | shadcn/ui + @base-ui/react | Latest |
| Notifications | react-hot-toast | 2.6.0 |

### 2.3 API Specification

#### POST /api/chat/stream
**Purpose:** Streaming AI chat with agentic tool calling  
**Request Body:**
```json
{
  "messages": [{"role": "user"|"assistant", "content": "string"}],
  "model": "llama3.3-70b",
  "temperature": 0.7,
  "maxTokens": 4096,
  "systemPrompt": "optional custom prompt"
}
```
**Response:** Server-Sent Events stream  
**Event Types:**
- `text` — partial text content
- `tool_call` — tool invocation `{name, args}`
- `tool_result` — tool response `{name, result}`
- `error` — error message
- `done` — stream complete

#### POST /api/chat
**Purpose:** Non-streaming chat completion  
**Request/Response:** Same as stream but returns full JSON response

#### POST /api/query
**Purpose:** Execute SQL against Snowflake  
**Request Body:**
```json
{
  "sql": "SELECT ...",
  "warehouse": "COMPUTE_WH",
  "role": "ACCOUNTADMIN"
}
```
**Response:**
```json
{
  "columns": ["col1", "col2"],
  "data": [{"col1": "val", "col2": "val"}],
  "rowCount": 100,
  "duration": "245ms"
}
```

#### GET /api/schema
**Purpose:** Schema introspection  
**Query Params:** `action=databases|schemas|tables|columns|preview`, `database`, `schema`, `table`  
**Response:** Array of objects matching the requested level

#### GET/POST/PUT/DELETE /api/mcp
**Purpose:** CRUD for MCP server configurations  
**Storage:** `mcp-config.json` file on server

#### POST /api/mcp/health
**Purpose:** Health check for MCP servers  
**Request Body:** `{id, type, command?, url?}`  
**Response:** `{status: "connected"|"error", message?}`

### 2.4 Data Architecture

#### Client-Side State (Zustand + localStorage)
```typescript
interface ChatState {
  threads: ChatThread[];           // All conversations
  activeThreadId: string | null;   // Current thread
  darkMode: boolean;               // Theme preference
  activeTab: string;               // "chat" | "data" | "mcp"
  sqlWorksheets: Worksheet[];      // SQL editor tabs
  activeWorksheetId: string;       // Current worksheet
  runSqlTrigger: string | null;    // Cross-component SQL execution
}

interface ChatThread {
  id: string;
  name: string;
  messages: Message[];
  model: string;
  temperature: number;
  maxTokens: number;
  systemPrompt: string;
  createdAt: number;
}
```

#### Server-Side State
- **MCP configs:** `mcp-config.json` (filesystem)
- **Snowflake connection:** Singleton, credentials from environment variables
- **No application database** — all user data in browser localStorage or Snowflake

### 2.5 AI/LLM Architecture

#### Model Execution
All LLM calls execute inside Snowflake via the `AI_COMPLETE` SQL function:
```sql
SELECT SNOWFLAKE.CORTEX.COMPLETE(
  'llama3.3-70b',
  [{role: 'system', content: '...'}, {role: 'user', content: '...'}],
  {temperature: 0.7, max_tokens: 4096}
) as response
```

#### Agent Loop (Tool Calling)
1. System prompt injected with all available MCP tool descriptions (XML format)
2. LLM responds with text or `<tool_call>{name, arguments}</tool_call>` blocks
3. Tool calls routed to MCP Client Manager → dispatched to correct MCP server
4. Tool results appended as user message, loop continues
5. Max 5 iterations to prevent runaway loops
6. Final text response streamed to client word-by-word (15-35ms delay)

#### Available Models
| Model | Size | Use Case |
|-------|------|----------|
| llama3.3-70b | 70B | Default — best quality |
| llama3.1-70b | 70B | Stable, well-tested |
| llama3.1-8b | 8B | Fast responses |
| mistral-large2 | Large | Strong reasoning |
| mixtral-8x7b | 8x7B | Cost-effective |
| llama3.2-3b | 3B | Ultra-light, simple tasks |
| snowflake-arctic | Enterprise | Snowflake-optimized |

### 2.6 MCP Integration Architecture

```
┌─────────────────────────────────┐
│      MCP Client Manager         │
│      (lib/mcp-client-manager)   │
│                                 │
│  ┌───────────┐ ┌─────────────┐ │
│  │ Stdio     │ │ HTTP/SSE    │ │
│  │ Transport │ │ Transport   │ │
│  └─────┬─────┘ └──────┬──────┘ │
└────────┼───────────────┼────────┘
         │               │
         ▼               ▼
┌──────────────┐  ┌──────────────┐
│ Local MCP    │  │ Remote MCP   │
│ Servers      │  │ Servers      │
│ (stdio)      │  │ (HTTP)       │
└──────────────┘  └──────────────┘
```

**Built-in MCP Server Tools:**
| Tool | Input | Output |
|------|-------|--------|
| `cortex_complete` | prompt, model?, temperature? | LLM completion text |
| `cortex_summarize` | text | Summary string |
| `cortex_sentiment` | text | Score (-1 to 1) |
| `cortex_translate` | text, source_lang, target_lang | Translated text |
| `snowflake_query` | sql | Query results (rows) |

### 2.7 Security Considerations

| Area | Implementation |
|------|---------------|
| Credentials | Server-side only via environment variables |
| Data Processing | All LLM calls inside Snowflake — data never leaves the environment |
| Client Storage | Only chat history and preferences in localStorage — no secrets |
| MCP Configs | Server-side file storage with no credential exposure to browser |
| SQL Injection | Parameterized where possible; raw SQL execution requires authenticated user |
| CORS | Restricted to same-origin (Next.js default) |

### 2.8 Environment Configuration

```env
# Required
SNOWFLAKE_ACCOUNT=<account-identifier>
SNOWFLAKE_USER=<username>
SNOWFLAKE_PASSWORD=<password>
SNOWFLAKE_WAREHOUSE=<warehouse-name>
SNOWFLAKE_DATABASE=<default-database>
SNOWFLAKE_SCHEMA=<default-schema>

# Optional
PORT=3001                    # HTTP MCP server port
```

### 2.9 Build & Deployment

```bash
# Development
npm run dev                  # Next.js dev server (hot reload)
npm run mcp:stdio            # MCP server (stdio transport)
npm run mcp:http             # MCP server (HTTP on PORT)

# Production
npm run build                # Optimized production build
npm run start                # Production server
```

**Deployment Options:**
- Vercel (zero-config for Next.js)
- Self-hosted (Node.js 18+ with `next build && next start`)
- Docker (not yet configured — needs Dockerfile)

### 2.10 File Structure Summary

| Directory | Purpose |
|-----------|---------|
| `app/` | Next.js App Router pages and API routes |
| `components/` | React UI components |
| `components/ui/` | shadcn/ui primitive components (13 total) |
| `components/chat/` | Chat-specific components |
| `components/data/` | SQL workspace components |
| `lib/` | Core business logic (agent loop, store, Snowflake SDK, MCP client) |
| `mcp-server/` | Built-in MCP server (Cortex tools + Snowflake query) |
| `public/` | Static assets |

### 2.11 Known Limitations

1. **No persistent backend storage** — chat history lost on browser data clear
2. **Single Snowflake connection** — no multi-account support
3. **No authentication layer** — relies on network-level access control
4. **MCP tool calling** — uses XML parsing (fragile with some model outputs)
5. **No rate limiting** — vulnerable to excessive Cortex credit consumption
6. **Agent loop cap** — max 5 iterations may be insufficient for complex multi-step tasks

### 2.12 Future Roadmap Considerations

- User authentication and role-based access
- Persistent backend (database for chat history, shared worksheets)
- Multi-account Snowflake connections
- Query scheduling and alerting
- Collaborative worksheets (real-time sharing)
- Docker containerization
- CI/CD pipeline
- Usage analytics and credit consumption tracking
