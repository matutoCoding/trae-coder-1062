import { useEffect, useMemo, useState } from "react";
import { Plus, X, MapPin, Sparkles, Check } from "lucide-react";
import { useStore } from "@/store";
import type { Appointment, AppointmentStatus, AllocationResult } from "@/store";

const STATUS_TABS: { key: AppointmentStatus | "all"; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "pending", label: "待叫号" },
  { key: "checked_in", label: "已签到" },
  { key: "in_service", label: "服务中" },
  { key: "completed", label: "已完成" },
  { key: "cancelled", label: "已取消" },
];

const STATUS_PILLS: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  checked_in: "bg-blue-100 text-blue-700",
  in_service: "bg-emerald/10 text-emerald",
  completed: "bg-gray-100 text-gray-500",
  cancelled: "bg-red-100 text-red-600",
};

const STATUS_LABELS: Record<string, string> = {
  pending: "待叫号",
  checked_in: "已签到",
  in_service: "服务中",
  completed: "已完成",
  cancelled: "已取消",
};

const PET_TYPES = [
  { value: "dog", label: "🐕 犬" },
  { value: "cat", label: "🐈 猫" },
  { value: "other", label: "🐾 其他" },
];

function AllocationDisplay({ allocation, stationName }: { allocation: AllocationResult; stationName?: string }) {
  return (
    <div className="bg-emerald/5 rounded-xl p-4 border border-emerald/20">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles size={16} className="text-emerald" />
        <span className="text-sm font-heading font-bold text-emerald">自动分配结果</span>
      </div>
      <div className="flex items-center gap-2 mb-2">
        <MapPin size={14} className="text-primary" />
        <span className="text-sm font-body text-primary-dark">
          推荐工位：<strong className="text-primary">{stationName || allocation.stationId || "无可用工位"}</strong>
        </span>
      </div>
      <div className="mb-2">
        <div className="flex items-center gap-2 text-xs text-primary-dark/50 font-body mb-1">
          紧凑度评分
          <span className="font-bold text-primary">{allocation.score}</span>
          <span className="text-primary-dark/30">/100</span>
        </div>
        <div className="h-2 bg-warm rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald rounded-full transition-all duration-500"
            style={{ width: `${Math.min(allocation.score, 100)}%` }}
          />
        </div>
      </div>
      <p className="text-xs text-primary-dark/60 font-body">{allocation.reason}</p>
      {allocation.alternatives && allocation.alternatives.length > 0 && (
        <div className="mt-3 pt-3 border-t border-emerald/10">
          <p className="text-xs font-heading font-bold text-primary-dark/40 mb-1">其他候选：</p>
          <ul className="space-y-1">
            {allocation.alternatives.slice(0, 3).map((alt, i) => (
              <li key={i} className="text-[11px] font-body text-primary-dark/50">
                · {alt.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function NewAppointmentModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}) {
  const packages = useStore((s) => s.packages);
  const stations = useStore((s) => s.stations);
  const createAppointment = useStore((s) => s.createAppointment);
  const lastCreateError = useStore((s) => s.lastCreateError);
  const [createdResult, setCreatedResult] = useState<{
    appointment: Appointment;
    allocation: AllocationResult;
  } | null>(null);

  const [petName, setPetName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPhone, setOwnerPhone] = useState("");
  const [petType, setPetType] = useState<"dog" | "cat" | "other">("dog");
  const [packageId, setPackageId] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setCreatedResult(null);
      setPetName("");
      setOwnerName("");
      setOwnerPhone("");
      setPetType("dog");
      setPackageId("");
      setStartTime("09:00");
      setEndTime("");
      const d = new Date();
      setDate(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
      );
    }
  }, [open]);

  useEffect(() => {
    if (packageId && startTime) {
      const pkg = packages.find((p) => p.id === packageId);
      if (pkg) {
        const [h, m] = startTime.split(":").map(Number);
        const totalMin = h * 60 + m + pkg.duration;
        const eh = Math.floor(totalMin / 60);
        const em = totalMin % 60;
        setEndTime(`${String(eh).padStart(2, "0")}:${String(em).padStart(2, "0")}`);
      }
    }
  }, [packageId, startTime, packages]);

  const handleSubmit = async () => {
    if (!petName || !ownerName || !ownerPhone || !packageId || !date || !startTime) return;
    setSaving(true);
    const result = await createAppointment({
      pet_name: petName,
      owner_name: ownerName,
      owner_phone: ownerPhone,
      pet_type: petType,
      package_id: packageId,
      date,
      start_time: startTime,
      end_time: endTime,
    });
    setSaving(false);
    if (result) {
      setCreatedResult(result);
      onCreated?.();
    }
  };

  if (!open) return null;

  const filteredPkgs = packages.filter((p) => p.pet_type === petType);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-xl shadow-warm-lg w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-primary-100">
          <h3 className="font-heading font-bold text-lg text-primary-dark">
            {createdResult ? "预约创建成功" : "新建预约"}
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-warm transition-colors">
            <X size={20} />
          </button>
        </div>

        {createdResult ? (
          <div className="p-6 space-y-4">
            <div className="bg-emerald/10 rounded-xl p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald flex items-center justify-center">
                <Check size={22} className="text-white" />
              </div>
              <div>
                <p className="font-heading font-bold text-emerald">预约已提交</p>
                <p className="text-sm font-body text-emerald/80">
                  {createdResult.appointment.pet_name} ·{" "}
                  {createdResult.appointment.package_name}
                </p>
              </div>
            </div>

            <AllocationDisplay
              allocation={createdResult.allocation}
              stationName={stations.find(
                (s) => s.id === createdResult.allocation.stationId
              )?.name}
            />

            <div className="bg-warm/50 rounded-xl p-4 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-body text-primary-dark/50">预约时间</span>
                <span className="font-body font-bold text-primary-dark">
                  {createdResult.appointment.date} {createdResult.appointment.start_time}-
                  {createdResult.appointment.end_time}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="font-body text-primary-dark/50">分配工位</span>
                <span className="font-body font-bold text-primary">
                  {stations.find((s) => s.id === createdResult.allocation.stationId)?.name ||
                    "未分配"}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="font-body text-primary-dark/50">排队号</span>
                <span className="font-heading font-extrabold text-primary text-lg">
                  #{createdResult.appointment.queue_number}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => {
                  setCreatedResult(null);
                  setPetName("");
                  setOwnerName("");
                  setOwnerPhone("");
                  setPackageId("");
                }}
                className="btn-secondary"
              >
                继续新建
              </button>
              <button onClick={onClose} className="btn-primary">
                完成
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">
                宠物名称
              </label>
              <input
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="输入宠物名"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">
                  主人姓名
                </label>
                <input
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">
                  联系电话
                </label>
                <input
                  value={ownerPhone}
                  onChange={(e) => setOwnerPhone(e.target.value)}
                  className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">
                宠物类型
              </label>
              <div className="flex gap-2">
                {PET_TYPES.map((pt) => (
                  <button
                    key={pt.value}
                    onClick={() => {
                      setPetType(pt.value as "dog" | "cat" | "other");
                      setPackageId("");
                    }}
                    className={`px-4 py-2 rounded-xl text-sm font-heading font-bold transition-all ${
                      petType === pt.value ? "bg-primary text-white" : "bg-warm text-primary-dark"
                    }`}
                  >
                    {pt.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">
                服务套餐
              </label>
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                <option value="">请选择套餐</option>
                {filteredPkgs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} - ¥{p.price} ({p.duration}分钟)
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">
                  日期
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">
                  开始时间
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>
              <div>
                <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">
                  结束时间
                </label>
                <input
                  type="time"
                  value={endTime}
                  readOnly
                  className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body bg-warm/50 text-primary-dark/50 focus:outline-none"
                />
              </div>
            </div>

            {lastCreateError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3">
                <p className="text-sm font-body text-red-700 font-bold">⚠ {lastCreateError}</p>
                <p className="text-xs font-body text-red-600 mt-1">
                  请调整预约时间或联系店长查看工位排期。
                </p>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <button onClick={onClose} className="btn-secondary">
                取消
              </button>
              <button
                onClick={handleSubmit}
                disabled={saving}
                className="btn-primary disabled:opacity-50"
              >
                {saving ? "提交中..." : "确认预约"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function Appointments() {
  const appointments = useStore((s) => s.appointments);
  const stations = useStore((s) => s.stations);
  const fetchAppointments = useStore((s) => s.fetchAppointments);
  const fetchPackages = useStore((s) => s.fetchPackages);
  const fetchStations = useStore((s) => s.fetchStations);
  const cancelAppointment = useStore((s) => s.cancelAppointment);
  const [modalOpen, setModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | "all">("all");

  useEffect(() => {
    fetchAppointments();
    fetchPackages();
    fetchStations();
  }, [fetchAppointments, fetchPackages, fetchStations]);

  const filtered = useMemo(
    () =>
      statusFilter === "all"
        ? appointments
        : appointments.filter((a) => a.status === statusFilter),
    [appointments, statusFilter]
  );

  const stationName = (stationId: string | null, fallback?: string) => {
    if (fallback) return fallback;
    if (!stationId) return "-";
    return stations.find((s) => s.id === stationId)?.name || stationId;
  };

  return (
    <div className="max-w-6xl space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5 overflow-x-auto">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-xl text-xs font-heading font-bold transition-all whitespace-nowrap ${
                statusFilter === tab.key
                  ? "bg-primary text-white"
                  : "bg-warm text-primary-dark/60 hover:bg-primary-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="btn-primary flex items-center gap-1.5 text-sm"
        >
          <Plus size={16} /> 新建预约
        </button>
      </div>

      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-warm/60">
                <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">
                  宠物
                </th>
                <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">
                  主人
                </th>
                <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">
                  套餐
                </th>
                <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">
                  日期
                </th>
                <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">
                  时间
                </th>
                <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">
                  工位
                </th>
                <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">
                  状态
                </th>
                <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">
                  操作
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="text-center py-12 text-primary-dark/30 font-body"
                  >
                    暂无预约记录
                  </td>
                </tr>
              ) : (
                filtered.map((apt: Appointment) => (
                  <tr
                    key={apt.id}
                    className="border-t border-primary-50 hover:bg-warm/30 transition-colors"
                  >
                    <td className="px-4 py-3 font-body font-medium">
                      {apt.pet_name}
                      {apt.queue_number && (
                        <span className="ml-2 text-[10px] font-heading font-bold bg-primary/10 text-primary rounded-full px-1.5 py-0.5">
                          #{apt.queue_number}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-body text-primary-dark/60">{apt.owner_name}</td>
                    <td className="px-4 py-3 font-body text-primary-dark/60">
                      {apt.package_name || apt.package_id}
                    </td>
                    <td className="px-4 py-3 font-body text-primary-dark/60">{apt.date}</td>
                    <td className="px-4 py-3 font-body text-primary-dark/60">
                      {apt.start_time}-{apt.end_time}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-body ${
                          apt.station_id ? "text-primary-dark" : "text-red-500"
                        }`}
                      >
                        {apt.station_id && <MapPin size={12} />}
                        <span className="font-bold">
                          {stationName(apt.station_id, apt.station_name)}
                        </span>
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`status-pill ${
                          STATUS_PILLS[apt.status] ?? "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {STATUS_LABELS[apt.status] ?? apt.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {apt.status !== "completed" && apt.status !== "cancelled" && (
                        <button
                          onClick={() => cancelAppointment(apt.id)}
                          className="text-xs text-red-500 hover:text-red-700 font-body transition-colors"
                        >
                          取消
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <NewAppointmentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreated={() => fetchAppointments()}
      />
    </div>
  );
}
