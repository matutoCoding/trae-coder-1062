import { useEffect, useState } from "react";
import { Plus, X, Edit2, Trash2 } from "lucide-react";
import { useStore } from "@/store";
import type { Station, StationType, StationStatus } from "@/store";

const TYPE_LABELS: Record<StationType, { label: string; color: string }> = {
  bath: { label: "🛁 洗浴", color: "bg-blue-100 text-blue-700" },
  grooming: { label: "✂️ 美容", color: "bg-purple-100 text-purple-700" },
  full: { label: "🌟 综合", color: "bg-primary-100 text-primary-dark" },
};

const STATUS_COLORS: Record<StationStatus, string> = {
  available: "bg-emerald",
  occupied: "bg-primary",
  maintenance: "bg-red-400",
};

const STATUS_LABELS: Record<StationStatus, string> = {
  available: "空闲",
  occupied: "占用",
  maintenance: "维护",
};

function StationModal({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial?: Station | null;
}) {
  const createStation = useStore((s) => s.createStation);
  const updateStation = useStore((s) => s.updateStation);
  const [name, setName] = useState("");
  const [type, setType] = useState<StationType>("bath");
  const [status, setStatus] = useState<StationStatus>("available");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initial) {
      setName(initial.name);
      setType(initial.type);
      setStatus(initial.status);
    } else {
      setName("");
      setType("bath");
      setStatus("available");
    }
  }, [initial, open]);

  const handleSubmit = async () => {
    if (!name) return;
    setSaving(true);
    if (initial) {
      await updateStation(initial.id, { name, type, status });
    } else {
      await createStation({ name, type, status });
    }
    setSaving(false);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-xl shadow-warm-lg w-full max-w-md mx-4">
        <div className="flex items-center justify-between px-6 py-4 border-b border-primary-100">
          <h3 className="font-heading font-bold text-lg text-primary-dark">
            {initial ? "编辑工位" : "新增工位"}
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-warm transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">工位名称</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="如：1号洗浴台"
            />
          </div>
          <div>
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">工位类型</label>
            <div className="flex gap-2">
              {(["bath", "grooming", "full"] as StationType[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={`px-4 py-2 rounded-xl text-sm font-heading font-bold transition-all ${
                    type === t ? "bg-primary text-white" : "bg-warm text-primary-dark"
                  }`}
                >
                  {TYPE_LABELS[t].label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">状态</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as StationStatus)}
              className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="available">空闲</option>
              <option value="occupied">占用</option>
              <option value="maintenance">维护中</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button onClick={onClose} className="btn-secondary">取消</button>
            <button onClick={handleSubmit} disabled={saving} className="btn-primary disabled:opacity-50">
              {saving ? "保存中..." : "保存"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function StationTimelineView({
  station,
  onClose,
}: {
  station: Station;
  onClose: () => void;
}) {
  const [appointments, setAppointments] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/stations/${station.id}/schedule?date=${new Date().toISOString().slice(0, 10)}`)
      .then((r) => r.json())
      .then((json) => setAppointments(json.data ?? []))
      .catch(() => setAppointments([]))
      .finally(() => setLoading(false));
  }, [station.id]);

  const toX = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    return ((h - 8 + m / 60) / 12) * 100;
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading font-bold text-primary-dark">{station.name} - 今日排程</h3>
        <button onClick={onClose} className="text-xs text-primary hover:text-primary-600 font-body">关闭</button>
      </div>
      {loading ? (
        <p className="text-sm text-primary-dark/40 font-body">加载中...</p>
      ) : appointments.length === 0 ? (
        <p className="text-sm text-primary-dark/40 font-body">今日暂无排程</p>
      ) : (
        <div className="relative h-10 bg-emerald/5 rounded">
          {Array.from({ length: 13 }, (_, i) => i + 8).map((h) => (
            <div
              key={h}
              className="absolute top-0 bottom-0 border-l border-primary-100/30"
              style={{ left: `${((h - 8) / 12) * 100}%` }}
            />
          ))}
          {appointments.map((appt, i) => {
            const st = appt.start_time as string;
            const et = appt.end_time as string;
            const left = Math.max(0, toX(st));
            const right = Math.min(100, toX(et));
            return (
              <div
                key={i}
                className="absolute top-1 bottom-1 bg-primary/80 rounded text-white text-[10px] flex items-center justify-center font-body truncate px-1"
                style={{ left: `${left}%`, width: `${right - left}%` }}
                title={`${appt.pet_name} - ${appt.package_name} (${st}-${et})`}
              >
                {appt.pet_name as string}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Stations() {
  const stations = useStore((s) => s.stations);
  const fetchStations = useStore((s) => s.fetchStations);
  const deleteStation = useStore((s) => s.deleteStation);
  const [modalOpen, setModalOpen] = useState(false);
  const [editStation, setEditStation] = useState<Station | null>(null);
  const [timelineStation, setTimelineStation] = useState<Station | null>(null);

  useEffect(() => {
    fetchStations();
  }, [fetchStations]);

  const handleEdit = (station: Station) => {
    setEditStation(station);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm("确定删除此工位？")) {
      await deleteStation(id);
    }
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setEditStation(null);
  };

  return (
    <div className="max-w-6xl space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-heading font-bold text-xl text-primary-dark">工位管理</h2>
        <button onClick={() => setModalOpen(true)} className="btn-primary flex items-center gap-1.5 text-sm">
          <Plus size={16} /> 新增工位
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {stations.map((station) => {
          const typeInfo = TYPE_LABELS[station.type];
          const statusColor = STATUS_COLORS[station.status];
          return (
            <div key={station.id} className="card animate-fade-in">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h4 className="font-heading font-bold text-primary-dark">{station.name}</h4>
                  <span className={`status-pill ${typeInfo.color} mt-1`}>{typeInfo.label}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className={`w-2.5 h-2.5 rounded-full ${statusColor}`} />
                  <span className="text-xs font-body text-primary-dark/50">{STATUS_LABELS[station.status]}</span>
                </div>
              </div>
              <div className="h-2 bg-warm rounded-full overflow-hidden mb-3">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    station.status === "occupied" ? "bg-primary" : station.status === "available" ? "bg-emerald" : "bg-red-400"
                  }`}
                  style={{ width: station.status === "occupied" ? "75%" : station.status === "available" ? "15%" : "100%" }}
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setTimelineStation(station)}
                  className="text-xs text-primary hover:text-primary-600 font-body transition-colors"
                >
                  排程
                </button>
                <button
                  onClick={() => handleEdit(station)}
                  className="p-1 rounded-lg hover:bg-warm transition-colors text-primary-dark/40 hover:text-primary"
                >
                  <Edit2 size={14} />
                </button>
                <button
                  onClick={() => handleDelete(station.id)}
                  className="p-1 rounded-lg hover:bg-red-50 transition-colors text-primary-dark/40 hover:text-red-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {timelineStation && (
        <StationTimelineView
          station={timelineStation}
          onClose={() => setTimelineStation(null)}
        />
      )}

      <StationModal
        open={modalOpen}
        onClose={handleCloseModal}
        initial={editStation}
      />
    </div>
  );
}
