import { useState } from "react";
import { useNavigate } from "react-router";
import { useAppDispatch, useAppSelector } from "../store";
import { verifyPin } from "../store/slices/authSlice";
import { cn } from "../lib/utils";
import { Delete } from "lucide-react";
import { PIN_LENGTH } from "../../shared/constants";

export default function PinEntry() {
  const [pin, setPin] = useState("");
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { isLoading, error } = useAppSelector((state) => state.auth);

  const handleDigit = (digit: string) => {
    if (!isLoading && pin.length < PIN_LENGTH) {
      const newPin = pin + digit;
      setPin(newPin);

      if (newPin.length === PIN_LENGTH) {
        handleSubmit(newPin);
      }
    }
  };

  const handleDelete = () => {
    setPin((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async (pinValue: string) => {
    const result = await dispatch(verifyPin(pinValue));
    if (verifyPin.fulfilled.match(result)) {
      navigate("/", { replace: true });
    } else {
      setPin("");
    }
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center bg-[var(--color-background)] px-4">
      <div className="w-full max-w-xs animate-fade-in">
        <h1 className="text-[28px] font-bold text-center text-[var(--color-text-primary)] mb-2">
          宝宝记录
        </h1>
        <p className="text-[15px] text-center text-[var(--color-text-secondary)] mb-10">
          请输入 {PIN_LENGTH} 位 PIN 码
        </p>

        {/* PIN dots */}
        <div
          className="grid grid-cols-6 justify-items-center gap-2 max-w-[180px] mx-auto mb-8"
          data-testid="pin-dots"
          aria-label={`PIN 码输入进度：${pin.length}/${PIN_LENGTH}`}
        >
          {Array.from({ length: PIN_LENGTH }, (_, i) => (
            <div
              key={i}
              data-filled={i < pin.length}
              className={cn(
                "w-3 h-3 rounded-full transition-all duration-200",
                i < pin.length
                  ? "bg-[var(--color-accent)] scale-110"
                  : "bg-[var(--color-border)]",
              )}
            />
          ))}
        </div>

        {error && (
          <p className="text-[14px] text-center text-[var(--color-danger)] mb-4 animate-slide-up">
            {error}
          </p>
        )}

        {/* Number pad */}
        <div className="grid grid-cols-3 gap-3 max-w-[280px] mx-auto">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map(
            (key) => {
              if (key === "") return <div key="empty" />;
              if (key === "del") {
                return (
                  <button
                    key="del"
                    onClick={handleDelete}
                    aria-label="删除"
                    disabled={isLoading || pin.length === 0}
                    className={cn(
                      "h-16 rounded-[var(--radius-lg)]",
                      "flex items-center justify-center",
                      "text-[var(--color-text-primary)]",
                      "hover:bg-[var(--color-surface-secondary)]",
                      "transition-colors duration-200",
                      "press-effect",
                      "disabled:opacity-30",
                    )}
                  >
                    <Delete className="w-6 h-6" />
                  </button>
                );
              }
              return (
                <button
                  key={key}
                  onClick={() => handleDigit(key)}
                  disabled={isLoading}
                  className={cn(
                    "h-16 rounded-[var(--radius-lg)]",
                    "bg-[var(--color-surface)]",
                    "shadow-[var(--shadow-sm)]",
                    "text-[22px] font-medium text-[var(--color-text-primary)]",
                    "hover:bg-[var(--color-surface-secondary)]",
                    "transition-colors duration-200",
                    "press-effect",
                    "disabled:opacity-50",
                  )}
                >
                  {key}
                </button>
              );
            },
          )}
        </div>
      </div>
    </div>
  );
}
