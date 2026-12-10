import { useState, useEffect, useRef } from "react";
import { Modal } from "./ui/Modal";
import { Input } from "./ui/Input";
import { Button } from "./ui/Button";
import { useToast } from "./ui/Toast";
import { cn } from "../lib/utils";
import * as api from "../lib/api";
import {
  breastSideLabel,
  nappyTypeLabel,
  type BreastSide,
  type NappyType,
} from "../lib/labels";

function gramsToKg(g: number): string {
  return (g / 1000).toFixed(2);
}

function gramsToLbs(g: number): string {
  return (g / 453.592).toFixed(1);
}

function mmToCm(mm: number): string {
  return (mm / 10).toFixed(1);
}

function mmToInches(mm: number): string {
  return (mm / 25.4).toFixed(1);
}

// Helper to convert ISO string to datetime-local format
function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Helper to convert datetime-local to ISO string
function fromDatetimeLocal(local: string): string {
  return new Date(local).toISOString();
}

function DeleteButton({ onDelete }: { onDelete: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const handleClick = async () => {
    if (!confirming) {
      setConfirming(true);
      timerRef.current = setTimeout(() => setConfirming(false), 3000);
      return;
    }
    clearTimeout(timerRef.current);
    await onDelete();
  };

  useEffect(() => {
    return () => clearTimeout(timerRef.current);
  }, []);

  return (
    <Button variant="danger" fullWidth onClick={handleClick}>
      {confirming ? "再点一次确认删除" : "删除"}
    </Button>
  );
}

// ─── Sleep ───────────────────────────────────────────────

interface EditSleepModalProps {
  entry: {
    id: number;
    started_at: string;
    ended_at: string | null;
    notes: string | null;
  } | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

export function EditSleepModal({
  entry,
  isOpen,
  onClose,
  onSaved,
  onDeleted,
}: EditSleepModalProps) {
  const [startedAt, setStartedAt] = useState("");
  const [endedAt, setEndedAt] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (entry) {
      setStartedAt(toDatetimeLocal(entry.started_at));
      setEndedAt(entry.ended_at ? toDatetimeLocal(entry.ended_at) : "");
      setNotes(entry.notes ?? "");
    }
  }, [entry]);

  const handleSave = async () => {
    if (!entry) return;
    setSaving(true);
    const res = await api.updateSleep(entry.id, {
      started_at: fromDatetimeLocal(startedAt),
      ended_at: endedAt ? fromDatetimeLocal(endedAt) : undefined,
      notes: notes || null,
    });
    setSaving(false);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "睡眠记录已更新");
      onSaved();
    }
  };

  const handleDelete = async () => {
    if (!entry) return;
    const res = await api.deleteSleep(entry.id);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "睡眠记录已删除");
      onDeleted();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="编辑睡眠">
      <div className="space-y-4">
        <Input
          label="开始时间"
          type="datetime-local"
          value={startedAt}
          onChange={(e) => setStartedAt(e.target.value)}
        />
        <Input
          label="结束时间"
          type="datetime-local"
          value={endedAt}
          onChange={(e) => setEndedAt(e.target.value)}
        />
        <Input
          label="备注"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="可填写备注…"
        />
        <Button size="lg" fullWidth onClick={handleSave} isLoading={saving}>
          保存
        </Button>
        <DeleteButton onDelete={handleDelete} />
      </div>
    </Modal>
  );
}

// ─── Feed ────────────────────────────────────────────────

interface EditFeedModalProps {
  entry: {
    id: number;
    type: string;
    side: string | null;
    started_at: string;
    ended_at: string | null;
    amount_ml: number | null;
    is_tracked: boolean;
    notes: string | null;
  } | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

export function EditFeedModal({
  entry,
  isOpen,
  onClose,
  onSaved,
  onDeleted,
}: EditFeedModalProps) {
  const [startedAt, setStartedAt] = useState("");
  const [endedAt, setEndedAt] = useState("");
  const [side, setSide] = useState<BreastSide>("left");
  const [amountMl, setAmountMl] = useState("");
  const [notes, setNotes] = useState("");
  const [isTracked, setIsTracked] = useState(true);
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (entry) {
      setStartedAt(toDatetimeLocal(entry.started_at));
      setEndedAt(entry.ended_at ? toDatetimeLocal(entry.ended_at) : "");
      setSide((entry.side as BreastSide) ?? "left");
      setAmountMl(entry.amount_ml ? String(entry.amount_ml) : "");
      setIsTracked(entry.is_tracked);
      setNotes(entry.notes ?? "");
    }
  }, [entry]);

  const isBreast = entry?.type === "breast";

  const handleSave = async () => {
    if (!entry) return;
    setSaving(true);
    const fields: Parameters<typeof api.updateFeed>[1] = {
      started_at: fromDatetimeLocal(startedAt),
      is_tracked: isTracked,
      notes: notes || null,
    };
    if (isBreast) {
      fields.side = side;
      if (endedAt) fields.ended_at = fromDatetimeLocal(endedAt);
    } else {
      const amount = parseInt(amountMl);
      if (amount > 0) fields.amount_ml = amount;
    }
    const res = await api.updateFeed(entry.id, fields);
    setSaving(false);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "喂养记录已更新");
      onSaved();
    }
  };

  const handleDelete = async () => {
    if (!entry) return;
    const res = await api.deleteFeed(entry.id);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "喂养记录已删除");
      onDeleted();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="编辑喂养">
      <div className="space-y-4">
        <Input
          label="开始时间"
          type="datetime-local"
          value={startedAt}
          onChange={(e) => setStartedAt(e.target.value)}
        />
        {isBreast && (
          <>
            <Input
              label="结束时间"
              type="datetime-local"
              value={endedAt}
              onChange={(e) => setEndedAt(e.target.value)}
            />
            <div className="space-y-1.5">
              <label className="block text-[13px] font-medium text-[var(--color-text-secondary)] uppercase tracking-wide">
                侧别
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["left", "right"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSide(s)}
                    className={cn(
                      "h-11 rounded-[var(--radius-md)] text-[15px] font-semibold transition-all duration-200",
                      side === s
                        ? "bg-[var(--color-accent)] text-white"
                        : "bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)]",
                    )}
                  >
                    {breastSideLabel(s)}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {!isBreast && (
          <Input
            label="奶量（毫升）"
            type="number"
            inputMode="numeric"
            value={amountMl}
            onChange={(e) => setAmountMl(e.target.value)}
            placeholder="例如 120"
          />
        )}
        <div className="flex items-center justify-between">
          <label className="text-[13px] font-medium text-[var(--color-text-secondary)] uppercase tracking-wide">
            计入统计
          </label>
          <button
            type="button"
            role="switch"
            aria-label="计入统计"
            aria-checked={isTracked}
            onClick={() => setIsTracked(!isTracked)}
            className={cn(
              "relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-200",
              isTracked
                ? "bg-[var(--color-accent)]"
                : "bg-[var(--color-surface-secondary)]",
            )}
          >
            <span
              className={cn(
                "inline-block h-5 w-5 rounded-full bg-white shadow transition-transform duration-200",
                isTracked ? "translate-x-6" : "translate-x-1",
              )}
            />
          </button>
        </div>
        <Input
          label="备注"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="可填写备注…"
        />
        <Button size="lg" fullWidth onClick={handleSave} isLoading={saving}>
          保存
        </Button>
        <DeleteButton onDelete={handleDelete} />
      </div>
    </Modal>
  );
}

// ─── Nappy ───────────────────────────────────────────────

interface EditNappyModalProps {
  entry: {
    id: number;
    type: string;
    occurred_at: string;
    notes: string | null;
  } | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

export function EditNappyModal({
  entry,
  isOpen,
  onClose,
  onSaved,
  onDeleted,
}: EditNappyModalProps) {
  const [type, setType] = useState<NappyType>("wet");
  const [occurredAt, setOccurredAt] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (entry) {
      setType(entry.type as NappyType);
      setOccurredAt(toDatetimeLocal(entry.occurred_at));
      setNotes(entry.notes ?? "");
    }
  }, [entry]);

  const typeConfig = {
    wet: {
      color: "text-[var(--color-accent)]",
      bg: "bg-[var(--color-accent)]",
      label: "尿湿",
    },
    dirty: {
      color: "text-[var(--color-warning)]",
      bg: "bg-[var(--color-warning)]",
      label: "便便",
    },
    both: {
      color: "text-[var(--color-danger)]",
      bg: "bg-[var(--color-danger)]",
      label: "混合",
    },
  };

  const handleSave = async () => {
    if (!entry) return;
    setSaving(true);
    const res = await api.updateNappy(entry.id, {
      type,
      occurred_at: fromDatetimeLocal(occurredAt),
      notes: notes || null,
    });
    setSaving(false);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "尿布记录已更新");
      onSaved();
    }
  };

  const handleDelete = async () => {
    if (!entry) return;
    const res = await api.deleteNappy(entry.id);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "尿布记录已删除");
      onDeleted();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="编辑尿布">
      <div className="space-y-4">
        <div className="space-y-1.5">
          <label className="block text-[13px] font-medium text-[var(--color-text-secondary)] uppercase tracking-wide">
            类型
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(["wet", "dirty", "both"] as const).map((t) => {
              const config = typeConfig[t];
              return (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={cn(
                    "h-11 rounded-[var(--radius-md)] text-[15px] font-semibold transition-all duration-200",
                    type === t
                      ? `${config.bg} text-white`
                      : "bg-[var(--color-surface-secondary)] text-[var(--color-text-secondary)]",
                  )}
                >
                  {nappyTypeLabel(t)}
                </button>
              );
            })}
          </div>
        </div>
        <Input
          label="时间"
          type="datetime-local"
          value={occurredAt}
          onChange={(e) => setOccurredAt(e.target.value)}
        />
        <Input
          label="备注"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="可填写备注…"
        />
        <Button size="lg" fullWidth onClick={handleSave} isLoading={saving}>
          保存
        </Button>
        <DeleteButton onDelete={handleDelete} />
      </div>
    </Modal>
  );
}

// ─── Pump ────────────────────────────────────────────────

interface EditPumpModalProps {
  entry: {
    id: number;
    started_at: string;
    ended_at: string | null;
    amount_ml: number | null;
    notes: string | null;
  } | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

export function EditPumpModal({
  entry,
  isOpen,
  onClose,
  onSaved,
  onDeleted,
}: EditPumpModalProps) {
  const [startedAt, setStartedAt] = useState("");
  const [endedAt, setEndedAt] = useState("");
  const [amountMl, setAmountMl] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (entry) {
      setStartedAt(toDatetimeLocal(entry.started_at));
      setEndedAt(entry.ended_at ? toDatetimeLocal(entry.ended_at) : "");
      setAmountMl(entry.amount_ml ? String(entry.amount_ml) : "");
      setNotes(entry.notes ?? "");
    }
  }, [entry]);

  const handleSave = async () => {
    if (!entry) return;
    setSaving(true);
    const fields: Parameters<typeof api.updatePump>[1] = {
      started_at: fromDatetimeLocal(startedAt),
      notes: notes || null,
    };
    if (endedAt) fields.ended_at = fromDatetimeLocal(endedAt);
    const amount = parseInt(amountMl);
    if (amount > 0) fields.amount_ml = amount;
    const res = await api.updatePump(entry.id, fields);
    setSaving(false);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "吸奶记录已更新");
      onSaved();
    }
  };

  const handleDelete = async () => {
    if (!entry) return;
    const res = await api.deletePump(entry.id);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "吸奶记录已删除");
      onDeleted();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="编辑吸奶">
      <div className="space-y-4">
        <Input
          label="开始时间"
          type="datetime-local"
          value={startedAt}
          onChange={(e) => setStartedAt(e.target.value)}
        />
        <Input
          label="结束时间"
          type="datetime-local"
          value={endedAt}
          onChange={(e) => setEndedAt(e.target.value)}
        />
        <Input
          label="奶量（毫升）"
          type="number"
          inputMode="numeric"
          value={amountMl}
          onChange={(e) => setAmountMl(e.target.value)}
          placeholder="例如 60"
        />
        <Input
          label="备注"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="可填写备注…"
        />
        <Button size="lg" fullWidth onClick={handleSave} isLoading={saving}>
          保存
        </Button>
        <DeleteButton onDelete={handleDelete} />
      </div>
    </Modal>
  );
}

// ─── Growth ─────────────────────────────────────────────

interface EditGrowthModalProps {
  entry: {
    id: number;
    weight_grams: number | null;
    height_mm: number | null;
    measured_at: string;
    notes: string | null;
  } | null;
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

export function EditGrowthModal({
  entry,
  isOpen,
  onClose,
  onSaved,
  onDeleted,
}: EditGrowthModalProps) {
  const [weightKg, setWeightKg] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [measuredAt, setMeasuredAt] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    if (entry) {
      setWeightKg(entry.weight_grams ? gramsToKg(entry.weight_grams) : "");
      setHeightCm(entry.height_mm ? mmToCm(entry.height_mm) : "");
      setMeasuredAt(toDatetimeLocal(entry.measured_at));
      setNotes(entry.notes ?? "");
    }
  }, [entry]);

  const handleSave = async () => {
    if (!entry) return;
    setSaving(true);
    const weightGrams = weightKg
      ? Math.round(parseFloat(weightKg) * 1000)
      : null;
    const heightMm = heightCm ? Math.round(parseFloat(heightCm) * 10) : null;

    if (!weightGrams && !heightMm) {
      showToast("error", "请至少填写体重或身高");
      setSaving(false);
      return;
    }

    const res = await api.updateGrowth(entry.id, {
      weight_grams: weightGrams,
      height_mm: heightMm,
      measured_at: fromDatetimeLocal(measuredAt),
      notes: notes || null,
    });
    setSaving(false);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "生长记录已更新");
      onSaved();
    }
  };

  const handleDelete = async () => {
    if (!entry) return;
    const res = await api.deleteGrowth(entry.id);
    if (res.error) showToast("error", res.error);
    else {
      showToast("success", "生长记录已删除");
      onDeleted();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="编辑生长记录">
      <div className="space-y-4">
        <Input
          label="体重（千克）"
          type="number"
          inputMode="decimal"
          value={weightKg}
          onChange={(e) => setWeightKg(e.target.value)}
          placeholder="例如 4.30"
          hint={
            weightKg
              ? `${gramsToLbs(Math.round(parseFloat(weightKg) * 1000))} 磅`
              : undefined
          }
        />
        <Input
          label="身高（厘米）"
          type="number"
          inputMode="decimal"
          value={heightCm}
          onChange={(e) => setHeightCm(e.target.value)}
          placeholder="例如 52.5"
          hint={
            heightCm
              ? `${mmToInches(Math.round(parseFloat(heightCm) * 10))} 英寸`
              : undefined
          }
        />
        <Input
          label="日期"
          type="datetime-local"
          value={measuredAt}
          onChange={(e) => setMeasuredAt(e.target.value)}
        />
        <Input
          label="备注"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="可填写备注…"
        />
        <Button size="lg" fullWidth onClick={handleSave} isLoading={saving}>
          保存
        </Button>
        <DeleteButton onDelete={handleDelete} />
      </div>
    </Modal>
  );
}
