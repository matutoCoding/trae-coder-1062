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
  package_pet_type?: string;
  station_type_name?: string;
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

interface Toast {
  id: string;
  type: "success" | "error" | "info";
  message: string;
}

type ActivePage = "dashboard" | "appointments" | "stations" | "calling" | "packages";

async function apiFetch<T>(
  url: string,
  options?: RequestInit
): Promise<{ data: T | null; error: string | null; raw?: unknown }> {
  try {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const json = await res.json();
    if (!res.ok) {
      return {
        data: null,
        error: (json && json.error) || `请求失败 (${res.status})`,
        raw: json,
      };
    }
    if (json && json.success && json.data !== undefined) {
      return { data: json.data as T, error: null, raw: json };
    }
    return { data: json as T, error: null, raw: json };
  } catch (e) {
    return { data: null, error: (e as Error).message || "网络错误" };
  }
}

interface AppState {
  activePage: ActivePage;
  setActivePage: (page: ActivePage) => void;

  toasts: Toast[];
  addToast: (type: Toast["type"], message: string) => void;
  removeToast: (id: string) => void;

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
  lastCreateError: string | null;
  fetchAppointments: (params?: Record<string, string>) => Promise<void>;
  createAppointment: (
    data: Record<string, unknown>
  ) => Promise<{ appointment: Appointment; allocation: AllocationResult } | null>;
  cancelAppointment: (id: string) => Promise<boolean>;

  callingWindows: WindowStatus[];
  loadBalance: LoadBalanceInfo[];
  fetchCallingWindows: () => Promise<void>;
  fetchLoadBalance: () => Promise<void>;
  checkin: (appointmentId: string) => Promise<QueueEntry | null>;
  callNext: (windowId: string) => Promise<QueueEntry | null>;
  transferEntry: (
    entryId: string,
    fromWindowId: string,
    toWindowId: string
  ) => Promise<QueueEntry | null>;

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

  toasts: [],
  addToast: (type, message) => {
    const id = crypto.randomUUID();
    set({ toasts: [...get().toasts, { id, type, message }] });
    setTimeout(() => {
      set({ toasts: get().toasts.filter((t) => t.id !== id) });
    }, 3500);
  },
  removeToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),

  stations: [],
  fetchStations: async () => {
    const { data } = await apiFetch<Station[]>("/api/stations");
    if (data) set({ stations: data });
  },
  createStation: async (data) => {
    const res = await apiFetch<Station>("/api/stations", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (res.data) {
      set({ stations: [...get().stations, res.data] });
      get().addToast("success", "工位已创建");
      return res.data;
    }
    get().addToast("error", res.error || "创建失败");
    return null;
  },
  updateStation: async (id, data) => {
    const res = await apiFetch<Station>(`/api/stations/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
    if (res.data) {
      set({ stations: get().stations.map((s) => (s.id === id ? res.data! : s)) });
      get().addToast("success", "工位已更新");
      return res.data;
    }
    get().addToast("error", res.error || "更新失败");
    return null;
  },
  deleteStation: async (id) => {
    const res = await apiFetch<{ success: boolean }>(`/api/stations/${id}`, {
      method: "DELETE",
    });
    if (res.data) {
      set({ stations: get().stations.filter((s) => s.id !== id) });
      get().addToast("success", "工位已删除");
      return true;
    }
    get().addToast("error", res.error || "删除失败");
    return false;
  },

  packages: [],
  fetchPackages: async () => {
    const { data } = await apiFetch<ServicePackage[]>("/api/packages");
    if (data) set({ packages: data });
  },
  createPackage: async (data) => {
    const res = await apiFetch<ServicePackage>("/api/packages", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (res.data) {
      set({ packages: [...get().packages, res.data] });
      get().addToast("success", "套餐已创建");
      return res.data;
    }
    get().addToast("error", res.error || "创建失败");
    return null;
  },
  updatePackage: async (id, data) => {
    const res = await apiFetch<ServicePackage>(`/api/packages/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
    if (res.data) {
      set({ packages: get().packages.map((p) => (p.id === id ? res.data! : p)) });
      get().addToast("success", "套餐已更新");
      return res.data;
    }
    get().addToast("error", res.error || "更新失败");
    return null;
  },
  deletePackage: async (id) => {
    const res = await apiFetch<{ success: boolean }>(`/api/packages/${id}`, {
      method: "DELETE",
    });
    if (res.data) {
      set({ packages: get().packages.filter((p) => p.id !== id) });
      get().addToast("success", "套餐已删除");
      return true;
    }
    get().addToast("error", res.error || "删除失败");
    return false;
  },

  appointments: [],
  allocationResult: null,
  lastCreateError: null,
  fetchAppointments: async (params) => {
    const query = params ? "?" + new URLSearchParams(params).toString() : "";
    const { data } = await apiFetch<Appointment[]>(`/api/appointments${query}`);
    if (data) set({ appointments: data });
  },
  createAppointment: async (data) => {
    const res = await apiFetch<Appointment>("/api/appointments", {
      method: "POST",
      body: JSON.stringify(data),
    });
    if (res.data && res.raw) {
      const raw = res.raw as { data: Appointment; allocation: AllocationResult };
      const appt = raw.data || res.data;
      const alloc = raw.allocation;
      set({
        appointments: [...get().appointments, appt],
        allocationResult: alloc,
        lastCreateError: null,
      });
      get().addToast("success", `预约已创建，分配至${alloc.reason.split(" ")[0]}`);
      return { appointment: appt, allocation: alloc };
    }
    set({ lastCreateError: res.error });
    get().addToast("error", res.error || "创建预约失败");
    return null;
  },
  cancelAppointment: async (id) => {
    const res = await apiFetch<Appointment>(`/api/appointments/${id}`, {
      method: "DELETE",
    });
    if (res.data) {
      set({
        appointments: get().appointments.map((a) => (a.id === id ? res.data! : a)),
      });
      get().addToast("success", "预约已取消");
      return true;
    }
    get().addToast("error", res.error || "取消失败");
    return false;
  },

  callingWindows: [],
  loadBalance: [],
  fetchCallingWindows: async () => {
    const { data } = await apiFetch<WindowStatus[]>("/api/calling/windows");
    if (data) set({ callingWindows: data });
  },
  fetchLoadBalance: async () => {
    const { data } = await apiFetch<LoadBalanceInfo[]>("/api/calling/load-balance");
    if (data) set({ loadBalance: data });
  },
  checkin: async (appointmentId) => {
    const res = await apiFetch<QueueEntry>("/api/calling/checkin", {
      method: "POST",
      body: JSON.stringify({ appointmentId }),
    });
    if (res.data) {
      await get().fetchCallingWindows();
      await get().fetchLoadBalance();
      await get().fetchAppointments();
      const winName =
        res.data.windowId === "w1"
          ? "前台A"
          : res.data.windowId === "w2"
          ? "前台B"
          : "前台C";
      get().addToast("success", `已签到，分配至${winName}，排队号 ${res.data.queueNumber}`);
      return res.data;
    }
    get().addToast("error", res.error || "签到失败");
    return null;
  },
  callNext: async (windowId) => {
    const res = await apiFetch<QueueEntry>("/api/calling/call-next", {
      method: "POST",
      body: JSON.stringify({ windowId }),
    });
    if (res.data) {
      await get().fetchCallingWindows();
      await get().fetchAppointments();
      return res.data;
    }
    if (res.error) get().addToast("error", res.error);
    return null;
  },
  transferEntry: async (entryId, fromWindowId, toWindowId) => {
    const res = await apiFetch<QueueEntry>("/api/calling/transfer", {
      method: "POST",
      body: JSON.stringify({ entryId, fromWindowId, toWindowId }),
    });
    if (res.data) {
      await get().fetchCallingWindows();
      await get().fetchLoadBalance();
      await get().fetchAppointments();
      const winName =
        toWindowId === "w1" ? "前台A" : toWindowId === "w2" ? "前台B" : "前台C";
      get().addToast("success", `已转移至${winName}`);
      return res.data;
    }
    get().addToast("error", res.error || "转移失败");
    return null;
  },

  dashboard: null,
  stationTimelines: [],
  windowLoads: [],
  fetchDashboard: async () => {
    const { data } = await apiFetch<DashboardOverview>("/api/dashboard/overview");
    if (data) set({ dashboard: data });
  },
  fetchStationTimelines: async (date) => {
    const query = date ? `?date=${date}` : "";
    const { data } = await apiFetch<StationTimeline[]>(
      `/api/dashboard/station-timeline${query}`
    );
    if (data) set({ stationTimelines: data });
  },
  fetchWindowLoads: async () => {
    const { data } = await apiFetch<WindowLoad[]>("/api/dashboard/window-load");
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
  Toast,
};
