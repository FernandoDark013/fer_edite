import React, { useId } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';

interface AccordionSectionProps {
  title: string;
  open: boolean;
  onToggle: () => void;
  /** Quiet unboxed metadata shown on the right of the header (e.g. "3 ativos", "100%") */
  meta?: string;
  /** Show a subtle accent tint on meta when non-default values are active */
  metaActive?: boolean;
  /** Optional per-section reset handler */
  onReset?: () => void;
  resetLabel?: string;
  /** Force compact layout inside nested areas */
  children: React.ReactNode;
}

export const AccordionSection = React.memo(function AccordionSection({
  title,
  open,
  onToggle,
  meta,
  metaActive = false,
  onReset,
  resetLabel = 'Restaurar',
  children,
}: AccordionSectionProps) {
  const contentId = useId();

  return (
    <section className="border-b border-[#1C212D] last:border-b-0">
      <div className="flex items-center gap-1 px-3 py-2.5">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={contentId}
          className="group flex min-w-0 flex-1 items-center gap-2 rounded-md px-1 py-0.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-[#788296] transition-transform duration-150 group-hover:text-[#C6CEDB] ${
              open ? 'rotate-0' : '-rotate-90'
            }`}
          />
          <span className="truncate text-xs font-semibold text-[#C6CEDB] group-hover:text-white">
            {title}
          </span>
        </button>

        {meta && (
          <span
            className={`shrink-0 font-mono text-[10px] tabular-nums whitespace-nowrap ${
              metaActive ? 'text-cyan-300' : 'text-[#6F798D]'
            }`}
          >
            {meta}
          </span>
        )}

        {onReset && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReset();
            }}
            title={resetLabel}
            aria-label={`${resetLabel}: ${title}`}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[#788296] transition-colors hover:bg-[#1C2230] hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        )}
      </div>

      {open && (
        <div id={contentId} className="space-y-3 px-4 pt-0.5 pb-4">
          {children}
        </div>
      )}
    </section>
  );
});

interface StudioSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  signed?: boolean;
  defaultValue?: number;
  decimals?: number;
  onChange: (value: number) => void;
  compact?: boolean;
}

export const StudioSlider = React.memo(function StudioSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  signed = false,
  defaultValue,
  decimals,
  onChange,
  compact = false,
}: StudioSliderProps) {
  const isModified =
    defaultValue !== undefined && Math.abs(value - defaultValue) > 0.0001;
  const formattedNumber =
    decimals !== undefined ? value.toFixed(decimals) : String(value);
  const displayValue = `${signed && value > 0 ? '+' : ''}${formattedNumber}${unit}`;

  const handleReset = () => {
    if (defaultValue !== undefined && isModified) {
      onChange(defaultValue);
    }
  };

  return (
    <div className="space-y-1">
      <div
        className={`flex items-center justify-between gap-2 ${
          compact ? 'text-[11px]' : 'text-xs'
        }`}
      >
        <span
          onDoubleClick={handleReset}
          title={
            defaultValue !== undefined && isModified
              ? 'Duplo clique para restaurar padrão'
              : undefined
          }
          className={`min-w-0 truncate select-none ${
            isModified ? 'text-white' : 'text-[#C6CEDB]'
          } ${defaultValue !== undefined && isModified ? 'cursor-pointer' : ''}`}
        >
          {label}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          {isModified && (
            <button
              type="button"
              onClick={handleReset}
              title={`Restaurar ${label} (${defaultValue}${unit})`}
              aria-label={`Restaurar ${label}`}
              className="rounded p-0.5 text-[#6F798D] transition-colors hover:text-cyan-300 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          )}
          <span
            onDoubleClick={handleReset}
            className={`font-mono tabular-nums whitespace-nowrap select-none ${
              isModified ? 'text-cyan-300' : 'text-[#8B95A7]'
            }`}
          >
            {displayValue}
          </span>
        </div>
      </div>
      <input
        type="range"
        className="studio-slider w-full focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#10131A]"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const parsed =
            step % 1 === 0 ? parseInt(e.target.value, 10) : parseFloat(e.target.value);
          if (Number.isFinite(parsed)) onChange(parsed);
        }}
      />
    </div>
  );
});

export interface SegmentedOption<T extends string | number> {
  value: T;
  label: string;
  title?: string;
}

interface SegmentedControlProps<T extends string | number> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  columns?: 2 | 3 | 4 | 5 | 6;
  mono?: boolean;
  size?: 'xs' | 'sm';
  ariaLabel?: string;
}

const GRID_COLS_CLASS: Record<2 | 3 | 4 | 5 | 6, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
};

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  columns,
  mono = false,
  size = 'sm',
  ariaLabel,
}: SegmentedControlProps<T>) {
  const cols =
    columns ??
    (Math.min(6, Math.max(2, options.length)) as 2 | 3 | 4 | 5 | 6);

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`grid gap-1 rounded-lg bg-[#0B0D12] p-1 ${GRID_COLS_CLASS[cols]}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            onClick={() => onChange(opt.value)}
            title={opt.title}
            aria-pressed={active}
            className={`rounded-md px-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400 ${
              size === 'xs' ? 'py-1 text-[10px]' : 'py-1.5 text-[11px]'
            } ${mono ? 'font-mono tabular-nums' : 'font-medium'} ${
              active
                ? 'bg-[#22293A] text-white'
                : 'text-[#8B95A7] hover:text-white'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  compact?: boolean;
  description?: string;
}

export const ToggleRow = React.memo(function ToggleRow({
  label,
  checked,
  onChange,
  compact = false,
  description,
}: ToggleRowProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 select-none">
      <span className="min-w-0">
        <span
          className={`block truncate ${
            compact ? 'text-[11px]' : 'text-xs'
          } ${checked ? 'text-white' : 'text-[#C6CEDB]'}`}
        >
          {label}
        </span>
        {description && (
          <span className="block text-[10px] text-[#788296]">{description}</span>
        )}
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 shrink-0 cursor-pointer accent-cyan-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-400"
      />
    </label>
  );
});

export function normalizeSearch(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}
