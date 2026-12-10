import { useEffect, useState, useCallback } from "react";
import {
  PageContainer,
  PageHeader,
  EmptyState,
} from "../components/layout/AppShell";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { useToast } from "../components/ui/Toast";
import { TimerDisplay } from "../components/Timer";
import { formatDuration, formatRelativeDay, formatTime } from "../lib/utils";
import * as api from "../lib/api";
import { Droplets, Play } from "lucide-react";
import { EditPumpModal } from "../components/EditEntryModals";

interface PumpEntry {
  id: number;
  status: string;
  started_at: string;
  ended_at: string | null;
  pauses: string;
  duration_seconds: number | null;
  amount_ml: number | null;
  notes: string | null;
}

export default function Pump() {
  const [active, setActive] = useState<PumpEntry | null>(null);
  const [entries, setEntries] = useState<PumpEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showStopModal, setShowStopModal] = useState(false);
  const [amountMl, setAmountMl] = useState("");
  const [notes, setNotes] = useState("");
  const [editingEntry, setEditingEntry] = useState<PumpEntry | null>(null);
  const { showToast } = useToast();

  const refresh = useCallback(async () => {
    const [activeRes, listRes] = await Promise.all([
      api.getActivePump(),
      api.getPumpEntries(),
    ]);
    setActive((activeRes.data?.entry as unknown as PumpEntry) ?? null);
    setEntries(
      (
        (listRes.data?.entries as unknown as unknown as PumpEntry[]) ?? []
      ).filter((e) => e.status === "completed"),
    );
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleStart = async () => {
    const res = await api.startPump();
    if (res.error) {
      showToast("error", res.error);
    } else {
      showToast("success", "已开始记录吸奶");
      refresh();
    }
  };

  const handlePause = async () => {
    if (!active) return;
    const res = await api.pausePump(active.id);
    if (res.error) showToast("error", res.error);
    else refresh();
  };

  const handleResume = async () => {
    if (!active) return;
    const res = await api.resumePump(active.id);
    if (res.error) showToast("error", res.error);
    else refresh();
  };

  const handleStopClick = () => {
    setShowStopModal(true);
  };

  const handleStopConfirm = async () => {
    if (!active) return;
    const amount = amountMl ? parseInt(amountMl) : undefined;
    const res = await api.stopPump(active.id, amount, notes || undefined);
    if (res.error) {
      showToast("error", res.error);
    } else {
      showToast("success", "已保存吸奶记录");
      setShowStopModal(false);
      setAmountMl("");
      setNotes("");
      refresh();
    }
  };

  return (
    <PageContainer>
      <PageHeader title="吸奶" subtitle="记录吸奶时段和奶量" />

      {active ? (
        <Card variant="elevated" padding="lg" className="mb-6">
          <TimerDisplay
            startedAt={active.started_at}
            pauses={JSON.parse(active.pauses)}
            status={active.status as "active" | "paused"}
            label="吸奶中"
            onPause={handlePause}
            onResume={handleResume}
            onStop={handleStopClick}
          />
        </Card>
      ) : (
        <Button size="lg" fullWidth onClick={handleStart} className="mb-6">
          <Play className="w-5 h-5" />
          开始吸奶
        </Button>
      )}

      <h2 className="text-[15px] font-semibold text-[var(--color-text-secondary)] uppercase tracking-wide mb-3">
        最近记录
      </h2>

      {entries.length === 0 && !isLoading ? (
        <EmptyState
          icon={<Droplets className="w-6 h-6" />}
          title="暂无吸奶记录"
          description="开始吸奶后，记录会显示在这里"
        />
      ) : (
        <div className="space-y-2">
          {entries.slice(0, 20).map((entry) => (
            <Card
              key={entry.id}
              padding="sm"
              className="cursor-pointer press-effect"
              onClick={() => setEditingEntry(entry)}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[15px] font-medium text-[var(--color-text-primary)]">
                    {formatRelativeDay(entry.started_at) && (
                      <span className="text-[var(--color-text-secondary)]">
                        {formatRelativeDay(entry.started_at)}{" "}
                      </span>
                    )}
                    {formatTime(entry.started_at)}
                    {entry.ended_at && ` - ${formatTime(entry.ended_at)}`}
                  </p>
                  {entry.notes && (
                    <p className="text-[13px] text-[var(--color-text-secondary)] mt-0.5">
                      {entry.notes}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  {entry.amount_ml && (
                    <span className="text-[15px] font-semibold text-[var(--color-accent)] tabular-nums">
                      {entry.amount_ml}毫升
                    </span>
                  )}
                  {entry.duration_seconds && (
                    <p className="text-[13px] text-[var(--color-text-secondary)] tabular-nums">
                      {formatDuration(entry.duration_seconds)}
                    </p>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <EditPumpModal
        entry={editingEntry}
        isOpen={!!editingEntry}
        onClose={() => setEditingEntry(null)}
        onSaved={() => {
          setEditingEntry(null);
          refresh();
        }}
        onDeleted={() => {
          setEditingEntry(null);
          refresh();
        }}
      />

      {/* Stop Pump Modal */}
      <Modal
        isOpen={showStopModal}
        onClose={() => setShowStopModal(false)}
        title="结束吸奶"
      >
        <div className="space-y-4">
          <Input
            label="吸出奶量（毫升）"
            type="number"
            inputMode="numeric"
            value={amountMl}
            onChange={(e) => setAmountMl(e.target.value)}
            placeholder="例如 60"
            autoFocus
          />
          <Input
            label="备注（可选）"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="可填写备注…"
          />
          <Button size="lg" fullWidth onClick={handleStopConfirm}>
            保存记录
          </Button>
        </div>
      </Modal>
    </PageContainer>
  );
}
