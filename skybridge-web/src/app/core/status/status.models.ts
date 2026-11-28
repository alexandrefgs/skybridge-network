export type StatusComponentName = 'Api' | 'Database' | 'Vatsim' | 'Ivao' | 'SimBrief';
export type ServiceState = 'Operational' | 'Degraded' | 'Outage';

export interface StatusPoint {
  atUtc: string;
  responseMs: number | null;
  state: ServiceState;
}

export interface StatusDay {
  date: string;
  state: ServiceState | null;
}

export interface StatusComponentData {
  component: StatusComponentName;
  state: ServiceState | null;
  responseMs: number | null;
  uptimePercent: number | null;
  days: StatusDay[];
  last24Hours: StatusPoint[];
}

export interface StatusEvent {
  component: StatusComponentName;
  state: ServiceState;
  startedAtUtc: string;
  endedAtUtc: string | null;
}

export interface SystemStatus {
  overall: ServiceState | null;
  checkedAtUtc: string | null;
  version: string;
  startedAtUtc: string;
  region: string;
  components: StatusComponentData[];
  events: StatusEvent[];
}