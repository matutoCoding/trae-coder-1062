import { create } from "zustand";

type StationType = "bath" | "grooming" | "full";
type StationStatus = "available" | "occupied" | "maintenance";
type AppointmentStatus = "pending" | "checked_in" | "in_service" | "completed" | "cancelled";

interface Station {
  id: string;
  name: string;
  type: StationType;
  status: StationStatus;
  created_at: string;
}

interface ServicePackage {
  id: string;
  name: string;
  description: string;
  duration: number;
  price: number;
  pet_type: "dog" | "cat" | "other";
  station_type: StationType;
}

interface Appointment {
  id: string;
  pet_name: string;
  owner_name: string;
  owner_phone: string;
  pet_type: "dog" | "cat" | "other";
  package_id: string;
  station_id: string | null;
  date: string;
  start_time: string;
  end_time: string;
  status: AppointmentStatus;
  queue_number: number | null;
  assigned_window_id: string | null;
  created_at: string;
  package_name?: string;
  station_name?: string;
  duration?: number;
  price?: number;
  station_type?: string;
}

interface AllocationResult {
  stationId: string | null;
  score: number;
  reason: string;
  alternatives: { stationId: string; score: number; reason: string }[];
}

interface QueueEntry {
  id: string;
  appointmentId: string;
  queueNumber: number;
  petName: string;
  ownerName: string;
  packageName: string;
  stationType: string;
  status: "waiting" | "serving" | "transferred" | "completed";
  windowId?: string;
}

interface WindowStatus {
  id: string;
  name: string;
  window_order: number;
  queue: QueueEntry[];
  current: QueueEntry | null;
}

interface LoadBalanceInfo {
  windowId: string;
  queueLength: number;
  servingCount: number;
  loadScore: number;
}

interface DashboardOverview {
  totalAppointments: number;
  inServiceCount: number;
  waitingCount: number;
  availableStations: number;
  completedCount: number;
}

interface StationTimeline {
  id: string;
  name: string;
  type: string;
  status: string;
  appointments: Appointment[];
}

interface WindowLoad {
  id: string;
  name: string;
  window_order: number;
  queueLength: number;
  servingCount: number;
  loadScore: number;
}

type ActivePage = "dashboard" | "appointments" | "stations" | "calling" | "packages";

async function apiFetch<T>(url: string, options?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    if (!res.ok) return null;
    const json = await res.json();
    if (json && json.success && json.data !== undefined) {
      return json.data as T;
    }
    return json as T;
  } catch {
    return null;
  }
}

interface AppState {
  activePage: ActivePage;
  setActivePage: (page: ActivePage) => void;

  stations: Station[];
  fetchStations: () => Promise<void>;
  createStation: (data: Partial<Station>) => Promise<Station | null>;
  updateStation: (id: string, data: Partial<Station>) => Promise<Station | null>;
  deleteStation: (id: string) => Promise<boolean>;

  packages: ServicePackage[];
  fetchPackages: () => Promise<void>;
  createPackage: (data: Partial<ServicePackage>) => Promise<ServicePackage | null>;
  updatePackage: (id: string, data: Partial<ServicePackage>) => Promise<ServicePackage | null>;
  deletePackage: (id: string) => Promise<boolean>;

  appointments: Appointment[];
  allocationResult: AllocationResult | null;
  fetchAppointments: (params?: Record<string, string>) => Promise<void>;
  createAppointment: (data: Record<string, unknown>) => Promise<{ appointment: Appointment; allocation: AllocationResult } | null>;
  cancelAppointment: (id: string) => Promise<boolean>;

  callingWindows: WindowStatus[];
  loadBalance: LoadBalanceInfo[];
  fetchCallingWindows: () => Promise<void>;
  fetchLoadBalance: () => Promise<void>;
  checkin: (appointmentId: string) => Promise<QueueEntry | null>;
  callNext: (windowId: string) => Promise<QueueEntry | null>;
  transferEntry: (entryId: string, fromWindowId: string, toWindowId: string) => Promise<QueueEntry | null>;

  dashboard: DashboardOverview | null;
  stationTimelines: StationTimeline[];
  windowLoads: WindowLoad[];
  fetchDashboard: () => Promise<void>;
  fetchStationTimelines: (date?: string) => Promise<void>;
  fetchWindowLoads: () => Promise<void>;
}

export const useStore = create<AppState>((set, get) => ({
  activePage: "dashboard",
  setActivePage: (page) => set({ activePage: page }),

  stations: [],
  fetchStations: async () => {
    const data = await apiFetch<Station[]>("/api/stations");
    if (data) set({ stations: data });
  },
  createStation: async (data) => {
    const result = await apiFetch<Station>("/api/stations", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (result) {
      set({ stations: [...get().stations, result] });
      return result;
    }
    return null;
  },
  updateStation: async (id, data) => {
    const result = await apiFetch<Station>(`/api/stations/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
    if (result) {
      set({ stations: get().stations.map((s) => (s.id === id ? result : s)) });
      return result;
    }
    return null;
  },
  deleteStation: async (id) => {
    const result = await apiFetch<{ success: boolean }>(`/api/stations/${id}`, { method: "DELETE" });
    if (result) {
      set({ stations: get().stations.filter((s) => s.id !== id) });
      return true;
    }
    return false;
  },

  packages: [],
  fetchPackages: async () => {
    const data = await apiFetch<ServicePackage[]>("/api/packages");
    if (data) set({ packages: data });
  },
  createPackage: async (data) => {
    const result = await apiFetch<ServicePackage>("/api/packages", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (result) {
      set({ packages: [...get().packages, result] });
      return result;
    }
    return null;
  },
  updatePackage: async (id, data) => {
    const result = await apiFetch<ServicePackage>(`/api/packages/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
    if (result) {
      set({ packages: get().packages.map((p) => (p.id === id ? result : p)) });
      return result;
    }
    return null;
  },
  deletePackage: async (id) => {
    const result = await apiFetch<{ success: boolean }>(`/api/packages/${id}`, { method: "DELETE" });
    if (result) {
      set({ packages: get().packages.filter((p) => p.id !== id) });
      return true;
    }
    return false;
  },

  appointments: [],
  allocationResult: null,
  fetchAppointments: async (params) => {
    const query = params ? "?" + new URLSearchParams(params).toString() : "";
    const data = await apiFetch<Appointment[]>(`/api/appointments${query}`);
    if (data) set({ appointments: data });
  },
  createAppointment: async (data) => {
    const result = await apiFetch<{ data: Appointment; allocation: AllocationResult }>("/api/appointments", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (result) {
      const appt = result.data || (result as unknown as Appointment);
      const alloc = result.allocation;
      set({
        appointments: [...get().appointments, appt],
        allocationResult: alloc,
      });
      return { appointment: appt, allocation: alloc };
    }
    return null;
  },
  cancelAppointment: async (id) => {
    const result = await apiFetch<Appointment>(`/api/appointments/${id}`, { method: "DELETE" });
    if (result) {
      set({ appointments: get().appointments.map((a) => (a.id === id ? result : a)) });
      return true;
    }
    return false;
  },

  callingWindows: [],
  loadBalance: [],
  fetchCallingWindows: async () => {
    const data = await apiFetch<WindowStatus[]>("/api/calling/windows");
    if (data) set({ callingWindows: data });
  },
  fetchLoadBalance: async () => {
    const data = await apiFetch<LoadBalanceInfo[]>("/api/calling/load-balance");
    if (data) set({ loadBalance: data });
  },
  checkin: async (appointmentId) => {
    const result = await apiFetch<QueueEntry>("/api/calling/checkin", {
      method: "POST",
      body: JSON.stringify({ appointmentId }),
    });
    if (result) {
      await get().fetchCallingWindows();
      await get().fetchLoadBalance();
    }
    return result;
  },
  callNext: async (windowId) => {
    const result = await apiFetch<QueueEntry>("/api/calling/call-next", {
      method: "POST",
      body: JSON.stringify({ windowId }),
    });
    if (result) {
      await get().fetchCallingWindows();
    }
    return result;
  },
  transferEntry: async (entryId, fromWindowId, toWindowId) => {
    const result = await apiFetch<QueueEntry>("/api/calling/transfer", {
      method: "POST",
      body: JSON.stringify({ entryId, fromWindowId, toWindowId }),
    });
    if (result) {
      await get().fetchCallingWindows();
      await get().fetchLoadBalance();
    }
    return result;
  },

  dashboard: null,
  stationTimelines: [],
  windowLoads: [],
  fetchDashboard: async () => {
    const data = await apiFetch<DashboardOverview>("/api/dashboard/overview");
    if (data) set({ dashboard: data });
  },
  fetchStationTimelines: async (date) => {
    const query = date ? `?date=${date}` : "";
    const data = await apiFetch<StationTimeline[]>(`/api/dashboard/station-timeline${query}`);
    if (data) set({ stationTimelines: data });
  },
  fetchWindowLoads: async () => {
    const data = await apiFetch<WindowLoad[]>("/api/dashboard/window-load");
    if (data) set({ windowLoads: data });
  },
}));

export type {
  Station,
  ServicePackage,
  Appointment,
  AllocationResult,
  QueueEntry,
  WindowStatus,
  LoadBalanceInfo,
  DashboardOverview,
  StationTimeline,
  WindowLoad,
  ActivePage,
  StationType,
  StationStatus,
  AppointmentStatus,
};
