import { Injectable } from '@nestjs/common';

export interface WorkspaceBasicInfo {
  readonly id: string;
  readonly name: string;
}

/**
 * Decoupled live-usage hooks registered by owning modules (`Workspaces`, `Projects`,
 * `Collaboration`) so `Billing` can count live seats, stakeholders, projects, and storage
 * without creating circular DI cycles with modules that depend on `Entitlements`.
 */
@Injectable()
export class UsageProviderRegistry {
  private seatUsageReader:
    | ((
        workspaceId: string,
        now: Date,
      ) => Promise<{ seats: number; stakeholders: number }>)
    | null = null;
  private workspaceOwnerReader:
    | ((workspaceId: string) => Promise<string | null>)
    | null = null;
  private workspaceInfoReader:
    | ((workspaceId: string) => Promise<WorkspaceBasicInfo | null>)
    | null = null;
  private allWorkspacesReader: (() => Promise<WorkspaceBasicInfo[]>) | null =
    null;
  private projectCountReader: (() => Promise<number>) | null = null;
  private storageBytesReader: (() => Promise<number>) | null = null;

  registerWorkspaceProviders(providers: {
    getLiveSeatUsage: (
      workspaceId: string,
      now: Date,
    ) => Promise<{ seats: number; stakeholders: number }>;
    getWorkspaceOwnerId: (workspaceId: string) => Promise<string | null>;
    getWorkspaceById: (workspaceId: string) => Promise<WorkspaceBasicInfo | null>;
    listAllActiveWorkspaces: () => Promise<WorkspaceBasicInfo[]>;
  }): void {
    this.seatUsageReader = providers.getLiveSeatUsage;
    this.workspaceOwnerReader = providers.getWorkspaceOwnerId;
    this.workspaceInfoReader = providers.getWorkspaceById;
    this.allWorkspacesReader = providers.listAllActiveWorkspaces;
  }

  registerProjectCountReader(reader: () => Promise<number>): void {
    this.projectCountReader = reader;
  }

  registerStorageBytesReader(reader: () => Promise<number>): void {
    this.storageBytesReader = reader;
  }

  async getLiveSeatUsage(
    workspaceId: string,
    now: Date,
  ): Promise<{ seats: number; stakeholders: number }> {
    if (!this.seatUsageReader) return { seats: 0, stakeholders: 0 };
    return this.seatUsageReader(workspaceId, now);
  }

  async getWorkspaceOwnerId(workspaceId: string): Promise<string | null> {
    if (!this.workspaceOwnerReader) return null;
    return this.workspaceOwnerReader(workspaceId);
  }

  async getWorkspaceById(
    workspaceId: string,
  ): Promise<WorkspaceBasicInfo | null> {
    if (!this.workspaceInfoReader) return null;
    return this.workspaceInfoReader(workspaceId);
  }

  async listAllActiveWorkspaces(): Promise<WorkspaceBasicInfo[]> {
    if (!this.allWorkspacesReader) return [];
    return this.allWorkspacesReader();
  }

  async getProjectCountInCurrentWorkspace(): Promise<number> {
    if (!this.projectCountReader) return 0;
    return this.projectCountReader();
  }

  async getStorageBytesInCurrentWorkspace(): Promise<number> {
    if (!this.storageBytesReader) return 0;
    return this.storageBytesReader();
  }
}
