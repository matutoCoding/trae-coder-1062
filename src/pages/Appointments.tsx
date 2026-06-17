import { useEffect, useState } from "react";
import { Plus, X, MapPin, Sparkles } from "lucide-react";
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

function NewAppointmentModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const packages = useStore((s) => s.packages);
  const createAppointment = useStore((s) => s.createAppointment);
  const allocationResult = useStore((s) => s.allocationResult);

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
    await createAppointment({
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
    onClose();
  };

  if (!open) return null;

  const filteredPkgs = packages.filter((p) => p.pet_type === petType);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-xl shadow-warm-lg w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-primary-100">
          <h3 className="font-heading font-bold text-lg text-primary-dark">新建预约</h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-warm transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">宠物名称</label>
            <input
              value={petName}
              onChange={(e) => setPetName(e.target.value)}
              className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="输入宠物名"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">主人姓名</label>
              <input
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">联系电话</label>
              <input
                value={ownerPhone}
                onChange={(e) => setOwnerPhone(e.target.value)}
                className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">宠物类型</label>
            <div className="flex gap-2">
              {PET_TYPES.map((pt) => (
                <button
                  key={pt.value}
                  onClick={() => { setPetType(pt.value as "dog" | "cat" | "other"); setPackageId(""); }}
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
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">服务套餐</label>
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
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">日期</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">开始时间</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">结束时间</label>
              <input
                type="time"
                value={endTime}
                readOnly
                className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body bg-warm/50 text-primary-dark/50 focus:outline-none"
              />
            </div>
          </div>

          {allocationResult && (
            <AllocationDisplay allocation={allocationResult} />
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onClose} className="btn-secondary">取消</button>
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="btn-primary disabled:opacity-50"
            >
              {saving ? "提交中..." : "确认预约"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AllocationDisplay({ allocation }: { allocation: AllocationResult }) {
  return (
    <div className="bg-emerald/5 rounded-xl p-4 border border-emerald/20">
      <div className="flex items-center gap-2 mb-2">
        <Sparkles size={16} className="text-emerald" />
        <span className="text-sm font-heading font-bold text-emerald">自动分配结果</span>
      </div>
      <div className="flex items-center gap-2 mb-2">
        <MapPin size={14} className="text-primary" />
        <span className="text-sm font-body text-primary-dark">
          推荐工位：<strong>{allocation.stationId || "无可用工位"}</strong>
        </span>
      </div>
      <div className="mb-2">
        <div className="flex items-center gap-2 text-xs text-primary-dark/50 font-body mb-1">
          紧凑度评分
          <span className="font-bold text-primary">{allocation.score}</span>
        </div>
        <div className="h-2 bg-warm rounded-full overflow-hidden">
          <div
            className="h-full bg-emerald rounded-full transition-all duration-500"
            style={{ width: `${Math.min(allocation.score, 100)}%` }}
          />
        </div>
      </div>
      <p className="text-xs text-primary-dark/50 font-body">{allocation.reason}</p>
    </div>
  );
}

export default function Appointments() {
  const appointments = useStore((s) => s.appointments);
  const fetchAppointments = useStore((s) => s.fetchAppointments);
  const fetchPackages = useStore((s) => s.fetchPackages);
  const cancelAppointment = useStore((s) => s.cancelAppointment);
  const [modalOpen, setModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | "all">("all");

  useEffect(() => {
    fetchAppointments();
    fetchPackages();
  }, [fetchAppointments, fetchPackages]);

  const filtered = statusFilter === "all"
    ? appointments
    : appointments.filter((a) => a.status === statusFilter);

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
        <button onClick={() => setModalOpen(true)} className="btn-primary flex items-center gap-1.5 text-sm">
          <Plus size={16} /> 新建预约
        </button>
      </div>

      <div className="card overflow-hidden p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-warm/60">
              <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">宠物</th>
              <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">主人</th>
              <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">套餐</th>
              <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">日期</th>
              <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">时间</th>
              <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">状态</th>
              <th className="text-left px-4 py-3 font-heading font-bold text-primary-dark/60">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-12 text-primary-dark/30 font-body">
                  暂无预约记录
                </td>
              </tr>
            ) : (
              filtered.map((apt: Appointment) => (
                <tr key={apt.id} className="border-t border-primary-50 hover:bg-warm/30 transition-colors">
                  <td className="px-4 py-3 font-body font-medium">{apt.pet_name}</td>
                  <td className="px-4 py-3 font-body text-primary-dark/60">{apt.owner_name}</td>
                  <td className="px-4 py-3 font-body text-primary-dark/60">{apt.package_name || apt.package_id}</td>
                  <td className="px-4 py-3 font-body text-primary-dark/60">{apt.date}</td>
                  <td className="px-4 py-3 font-body text-primary-dark/60">
                    {apt.start_time}-{apt.end_time}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`status-pill ${STATUS_PILLS[apt.status] ?? "bg-gray-100 text-gray-500"}`}>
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

      <NewAppointmentModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
