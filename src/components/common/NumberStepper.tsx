import React from 'react';
import { Minus, Plus } from 'lucide-react';
import type { SupportedLocale } from '../../types';
import { UI_STRINGS } from '../../utils/i18n';

interface NumberStepperProps {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  locale: SupportedLocale;
  disabled?: boolean;
  compact?: boolean;
  inputTestId?: string;
  onChange: (nextValue: number) => void;
}

export const NumberStepper: React.FC<NumberStepperProps> = ({
  id,
  label,
  value,
  min,
  max,
  step = 1,
  locale,
  disabled = false,
  compact = false,
  inputTestId,
  onChange,
}) => {
  const tc = UI_STRINGS[locale].common;

  const clamp = (n: number) => Math.max(min, Math.min(max, n));

  const handleDecrement = () => {
    if (disabled) return;
    onChange(clamp(value - step));
  };

  const handleIncrement = () => {
    if (disabled) return;
    onChange(clamp(value + step));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Number(e.target.value);
    if (Number.isNaN(raw)) {
      onChange(min);
      return;
    }
    onChange(clamp(raw));
  };

  const canDecrement = !disabled && value > min;
  const canIncrement = !disabled && value < max;

  if (compact) {
    return (
      <div className="inline-flex items-center gap-1.5">
        <label
          htmlFor={id}
          className="text-xs font-semibold text-muted-token whitespace-nowrap"
        >
          {label}
        </label>
        <div
          className={`inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden ${
            disabled ? 'opacity-45' : ''
          }`}
        >
          <button
            type="button"
            onClick={handleDecrement}
            disabled={!canDecrement}
            aria-label={`${tc.decrease} ${label}`}
            className="px-1.5 py-1 text-muted-token hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors"
          >
            <Minus className="w-3 h-3" aria-hidden="true" />
          </button>
          <input
            id={id}
            data-testid={inputTestId}
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            step={step}
            value={value}
            disabled={disabled}
            onChange={handleInputChange}
            className="stepper-input w-12 bg-transparent border-0 px-1 py-1 text-xs font-bold mono-readout text-center text-[var(--text-primary)]"
          />
          <button
            type="button"
            onClick={handleIncrement}
            disabled={!canIncrement}
            aria-label={`${tc.increase} ${label}`}
            className="px-1.5 py-1 text-muted-token hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center transition-colors"
          >
            <Plus className="w-3 h-3" aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="block text-[11px] font-semibold text-muted-token mb-1 truncate"
        title={label}
      >
        {label}
      </label>
      <div
        className={`flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] overflow-hidden ${
          disabled ? 'opacity-45' : ''
        }`}
      >
        <button
          type="button"
          onClick={handleDecrement}
          disabled={!canDecrement}
          aria-label={`${tc.decrease} ${label}`}
          className="px-2 py-1.5 text-muted-token hover:text-[var(--text-primary)] hover:bg-black/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center shrink-0 transition-colors"
        >
          <Minus className="w-3 h-3" aria-hidden="true" />
        </button>
        <input
          id={id}
          data-testid={inputTestId}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={handleInputChange}
          className="stepper-input w-full min-w-0 bg-transparent border-0 px-1 py-1.5 font-bold mono-readout text-xs text-center text-[var(--text-primary)]"
        />
        <button
          type="button"
          onClick={handleIncrement}
          disabled={!canIncrement}
          aria-label={`${tc.increase} ${label}`}
          className="px-2 py-1.5 text-muted-token hover:text-[var(--text-primary)] hover:bg-black/10 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed inline-flex items-center justify-center shrink-0 transition-colors"
        >
          <Plus className="w-3 h-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
