import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const GITHUB_API = "https://api.github.com";

function getHeaders(): Record<string, string> {
  const token = process.env.GITHUB_PERSONAL_ACCESS_TOKEN;
  if (!token) throw new Error("GITHUB_PERSONAL_ACCESS_TOKEN not set");
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "OrbitAI-MCP/1.0",
  };
}

async function githubFetch(path: string, options?: RequestInit): Promise<unknown> {
  const res = await fetch(`${GITHUB_API}${path}`, { ...options, headers: { ...getHeaders(), ...options?.headers } });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub API ${res.status}: ${body}`);
  }
  return res.json();
}

export function createGitHubServer(): McpServer {
  const server = new McpServer({ name: "github-mcp", version: "1.0.0" });

  server.tool(
    "github_list_repos",
    "List repositories for the authenticated user or a specified owner",
    {
      owner: z.string().optional().describe("GitHub username or org. Omit for authenticated user repos"),
      per_page: z.number().optional().describe("Results per page (default 30, max 100)"),
      sort: z.enum(["created", "updated", "pushed", "full_name"]).optional().describe("Sort order"),
    },
    async ({ owner, per_page, sort }) => {
      try {
        const params = new URLSearchParams();
        if (per_page) params.set("per_page", String(per_page));
        if (sort) params.set("sort", sort);
        const qs = params.toString() ? `?${params}` : "";
        const endpoint = owner ? `/users/${owner}/repos${qs}` : `/user/repos${qs}`;
        const repos = await githubFetch(endpoint) as Record<string, unknown>[];
        const summary = repos.map((r: Record<string, unknown>) => ({
          name: r.name,
          full_name: r.full_name,
          description: r.description,
          language: r.language,
          stargazers_count: r.stargazers_count,
          updated_at: r.updated_at,
        }));
        return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "github_get_repo",
    "Get detailed information about a specific repository",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
    },
    async ({ owner, repo }) => {
      try {
        const data = await githubFetch(`/repos/${owner}/${repo}`) as Record<string, unknown>;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "github_list_issues",
    "List issues in a repository with filtering options",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      state: z.enum(["open", "closed", "all"]).optional().describe("Filter by state (default: open)"),
      labels: z.string().optional().describe("Comma-separated label names to filter by"),
      per_page: z.number().optional().describe("Results per page (default 30)"),
      sort: z.enum(["created", "updated", "comments"]).optional().describe("Sort field"),
    },
    async ({ owner, repo, state, labels, per_page, sort }) => {
      try {
        const params = new URLSearchParams();
        if (state) params.set("state", state);
        if (labels) params.set("labels", labels);
        if (per_page) params.set("per_page", String(per_page));
        if (sort) params.set("sort", sort);
        const qs = params.toString() ? `?${params}` : "";
        const issues = await githubFetch(`/repos/${owner}/${repo}/issues${qs}`) as Record<string, unknown>[];
        const summary = issues.map((i: Record<string, unknown>) => ({
          number: i.number,
          title: i.title,
          state: i.state,
          user: (i.user as Record<string, unknown>)?.login,
          labels: (i.labels as Array<Record<string, unknown>>)?.map((l) => l.name),
          created_at: i.created_at,
          updated_at: i.updated_at,
          comments: i.comments,
        }));
        return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "github_get_issue",
    "Get detailed information about a specific issue including comments",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      issue_number: z.number().describe("Issue number"),
    },
    async ({ owner, repo, issue_number }) => {
      try {
        const [issue, comments] = await Promise.all([
          githubFetch(`/repos/${owner}/${repo}/issues/${issue_number}`) as Promise<Record<string, unknown>>,
          githubFetch(`/repos/${owner}/${repo}/issues/${issue_number}/comments`) as Promise<Record<string, unknown>[]>,
        ]);
        return { content: [{ type: "text", text: JSON.stringify({ ...issue, comments_data: comments }, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "github_create_issue",
    "Create a new issue in a repository",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      title: z.string().describe("Issue title"),
      body: z.string().optional().describe("Issue body/description (Markdown)"),
      labels: z.array(z.string()).optional().describe("Labels to apply"),
      assignees: z.array(z.string()).optional().describe("GitHub usernames to assign"),
    },
    async ({ owner, repo, title, body, labels, assignees }) => {
      try {
        const result = await githubFetch(`/repos/${owner}/${repo}/issues`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, body, labels, assignees }),
        }) as Record<string, unknown>;
        return { content: [{ type: "text", text: JSON.stringify({ number: result.number, title: result.title, html_url: result.html_url }, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "github_list_pull_requests",
    "List pull requests in a repository",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      state: z.enum(["open", "closed", "all"]).optional().describe("Filter by state (default: open)"),
      per_page: z.number().optional().describe("Results per page (default 30)"),
    },
    async ({ owner, repo, state, per_page }) => {
      try {
        const params = new URLSearchParams();
        if (state) params.set("state", state);
        if (per_page) params.set("per_page", String(per_page));
        const qs = params.toString() ? `?${params}` : "";
        const prs = await githubFetch(`/repos/${owner}/${repo}/pulls${qs}`) as Record<string, unknown>[];
        const summary = prs.map((pr: Record<string, unknown>) => ({
          number: pr.number,
          title: pr.title,
          state: pr.state,
          user: (pr.user as Record<string, unknown>)?.login,
          head: (pr.head as Record<string, unknown>)?.ref,
          base: (pr.base as Record<string, unknown>)?.ref,
          created_at: pr.created_at,
          updated_at: pr.updated_at,
          merged: pr.merged,
          mergeable: pr.mergeable,
        }));
        return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "github_get_pull_request",
    "Get detailed information about a specific pull request including diff and reviews",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      pull_number: z.number().describe("Pull request number"),
    },
    async ({ owner, repo, pull_number }) => {
      try {
        const [pr, reviews] = await Promise.all([
          githubFetch(`/repos/${owner}/${repo}/pulls/${pull_number}`) as Promise<Record<string, unknown>>,
          githubFetch(`/repos/${owner}/${repo}/pulls/${pull_number}/reviews`) as Promise<Record<string, unknown>[]>,
        ]);
        const reviewSummary = reviews.map((r: Record<string, unknown>) => ({
          user: (r.user as Record<string, unknown>)?.login,
          state: r.state,
          submitted_at: r.submitted_at,
        }));
        return { content: [{ type: "text", text: JSON.stringify({ ...pr, reviews: reviewSummary }, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "github_list_branches",
    "List branches in a repository",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      per_page: z.number().optional().describe("Results per page (default 30)"),
    },
    async ({ owner, repo, per_page }) => {
      try {
        const params = per_page ? `?per_page=${per_page}` : "";
        const branches = await githubFetch(`/repos/${owner}/${repo}/branches${params}`) as Record<string, unknown>[];
        const summary = branches.map((b: Record<string, unknown>) => ({
          name: b.name,
          commit: (b.commit as Record<string, unknown>)?.sha,
          protected: b.protected,
        }));
        return { content: [{ type: "text", text: JSON.stringify(summary, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "github_get_file",
    "Get the contents of a file or directory from a repository",
    {
      owner: z.string().describe("Repository owner"),
      repo: z.string().describe("Repository name"),
      path: z.string().describe("File or directory path"),
      ref: z.string().optional().describe("Branch, tag, or commit SHA (default: default branch)"),
    },
    async ({ owner, repo, path, ref }) => {
      try {
        const params = ref ? `?ref=${ref}` : "";
        const data = await githubFetch(`/repos/${owner}/${repo}/contents/${path}${params}`) as Record<string, unknown>;
        if (Array.isArray(data)) {
          const items = data.map((item: Record<string, unknown>) => ({
            name: item.name,
            type: item.type,
            path: item.path,
            size: item.size,
          }));
          return { content: [{ type: "text", text: JSON.stringify(items, null, 2) }] };
        }
        const content = (data as Record<string, unknown>).content;
        const decoded = content ? Buffer.from(content as string, "base64").toString("utf-8") : "";
        return { content: [{ type: "text", text: decoded }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  server.tool(
    "github_search",
    "Search GitHub for repositories, issues, or code",
    {
      query: z.string().describe("Search query"),
      type: z.enum(["repositories", "issues", "code"]).describe("What to search for"),
      per_page: z.number().optional().describe("Results per page (default 30)"),
    },
    async ({ query, type, per_page }) => {
      try {
        const endpoint = type === "repositories" ? "/search/repositories" : type === "issues" ? "/search/issues" : "/search/code";
        const params = new URLSearchParams({ q: query });
        if (per_page) params.set("per_page", String(per_page));
        const data = await githubFetch(`${endpoint}?${params}`) as Record<string, unknown>;
        return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
      } catch (error) {
        return { content: [{ type: "text", text: `Error: ${error instanceof Error ? error.message : String(error)}` }], isError: true };
      }
    }
  );

  return server;
}
