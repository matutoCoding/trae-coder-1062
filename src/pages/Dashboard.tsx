import { useEffect, useState, useRef } from "react";
import { CalendarCheck, Zap, Clock, Armchair } from "lucide-react";
import { useStore } from "@/store";

function AnimatedCounter({ target, duration = 800 }: { target: number; duration?: number }) {
  const [count, setCount] = useState(0);
  const ref = useRef(false);

  useEffect(() => {
    if (ref.current) return;
    ref.current = true;
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(eased * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [target, duration]);

  return <span>{count}</span>;
}

const STAT_CARDS = [
  { key: "totalAppointments", label: "今日预约", icon: <CalendarCheck size={22} />, color: "bg-primary/10 text-primary" },
  { key: "inServiceCount", label: "进行中", icon: <Zap size={22} />, color: "bg-emerald/10 text-emerald" },
  { key: "waitingCount", label: "等待叫号", icon: <Clock size={22} />, color: "bg-yellow-400/10 text-yellow-600" },
  { key: "availableStations", label: "空闲工位", icon: <Armchair size={22} />, color: "bg-blue-400/10 text-blue-600" },
] as const;

function StatCards({ data }: { data: Record<string, number> | null }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {STAT_CARDS.map((card, i) => (
        <div
          key={card.key}
          className="card flex items-center gap-4 animate-fade-in"
          style={{ animationDelay: `${i * 100}ms` }}
        >
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${card.color}`}>
            {card.icon}
          </div>
          <div>
            <p className="text-2xl font-heading font-extrabold text-primary-dark">
              <AnimatedCounter target={data?.[card.key] ?? 0} />
            </p>
            <p className="text-sm text-primary-dark/50 font-body">{card.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function GanttChart() {
  const timelines = useStore((s) => s.stationTimelines);

  const toX = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    return ((h - 8 + m / 60) / 12) * 100;
  };

  if (timelines.length === 0) {
    return (
      <div className="card">
        <h3 className="font-heading font-bold text-primary-dark mb-4">工位甘特图</h3>
        <p className="text-sm text-primary-dark/40 font-body">暂无工位时间线数据</p>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <h3 className="font-heading font-bold text-primary-dark mb-4">工位甘特图</h3>
      <div className="overflow-x-auto">
        <div className="min-w-[700px]">
          <div className="flex border-b border-primary-100 pb-1 mb-1">
            <div className="w-28 shrink-0 text-xs text-primary-dark/40 font-body" />
            {Array.from({ length: 13 }, (_, i) => i + 8).map((h) => (
              <div
                key={h}
                className="flex-1 text-[10px] text-primary-dark/40 font-body text-center"
              >
                {h}:00
              </div>
            ))}
          </div>

          {timelines.map((station) => (
            <div key={station.id} className="flex items-center border-b border-primary-50 last:border-0">
              <div className="w-28 shrink-0 text-xs font-heading font-bold text-primary-dark/70 pr-2 truncate">
                {station.name}
              </div>
              <div className="flex-1 relative h-8 bg-emerald/5 rounded">
                {Array.from({ length: 12 }, (_, i) => i + 8).map((h) => (
                  <div
                    key={h}
                    className="absolute top-0 bottom-0 border-l border-primary-100/30"
                    style={{ left: `${((h - 8) / 12) * 100}%` }}
                  />
                ))}
                {station.appointments
                  .map((appt, i) => {
                    const left = Math.max(0, toX(appt.start_time));
                    const right = Math.min(100, toX(appt.end_time));
                    const width = right - left;
                    return (
                      <div
                        key={i}
                        className="absolute top-1 bottom-1 bg-primary/80 rounded text-white text-[9px] flex items-center justify-center font-body truncate px-1"
                        style={{ left: `${left}%`, width: `${width}%` }}
                        title={`${appt.pet_name} - ${appt.package_name || ""}`}
                      >
                        {appt.pet_name}
                      </div>
                    );
                  })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function WindowLoadChart() {
  const windowLoads = useStore((s) => s.windowLoads);
  const maxLoad = Math.max(...windowLoads.map((w) => w.loadScore), 1);

  if (windowLoads.length === 0) {
    return (
      <div className="card">
        <h3 className="font-heading font-bold text-primary-dark mb-4">前台窗口负载</h3>
        <p className="text-sm text-primary-dark/40 font-body">暂无窗口负载数据</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h3 className="font-heading font-bold text-primary-dark mb-4">前台窗口负载</h3>
      <div className="space-y-3">
        {windowLoads.map((w) => {
          const pct = (w.loadScore / maxLoad) * 100;
          const intensity = w.loadScore / maxLoad;
          const barColor =
            intensity > 0.7
              ? "bg-red-400"
              : intensity > 0.4
              ? "bg-yellow-400"
              : "bg-emerald-light";
          return (
            <div key={w.id} className="flex items-center gap-3">
              <span className="w-16 text-xs font-heading font-bold text-primary-dark/70 shrink-0">
                {w.name}
              </span>
              <div className="flex-1 h-6 bg-warm rounded-full overflow-hidden">
                <div
                  className={`h-full ${barColor} rounded-full transition-all duration-500 ease-out`}
                  style={{ width: `${Math.max(pct, 5)}%` }}
                />
              </div>
              <span className="text-xs font-body text-primary-dark/50 w-20 text-right">
                队列{w.queueLength} · 服务{w.servingCount}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const dashboard = useStore((s) => s.dashboard);
  const fetchDashboard = useStore((s) => s.fetchDashboard);
  const fetchStationTimelines = useStore((s) => s.fetchStationTimelines);
  const fetchWindowLoads = useStore((s) => s.fetchWindowLoads);

  useEffect(() => {
    fetchDashboard();
    fetchStationTimelines();
    fetchWindowLoads();
  }, [fetchDashboard, fetchStationTimelines, fetchWindowLoads]);

  return (
    <div className="space-y-6 max-w-6xl">
      <StatCards data={dashboard as unknown as Record<string, number> | null} />
      <GanttChart />
      <WindowLoadChart />
    </div>
  );
}
