export interface GitConfig {
  enabled: boolean;
  autoCommitOnDownload: boolean;
  autoPushAfterCommit: boolean;
  autoPullBeforeUpload: boolean;
  commitMessageTemplate: string;
}

export interface GitInfo {
  isRepo: boolean;
  branch: string | null;
  remote: string | null;
  dirty: boolean;
  uncommitted: number;
  ahead: number;
  behind: number;
  lastCommitMessage: string | null;
  lastCommitHash: string | null;
}
