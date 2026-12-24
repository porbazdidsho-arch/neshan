import React from 'react';
import { toPersianDigits } from '../utils/jalali';

interface RtlChartWrapperProps {
  height?: number;
  children: React.ReactNode;
}

/**
 * Critical RTL Recharts Wrapper:
 * Wraps Recharts container in dir="ltr" so SVG axis geometry and hover tooltips
 * never mirror or clip inside Persian RTL pages.
 */
export const RtlChartWrapper: React.FC<RtlChartWrapperProps> = ({ height = 270, children }) => {
  return (
    <div dir="ltr" style={{ width: '100%', height }} className="select-none">
      {children}
    </div>
  );
};

interface TooltipPayloadEntry {
  name?: string;
  value?: number | string;
  color?: string;
}

interface RtlChartTooltipProps {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  unit?: string;
}

export const RtlChartTooltip: React.FC<RtlChartTooltipProps> = ({
  active,
  payload,
  label,
  unit = '',
}) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      dir="rtl"
      className="bg-white border border-slate-200 rounded-lg shadow-md px-3 py-2 text-xs text-slate-800 text-start"
    >
      {label && <div className="font-bold text-[#0F2942] mb-1.5 border-b border-slate-100 pb-1">{toPersianDigits(label)}</div>}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color || '#0F2942' }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums text-slate-900">
              {toPersianDigits(entry.value)} {unit}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
