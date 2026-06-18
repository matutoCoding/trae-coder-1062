import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { LayoutDashboard, Calendar, Scissors, Megaphone, Package, Menu, X } from "lucide-react";
import { useStore } from "@/store";
import type { ActivePage, Toast as ToastType } from "@/store";

const navItems: { key: ActivePage; label: string; icon: React.ReactNode; path: string }[] = [
  { key: "dashboard", label: "仪表盘", icon: <LayoutDashboard size={20} />, path: "/" },
  { key: "appointments", label: "预约管理", icon: <Calendar size={20} />, path: "/appointments" },
  { key: "stations", label: "工位管理", icon: <Scissors size={20} />, path: "/stations" },
  { key: "calling", label: "叫号管理", icon: <Megaphone size={20} />, path: "/calling" },
  { key: "packages", label: "套餐管理", icon: <Package size={20} />, path: "/packages" },
];

function ToastContainer() {
  const toasts = useStore((s) => s.toasts);
  const removeToast = useStore((s) => s.removeToast);
  const colorMap: Record<ToastType["type"], string> = {
    success: "bg-emerald",
    error: "bg-red-500",
    info: "bg-primary",
  };
  return (
    <div className="fixed top-4 right-4 z-[100] space-y-2 pointer-events-none">
      {toasts.map((t) => (
      <div
        key={t.id}
        onClick={() => removeToast(t.id)}
        className={`${colorMap[t.type]} text-white px-4 py-2.5 rounded-xl shadow-warm-lg text-sm font-body shadow-lg pointer-events-auto flex items-center justify-between gap-3 min-w-[240px] animate-slide-in`}
      >
        <span>{t.message}</span>
        <button onClick={() => removeToast(t.id)} className="opacity-70 hover:opacity-100">
          <X size={14} />
        </button>
      </div>
    ))}
    </div>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const setActivePage = useStore((s) => s.setActivePage);

  const activeKey = navItems.find((n) => n.path === location.pathname)?.key ?? "dashboard";

  const handleNav = (item: (typeof navItems)[number]) => {
    setActivePage(item.key);
    navigate(item.path);
    setMobileOpen(false);
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <aside
        className={`fixed inset-y-0 left-0 z-30 w-56 bg-white border-r border-primary-100 flex flex-col transition-transform duration-300 md:relative md:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-2.5 px-5 py-5 border-b border-primary-100">
          <span className="text-2xl">🐾</span>
          <h1 className="font-heading font-extrabold text-lg text-primary-dark leading-none">
            宠物美容预约
          </h1>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = activeKey === item.key;
            return (
              <button
                key={item.key}
                onClick={() => handleNav(item)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-heading font-bold transition-all duration-200 ${
                  isActive
                    ? "bg-primary text-white shadow-warm"
                    : "text-primary-dark/70 hover:bg-warm hover:text-primary-dark"
                }`}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-primary-100">
          <p className="text-xs text-primary-dark/40 font-body">© 2026 Pet Groom</p>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/20 md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <main className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 bg-white border-b border-primary-100 flex items-center px-4 md:px-6 gap-3 shrink-0">
          <button
            className="md:hidden p-1.5 rounded-lg hover:bg-warm transition-colors"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <h2 className="font-heading font-bold text-primary-dark">
            {navItems.find((n) => n.key === activeKey)?.label ?? "仪表盘"}
          </h2>
        </header>

        <div className="flex-1 overflow-y-auto p-4 md:p-6">
          {children}
        </div>
      </main>
      <ToastContainer />
    </div>
  );
}
