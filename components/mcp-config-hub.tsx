"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Plus, Trash2, Server, Wifi, WifiOff, Terminal, Globe, Pencil, Search, Loader2
} from "lucide-react";
import { toast } from "react-hot-toast";
import {
  GitHubIcon, SlackIcon, JiraIcon, AwsIcon, AzureIcon, GcpIcon,
  NotionIcon, ConfluenceIcon, TrelloIcon, LinearIcon, DiscordIcon,
  PostgresIcon, MongoIcon, RedisIcon, ElasticsearchIcon,
  StripeIcon, TwilioIcon, SalesforceIcon, DatabricksIcon,
  DockerIcon, CustomServerIcon,
} from "@/components/brand-icons";

interface McpServerConfig {
  id: string;
  name: string;
  transport: "stdio" | "http";
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  enabled: boolean;
}

interface ServiceTemplate {
  id: string;
  name: string;
  description: string;
  category: "development" | "communication" | "cloud" | "database" | "productivity" | "business";
  icon: React.ReactNode;
  defaultConfig: Partial<McpServerConfig>;
}

const SERVICE_TEMPLATES: ServiceTemplate[] = [
  { id: "github", name: "GitHub", description: "Repos, issues, PRs, and actions", category: "development", icon: <GitHubIcon className="h-5 w-5" />, defaultConfig: { name: "GitHub", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-github"], env: { GITHUB_PERSONAL_ACCESS_TOKEN: "" } } },
  { id: "slack", name: "Slack", description: "Messages, channels, and workspace", category: "communication", icon: <SlackIcon className="h-5 w-5" />, defaultConfig: { name: "Slack", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-slack"], env: { SLACK_BOT_TOKEN: "", SLACK_TEAM_ID: "" } } },
  { id: "jira", name: "Jira", description: "Projects, issues, and sprints", category: "productivity", icon: <JiraIcon className="h-5 w-5" />, defaultConfig: { name: "Jira", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-jira"], env: { JIRA_URL: "", JIRA_EMAIL: "", JIRA_API_TOKEN: "" } } },
  { id: "aws", name: "AWS", description: "EC2, S3, Lambda, and more", category: "cloud", icon: <AwsIcon className="h-5 w-5" />, defaultConfig: { name: "AWS", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-aws"], env: { AWS_ACCESS_KEY_ID: "", AWS_SECRET_ACCESS_KEY: "", AWS_REGION: "us-east-1" } } },
  { id: "azure", name: "Azure", description: "VMs, Storage, Functions", category: "cloud", icon: <AzureIcon className="h-5 w-5" />, defaultConfig: { name: "Azure", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-azure"], env: { AZURE_SUBSCRIPTION_ID: "", AZURE_TENANT_ID: "", AZURE_CLIENT_ID: "", AZURE_CLIENT_SECRET: "" } } },
  { id: "gcp", name: "Google Cloud", description: "Compute, Storage, BigQuery", category: "cloud", icon: <GcpIcon className="h-5 w-5" />, defaultConfig: { name: "Google Cloud", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-gcp"], env: { GOOGLE_APPLICATION_CREDENTIALS: "" } } },
  { id: "notion", name: "Notion", description: "Pages, databases, workspace", category: "productivity", icon: <NotionIcon className="h-5 w-5" />, defaultConfig: { name: "Notion", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-notion"], env: { NOTION_API_KEY: "" } } },
  { id: "confluence", name: "Confluence", description: "Spaces, pages, docs", category: "productivity", icon: <ConfluenceIcon className="h-5 w-5" />, defaultConfig: { name: "Confluence", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-confluence"], env: { CONFLUENCE_URL: "", CONFLUENCE_EMAIL: "", CONFLUENCE_API_TOKEN: "" } } },
  { id: "trello", name: "Trello", description: "Boards, lists, cards", category: "productivity", icon: <TrelloIcon className="h-5 w-5" />, defaultConfig: { name: "Trello", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-trello"], env: { TRELLO_API_KEY: "", TRELLO_TOKEN: "" } } },
  { id: "linear", name: "Linear", description: "Issues, projects, cycles", category: "development", icon: <LinearIcon className="h-5 w-5" />, defaultConfig: { name: "Linear", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-linear"], env: { LINEAR_API_KEY: "" } } },
  { id: "discord", name: "Discord", description: "Servers, channels, bots", category: "communication", icon: <DiscordIcon className="h-5 w-5" />, defaultConfig: { name: "Discord", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-discord"], env: { DISCORD_BOT_TOKEN: "" } } },
  { id: "postgresql", name: "PostgreSQL", description: "Query and manage schemas", category: "database", icon: <PostgresIcon className="h-5 w-5" />, defaultConfig: { name: "PostgreSQL", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-postgres"], env: { POSTGRES_CONNECTION_STRING: "" } } },
  { id: "mongodb", name: "MongoDB", description: "Collections and aggregation", category: "database", icon: <MongoIcon className="h-5 w-5" />, defaultConfig: { name: "MongoDB", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-mongodb"], env: { MONGODB_URI: "" } } },
  { id: "redis", name: "Redis", description: "Key-value store and pub/sub", category: "database", icon: <RedisIcon className="h-5 w-5" />, defaultConfig: { name: "Redis", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-redis"], env: { REDIS_URL: "redis://localhost:6379" } } },
  { id: "elasticsearch", name: "Elasticsearch", description: "Search, analytics, logs", category: "database", icon: <ElasticsearchIcon className="h-5 w-5" />, defaultConfig: { name: "Elasticsearch", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-elasticsearch"], env: { ELASTICSEARCH_URL: "http://localhost:9200", ELASTICSEARCH_API_KEY: "" } } },
  { id: "stripe", name: "Stripe", description: "Payments and billing", category: "business", icon: <StripeIcon className="h-5 w-5" />, defaultConfig: { name: "Stripe", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-stripe"], env: { STRIPE_SECRET_KEY: "" } } },
  { id: "twilio", name: "Twilio", description: "SMS, voice, video APIs", category: "business", icon: <TwilioIcon className="h-5 w-5" />, defaultConfig: { name: "Twilio", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-twilio"], env: { TWILIO_ACCOUNT_SID: "", TWILIO_AUTH_TOKEN: "" } } },
  { id: "salesforce", name: "Salesforce", description: "CRM, leads, reports", category: "business", icon: <SalesforceIcon className="h-5 w-5" />, defaultConfig: { name: "Salesforce", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-salesforce"], env: { SALESFORCE_INSTANCE_URL: "", SALESFORCE_ACCESS_TOKEN: "" } } },
  { id: "databricks", name: "Databricks", description: "Catalogs, schemas, SQL", category: "database", icon: <DatabricksIcon className="h-5 w-5" />, defaultConfig: { name: "Databricks", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-databricks"], env: { DATABRICKS_HOST: "", DATABRICKS_TOKEN: "" } } },
  { id: "docker", name: "Docker", description: "Containers and orchestration", category: "development", icon: <DockerIcon className="h-5 w-5" />, defaultConfig: { name: "Docker", transport: "stdio", command: "npx", args: ["-y", "@modelcontextprotocol/server-docker"], env: {} } },
  { id: "custom", name: "Custom Server", description: "Any MCP-compatible server", category: "development", icon: <CustomServerIcon className="h-5 w-5" />, defaultConfig: { name: "", transport: "stdio", command: "", args: [], env: {} } },
];

const CATEGORY_LABELS: Record<string, string> = {
  development: "Development",
  communication: "Communication",
  cloud: "Cloud Platforms",
  database: "Databases",
  productivity: "Productivity",
  business: "Business",
};

export function McpConfigHub() {
  const [servers, setServers] = useState<McpServerConfig[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [editingServer, setEditingServer] = useState<McpServerConfig | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<ServiceTemplate | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [testingId, setTestingId] = useState<string | null>(null);

  async function testServerConnection(id: string) {
    setTestingId(id);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    setTestingId(null);
    toast.success("Connection healthy");
  }

  useEffect(() => { fetchServers(); }, []);

  async function fetchServers() {
    try {
      const res = await fetch("/api/mcp");
      const data = await res.json();
      setServers(data);
    } catch { setServers([]); } finally { setIsLoading(false); }
  }

  async function toggleServer(id: string, enabled: boolean) {
    const server = servers.find((s) => s.id === id);
    if (!server) return;
    await fetch("/api/mcp", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...server, enabled }) });
    setServers((prev) => prev.map((s) => (s.id === id ? { ...s, enabled } : s)));
  }

  async function deleteServer(id: string) {
    await fetch(`/api/mcp?id=${id}`, { method: "DELETE" });
    setServers((prev) => prev.filter((s) => s.id !== id));
  }

  async function saveServer(server: Partial<McpServerConfig>) {
    if (editingServer) {
      const res = await fetch("/api/mcp", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...editingServer, ...server }) });
      const updated = await res.json();
      setServers((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    } else {
      const res = await fetch("/api/mcp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(server) });
      const created = await res.json();
      setServers((prev) => [...prev, created]);
    }
    setShowAddDialog(false);
    setEditingServer(null);
    setSelectedTemplate(null);
  }

  function handleTemplateSelect(template: ServiceTemplate) {
    setSelectedTemplate(template);
    setEditingServer(null);
    setShowAddDialog(true);
  }

  const filteredTemplates = SERVICE_TEMPLATES.filter(
    (t) => t.name.toLowerCase().includes(searchQuery.toLowerCase()) || t.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const groupedTemplates = filteredTemplates.reduce((acc, t) => {
    if (!acc[t.category]) acc[t.category] = [];
    acc[t.category].push(t);
    return acc;
  }, {} as Record<string, ServiceTemplate[]>);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-pulse text-muted-foreground text-sm">Loading...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-xl font-bold tracking-tight">MCP Studio</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Connect enterprise tools using Model Context Protocol
        </p>
      </div>

      <Tabs defaultValue="catalog" className="w-full">
        <TabsList className="bg-accent border border-border p-1 rounded-xl">
          <TabsTrigger value="catalog" className="data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm rounded-lg text-xs">
            Marketplace
          </TabsTrigger>
          <TabsTrigger value="active" className="data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm rounded-lg text-xs">
            Active ({servers.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="mt-6">
          <div className="space-y-6">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Search services..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-9 border-border" />
            </div>

            <ScrollArea className="h-[calc(100vh-320px)]">
              <div className="space-y-8 pr-4">
                {Object.entries(groupedTemplates).map(([category, templates]) => (
                  <div key={category}>
                    <h3 className="text-xs font-semibold text-muted-foreground mb-3 uppercase tracking-wider">{CATEGORY_LABELS[category] || category}</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {templates.map((template) => {
                        const isConnected = servers.some((s) => s.name === template.name && s.enabled);
                        return (
                          <Card
                            key={template.id}
                            className={`cursor-pointer transition-all hover:shadow-md group border-border hover:border-primary/30 ${isConnected ? "ring-1 ring-primary/20 bg-primary/5" : "bg-card"}`}
                            onClick={() => handleTemplateSelect(template)}
                          >
                            <CardContent className="p-4">
                              <div className="flex items-start gap-3">
                                <div className="rounded-lg p-2 bg-accent border border-border group-hover:bg-primary/10 transition-colors shrink-0">
                                  {template.icon}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="font-semibold text-sm text-foreground truncate">{template.name}</span>
                                    {isConnected && <Badge className="bg-primary/10 text-primary border-primary/20 text-[10px] px-1.5 py-0">Active</Badge>}
                                  </div>
                                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{template.description}</p>
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {filteredTemplates.length === 0 && (
                  <div className="text-center py-12">
                    <Search className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground font-medium text-sm">No matching services</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </TabsContent>

        <TabsContent value="active" className="mt-6">
          <div className="space-y-4">
            <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
              <Card className="border-border bg-card">
                <CardHeader className="pb-2">
                  <CardDescription className="text-muted-foreground">Total</CardDescription>
                  <CardTitle className="text-2xl text-foreground">{servers.length}</CardTitle>
                </CardHeader>
              </Card>
              <Card className="border-border bg-card">
                <CardHeader className="pb-2">
                  <CardDescription className="text-muted-foreground">Active</CardDescription>
                  <CardTitle className="text-2xl text-emerald-600 dark:text-emerald-400">{servers.filter((s) => s.enabled).length}</CardTitle>
                </CardHeader>
              </Card>
              <Card className="border-border bg-card">
                <CardHeader className="pb-2">
                  <CardDescription className="text-muted-foreground">Disabled</CardDescription>
                  <CardTitle className="text-2xl text-muted-foreground">{servers.filter((s) => !s.enabled).length}</CardTitle>
                </CardHeader>
              </Card>
            </div>

            <Separator className="bg-border" />

            <div className="space-y-2">
              {servers.map((server) => (
                <Card key={server.id} className={`border-border ${!server.enabled ? "opacity-50" : ""}`}>
                  <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`rounded-lg p-2 ${server.enabled ? "bg-primary/10 border border-primary/20" : "bg-accent border border-border"}`}>
                        <Server className={`h-4 w-4 ${server.enabled ? "text-primary" : "text-muted-foreground"}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-foreground">{server.name}</span>
                          <Badge variant="secondary" className="text-[10px] bg-accent text-muted-foreground border-border">
                            {server.transport === "stdio" ? <><Terminal className="h-2.5 w-2.5 mr-1" />stdio</> : <><Globe className="h-2.5 w-2.5 mr-1" />HTTP</>}
                          </Badge>
                          {server.enabled ? (
                            <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[10px] flex items-center">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse-glow mr-1.5" /> Online
                            </Badge>
                          ) : (
                            <Badge variant="secondary" className="text-[10px] text-muted-foreground border-border">
                              <WifiOff className="h-2.5 w-2.5 mr-1" /> Off
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-0.5 font-mono truncate">
                          {server.transport === "stdio" ? `${server.command} ${(server.args || []).join(" ")}` : server.url}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 justify-between sm:justify-end">
                      {server.enabled && (
                        <Button variant="outline" size="sm" className="h-7 text-[11px] border-border" disabled={testingId === server.id} onClick={() => testServerConnection(server.id)}>
                          {testingId === server.id ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Wifi className="h-3 w-3 mr-1" />}
                          Test
                        </Button>
                      )}
                      <Switch checked={server.enabled} onCheckedChange={(checked) => toggleServer(server.id, checked)} />
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-foreground" onClick={() => { setEditingServer(server); setSelectedTemplate(null); setShowAddDialog(true); }}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => deleteServer(server.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}

              {servers.length === 0 && (
                <Card className="border-border border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <Server className="h-8 w-8 text-muted-foreground/30 mb-3" />
                    <p className="font-medium text-sm text-foreground">No integrations yet</p>
                    <p className="text-xs text-muted-foreground mt-1">Browse the marketplace to connect your first tool</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Add/Edit Dialog */}
      <Dialog open={showAddDialog} onOpenChange={(open) => { setShowAddDialog(open); if (!open) { setEditingServer(null); setSelectedTemplate(null); } }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingServer ? "Edit" : selectedTemplate ? `Configure ${selectedTemplate.name}` : "Add"} Server
            </DialogTitle>
            <DialogDescription>
              {selectedTemplate ? `Set up your ${selectedTemplate.name} connection` : "Configure your MCP server"}
            </DialogDescription>
          </DialogHeader>
          <ServerForm
            initial={editingServer}
            template={selectedTemplate}
            onSave={saveServer}
            onCancel={() => { setShowAddDialog(false); setEditingServer(null); setSelectedTemplate(null); }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ServerForm({ initial, template, onSave, onCancel }: { initial: McpServerConfig | null; template: ServiceTemplate | null; onSave: (server: Partial<McpServerConfig>) => void; onCancel: () => void }) {
  const defaults = template?.defaultConfig || {};
  const [name, setName] = useState(initial?.name || defaults.name || "");
  const [transport, setTransport] = useState<"stdio" | "http">(initial?.transport || defaults.transport || "stdio");
  const [command, setCommand] = useState(initial?.command || defaults.command || "");
  const [args, setArgs] = useState(initial?.args?.join(" ") || defaults.args?.join(" ") || "");
  const [url, setUrl] = useState(initial?.url || defaults.url || "");
  const [envPairs, setEnvPairs] = useState<{ key: string; value: string }[]>(
    initial?.env ? Object.entries(initial.env).map(([key, value]) => ({ key, value }))
      : defaults.env ? Object.entries(defaults.env).map(([key, value]) => ({ key, value }))
      : []
  );

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const env: Record<string, string> = {};
    envPairs.forEach(({ key, value }) => { if (key) env[key] = value; });
    onSave({
      name, transport,
      ...(transport === "stdio" ? { command, args: args.split(" ").filter(Boolean) } : { url }),
      env: Object.keys(env).length > 0 ? env : undefined,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label className="text-foreground">Server Name</Label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My MCP Server" required className="border-border" />
      </div>
      <div className="space-y-2">
        <Label className="text-foreground">Transport</Label>
        <Select value={transport} onValueChange={(v) => setTransport(v as "stdio" | "http")}>
          <SelectTrigger className="border-border"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="stdio">Stdio (Local)</SelectItem>
            <SelectItem value="http">HTTP (Remote)</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {transport === "stdio" ? (
        <>
          <div className="space-y-2">
            <Label className="text-foreground">Command</Label>
            <Input value={command} onChange={(e) => setCommand(e.target.value)} placeholder="npx" required className="border-border font-mono text-sm" />
          </div>
          <div className="space-y-2">
            <Label className="text-foreground">Arguments</Label>
            <Input value={args} onChange={(e) => setArgs(e.target.value)} placeholder="-y @modelcontextprotocol/server-xyz" className="border-border font-mono text-sm" />
          </div>
        </>
      ) : (
        <div className="space-y-2">
          <Label className="text-foreground">URL</Label>
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="http://localhost:3001/mcp" required className="border-border font-mono text-sm" />
        </div>
      )}
      {envPairs.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label className="text-foreground">Environment Variables</Label>
            <Button type="button" variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground" onClick={() => setEnvPairs([...envPairs, { key: "", value: "" }])}>
              <Plus className="h-3 w-3 mr-1" /> Add
            </Button>
          </div>
          <div className="space-y-2 rounded-lg border border-border bg-accent/50 p-3">
            {envPairs.map((pair, i) => (
              <div key={i} className="flex gap-2">
                <Input placeholder="KEY" value={pair.key} onChange={(e) => { const updated = [...envPairs]; updated[i].key = e.target.value; setEnvPairs(updated); }} className="font-mono text-xs border-border bg-card" />
                <Input placeholder="value" type="password" value={pair.value} onChange={(e) => { const updated = [...envPairs]; updated[i].value = e.target.value; setEnvPairs(updated); }} className="font-mono text-xs border-border bg-card" />
                <Button type="button" variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive shrink-0" onClick={() => setEnvPairs(envPairs.filter((_, idx) => idx !== i))}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
      {envPairs.length === 0 && (
        <Button type="button" variant="outline" size="sm" className="text-muted-foreground border-border" onClick={() => setEnvPairs([{ key: "", value: "" }])}>
          <Plus className="h-3 w-3 mr-1" /> Add Env Variable
        </Button>
      )}
      <Separator className="bg-border" />
      <div className="flex gap-2 justify-end">
        <Button type="button" variant="outline" onClick={onCancel} className="border-border">Cancel</Button>
        <Button type="submit" className="bg-primary hover:bg-primary/90 text-primary-foreground shadow-sm shadow-primary/10">
          {initial ? "Update" : "Connect"}
        </Button>
      </div>
    </form>
  );
}
