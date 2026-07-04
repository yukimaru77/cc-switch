import { invoke } from "@tauri-apps/api/core";

export interface DriftFinding {
  kind: string;
  app: string;
  name: string;
  detail: string;
  action: string;
  fixable?: boolean;
}

export interface DriftReport {
  digest: string | null;
  findings: DriftFinding[];
  fixed?: string[];
}

export const driftApi = {
  async getReport(): Promise<DriftReport> {
    return await invoke("get_drift_report");
  },

  async runCheck(fix: boolean): Promise<DriftReport> {
    return await invoke("run_drift_check", { fix });
  },
};
