import { useEffect, useState } from "react";
import { Megaphone, ArrowRightLeft, TrendingDown } from "lucide-react";
import { useStore } from "@/store";
import type { WindowStatus, QueueEntry } from "@/store";

function TransferModal({
  entry,
  windows,
  currentWindowId,
  onClose,
  onTransfer,
}: {
  entry: QueueEntry;
  windows: WindowStatus[];
  currentWindowId: string;
  onClose: () => void;
  onTransfer: (toWindowId: string) => void;
}) {
  const otherWindows = windows.filter((w) => w.id !== currentWindowId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="bg-white rounded-xl shadow-warm-lg w-full max-w-sm mx-4">
        <div className="px-6 py-4 border-b border-primary-100">
          <h3 className="font-heading font-bold text-primary-dark">
            转移 {entry.petName} 至其他窗口
          </h3>
        </div>
        <div className="p-6 space-y-2">
          {otherWindows.map((w) => (
            <button
              key={w.id}
              onClick={() => onTransfer(w.id)}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-warm hover:bg-primary-100 transition-colors"
            >
              <span className="font-heading font-bold text-primary-dark text-sm">{w.name}</span>
              <span className="text-xs font-body text-primary-dark/50">
                队列 {w.queue.length} 人
              </span>
            </button>
          ))}
          <button onClick={onClose} className="w-full btn-secondary mt-3 text-sm">
            取消
          </button>
        </div>
      </div>
    </div>
  );
}

function WindowCard({
  windowStatus,
  onCallNext,
  onTransfer,
}: {
  windowStatus: WindowStatus;
  onCallNext: (windowId: string) => void;
  onTransfer: (entry: QueueEntry, fromWindowId: string) => void;
}) {
  const [calling, setCalling] = useState(false);
  const [pulse, setPulse] = useState(false);

  const queueLen = windowStatus.queue.length;
  const maxLoad = 8;
  const loadPct = Math.min((queueLen / maxLoad) * 100, 100);
  const loadColor =
    queueLen > 5 ? "bg-red-400" : queueLen > 3 ? "bg-yellow-400" : "bg-emerald-light";

  const handleCallNext = async () => {
    setCalling(true);
    setPulse(true);
    await onCallNext(windowStatus.id);
    setTimeout(() => setPulse(false), 600);
    setCalling(false);
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h4 className="font-heading font-bold text-primary-dark">{windowStatus.name}</h4>
        <div className="flex items-center gap-2">
          <div className="h-2 w-16 bg-warm rounded-full overflow-hidden">
            <div
              className={`h-full ${loadColor} rounded-full transition-all duration-500`}
              style={{ width: `${Math.max(loadPct, 5)}%` }}
            />
          </div>
          <span className="text-xs font-body text-primary-dark/40">队列 {queueLen}</span>
        </div>
      </div>

      <div className="text-center mb-4">
        {windowStatus.current ? (
          <div className={pulse ? "animate-pulse-ring" : ""}>
            <div className="text-5xl font-heading font-extrabold text-primary mb-1">
              {windowStatus.current.queueNumber}
            </div>
            <p className="text-sm font-body text-primary-dark/60">
              {windowStatus.current.petName} · {windowStatus.current.packageName}
            </p>
          </div>
        ) : (
          <div className="text-5xl font-heading font-extrabold text-primary-dark/20 mb-1">--</div>
        )}
      </div>

      <button
        onClick={handleCallNext}
        disabled={calling || windowStatus.queue.length === 0}
        className="w-full btn-primary flex items-center justify-center gap-2 disabled:opacity-40 mb-4"
      >
        <Megaphone size={16} />
        {calling ? "叫号中..." : "叫号"}
      </button>

      <div className="space-y-1.5 max-h-40 overflow-y-auto">
        {windowStatus.queue.map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between px-3 py-2 bg-warm/50 rounded-lg"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-heading font-bold text-primary">{entry.queueNumber}</span>
              <span className="text-sm font-body text-primary-dark/70">{entry.petName}</span>
            </div>
            <button
              onClick={() => onTransfer(entry, windowStatus.id)}
              className="p-1 rounded-lg hover:bg-white transition-colors text-primary-dark/30 hover:text-primary"
              title="转移至其他窗口"
            >
              <ArrowRightLeft size={14} />
            </button>
          </div>
        ))}
        {windowStatus.queue.length === 0 && (
          <p className="text-xs text-center text-primary-dark/30 font-body py-2">等待队列为空</p>
        )}
      </div>
    </div>
  );
}

export default function Calling() {
  const callingWindows = useStore((s) => s.callingWindows);
  const loadBalance = useStore((s) => s.loadBalance);
  const fetchCallingWindows = useStore((s) => s.fetchCallingWindows);
  const fetchLoadBalance = useStore((s) => s.fetchLoadBalance);
  const callNext = useStore((s) => s.callNext);
  const transferEntry = useStore((s) => s.transferEntry);

  const [transferTarget, setTransferTarget] = useState<{
    entry: QueueEntry;
    fromWindowId: string;
  } | null>(null);

  useEffect(() => {
    fetchCallingWindows();
    fetchLoadBalance();
    const timer = setInterval(() => {
      fetchCallingWindows();
      fetchLoadBalance();
    }, 10000);
    return () => clearInterval(timer);
  }, [fetchCallingWindows, fetchLoadBalance]);

  const handleCallNext = async (windowId: string) => {
    await callNext(windowId);
  };

  const handleTransferClick = (entry: QueueEntry, fromWindowId: string) => {
    setTransferTarget({ entry, fromWindowId });
  };

  const handleTransferConfirm = async (toWindowId: string) => {
    if (!transferTarget) return;
    await transferEntry(transferTarget.entry.id, transferTarget.fromWindowId, toWindowId);
    setTransferTarget(null);
  };

  const maxScore = Math.max(...loadBalance.map((w) => w.loadScore), 1);
  const minScore = Math.min(...loadBalance.map((w) => w.loadScore), 0);
  const hasImbalance = loadBalance.length > 1 && (maxScore - minScore) > 3;

  return (
    <div className="max-w-6xl space-y-5">
      {hasImbalance && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 flex items-center gap-3">
          <TrendingDown size={20} className="text-yellow-600 shrink-0" />
          <div>
            <p className="text-sm font-heading font-bold text-yellow-800">负载不均衡提示</p>
            <p className="text-xs font-body text-yellow-700">
              建议将客人引导至{" "}
              <strong>
                {loadBalance.sort((a, b) => a.loadScore - b.loadScore)[0]?.windowId === "w1"
                  ? "前台A"
                  : loadBalance.sort((a, b) => a.loadScore - b.loadScore)[0]?.windowId === "w2"
                  ? "前台B"
                  : "前台C"}
              </strong>{" "}
              以平衡各窗口负载
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {callingWindows.map((ws) => (
          <WindowCard
            key={ws.id}
            windowStatus={ws}
            onCallNext={handleCallNext}
            onTransfer={handleTransferClick}
          />
        ))}
      </div>

      {callingWindows.length === 0 && (
        <div className="card text-center py-12">
          <Megaphone size={40} className="mx-auto text-primary-dark/20 mb-3" />
          <p className="text-sm font-body text-primary-dark/40">暂无叫号窗口数据</p>
        </div>
      )}

      {transferTarget && (
        <TransferModal
          entry={transferTarget.entry}
          windows={callingWindows}
          currentWindowId={transferTarget.fromWindowId}
          onClose={() => setTransferTarget(null)}
          onTransfer={handleTransferConfirm}
        />
      )}
    </div>
  );
}
