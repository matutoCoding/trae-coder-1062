import { useEffect, useState } from "react";
import { Plus, X, Edit2, Trash2, Clock, DollarSign } from "lucide-react";
import { useStore } from "@/store";
import type { ServicePackage, StationType } from "@/store";

const PET_ICONS: Record<string, string> = {
  dog: "🐕",
  cat: "🐈",
  other: "🐾",
};

const PET_LABELS: Record<string, string> = {
  dog: "犬",
  cat: "猫",
  other: "其他",
};

const STATION_TYPE_LABELS: Record<StationType, string> = {
  bath: "洗浴",
  grooming: "美容",
  full: "综合",
};

function PackageModal({
  open,
  onClose,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  initial?: ServicePackage | null;
}) {
  const createPackage = useStore((s) => s.createPackage);
  const updatePackage = useStore((s) => s.updatePackage);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState(60);
  const [price, setPrice] = useState(0);
  const [petType, setPetType] = useState<"dog" | "cat" | "other">("dog");
  const [stationType, setStationType] = useState<StationType>("bath");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (initial) {
      setName(initial.name);
      setDescription(initial.description);
      setDuration(initial.duration);
      setPrice(initial.price);
      setPetType(initial.pet_type);
      setStationType(initial.station_type);
    } else {
      setName("");
      setDescription("");
      setDuration(60);
      setPrice(0);
      setPetType("dog");
      setStationType("bath");
    }
  }, [initial, open]);

  const handleSubmit = async () => {
    if (!name || price <= 0 || duration <= 0) return;
    setSaving(true);
    if (initial) {
      await updatePackage(initial.id, { name, description, duration, price, pet_type: petType, station_type: stationType });
    } else {
      await createPackage({ name, description, duration, price, pet_type: petType, station_type: stationType });
    }
    setSaving(false);
    onClose();
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-xl shadow-warm-lg w-full max-w-md mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-primary-100">
          <h3 className="font-heading font-bold text-lg text-primary-dark">
            {initial ? "编辑套餐" : "新增套餐"}
          </h3>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-warm transition-colors">
            <X size={20} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">套餐名称</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              placeholder="如：基础洗浴"
            />
          </div>
          <div>
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">描述</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
              placeholder="套餐说明"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">时长(分钟)</label>
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                min={1}
                className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">价格(元)</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                min={0}
                className="w-full border border-primary-100 rounded-xl px-3 py-2 text-sm font-body focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">适用宠物</label>
            <div className="flex gap-2">
              {(["dog", "cat", "other"] as const).map((pt) => (
                <button
                  key={pt}
                  onClick={() => setPetType(pt)}
                  className={`px-4 py-2 rounded-xl text-sm font-heading font-bold transition-all ${
                    petType === pt ? "bg-primary text-white" : "bg-warm text-primary-dark"
                  }`}
                >
                  {PET_ICONS[pt]} {PET_LABELS[pt]}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-heading font-bold text-primary-dark/70 mb-1">所需工位类型</label>
            <div className="flex gap-2">
              {(["bath", "grooming", "full"] as StationType[]).map((st) => (
                <button
                  key={st}
                  onClick={() => setStationType(st)}
                  className={`px-4 py-2 rounded-xl text-sm font-heading font-bold transition-all ${
                    stationType === st ? "bg-primary text-white" : "bg-warm text-primary-dark"
                  }`}
                >
                  {STATION_TYPE_LABELS[st]}
                </button>
              ))}
            </div>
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

export default function Packages() {
  const packages = useStore((s) => s.packages);
  const fetchPackages = useStore((s) => s.fetchPackages);
  const deletePackage = useStore((s) => s.deletePackage);
  const [modalOpen, setModalOpen] = useState(false);
  const [editPkg, setEditPkg] = useState<ServicePackage | null>(null);

  useEffect(() => {
    fetchPackages();
  }, [fetchPackages]);

  const handleEdit = (pkg: ServicePackage) => {
    setEditPkg(pkg);
    setModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm("确定删除此套餐？")) {
      await deletePackage(id);
    }
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setEditPkg(null);
  };

  return (
    <div className="max-w-6xl space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="font-heading font-bold text-xl text-primary-dark">套餐管理</h2>
        <button onClick={() => setModalOpen(true)} className="btn-primary flex items-center gap-1.5 text-sm">
          <Plus size={16} /> 新增套餐
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {packages.map((pkg) => (
          <div key={pkg.id} className="card animate-fade-in">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-3xl">{PET_ICONS[pkg.pet_type]}</span>
                <div>
                  <h4 className="font-heading font-bold text-primary-dark">{pkg.name}</h4>
                  <span className="text-xs font-body text-primary-dark/40">{PET_LABELS[pkg.pet_type]} · {STATION_TYPE_LABELS[pkg.station_type]}</span>
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => handleEdit(pkg)}
                  className="p-1 rounded-lg hover:bg-warm transition-colors text-primary-dark/40 hover:text-primary"
                >
                  <Edit2 size={14} />
                </button>
                <button
                  onClick={() => handleDelete(pkg.id)}
                  className="p-1 rounded-lg hover:bg-red-50 transition-colors text-primary-dark/40 hover:text-red-500"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
            {pkg.description && (
              <p className="text-xs font-body text-primary-dark/50 mb-3 line-clamp-2">{pkg.description}</p>
            )}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1 bg-emerald/10 text-emerald px-2.5 py-1 rounded-lg">
                <DollarSign size={12} />
                <span className="text-sm font-heading font-bold">¥{pkg.price}</span>
              </div>
              <div className="flex items-center gap-1 bg-primary-100 text-primary-dark px-2.5 py-1 rounded-lg">
                <Clock size={12} />
                <span className="text-sm font-heading font-bold">{pkg.duration}分钟</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {packages.length === 0 && (
        <div className="card text-center py-12">
          <span className="text-4xl">📦</span>
          <p className="text-sm font-body text-primary-dark/40 mt-2">暂无套餐，点击新增添加</p>
        </div>
      )}

      <PackageModal open={modalOpen} onClose={handleCloseModal} initial={editPkg} />
    </div>
  );
}
