import type { Provider } from "./scoutios.js";

export interface GitHubIssueQuery {
  owner: string;
  repo: string;
  issue: number | string;
  comment?: number | string;
}

export interface GitHubIssueIdentity {
  id: string;
  rootId: string;
  parentId?: string;
}

export interface GitHubPreviewPayload {
  author: string;
}

export function githubIssueIdentity(query: GitHubIssueQuery): GitHubIssueIdentity;
export function isPublicGitHubResponse(value: unknown): boolean;

/**
 * The reader must make anonymous, redirect-free reads from api.github.com.
 * The provider verifies the parent issue before reading a comment. A Run
 * supplies collectRelated so parent validation reuses the parent collection.
 */
export function githubIssuePreview(read: (path: string, signal: AbortSignal) => Promise<unknown>):
  Provider<GitHubIssueQuery, GitHubPreviewPayload>;
