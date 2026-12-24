import React from 'react';
import { ComputedTalentMetrics } from '../types';

interface TierBadgeProps {
  tier: string;
  tone: ComputedTalentMetrics['tierTone'];
}

const TONE_CLASSES: Record<ComputedTalentMetrics['tierTone'], string> = {
  gold: 'bg-amber-50 text-amber-900 border-amber-300',
  silver: 'bg-slate-100 text-slate-800 border-slate-300',
  bronze: 'bg-orange-50 text-orange-900 border-orange-200',
  base: 'bg-sky-50 text-sky-900 border-sky-200',
  review: 'bg-slate-50 text-slate-600 border-slate-200',
  suspended: 'bg-rose-50 text-rose-800 border-rose-300',
  incomplete: 'bg-amber-50/70 text-amber-800 border-amber-200',
  ethics: 'bg-rose-50 text-rose-900 border-rose-300',
};

export const TierBadge: React.FC<TierBadgeProps> = ({ tier, tone }) => {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded border whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {tier}
    </span>
  );
};

export const StatusLabel: React.FC<{
  label: string;
  tone?: 'emerald' | 'amber' | 'rose' | 'blue' | 'slate' | 'gold';
}> = ({ label, tone = 'slate' }) => {
  const styles: Record<string, string> = {
    emerald: 'text-emerald-700 bg-emerald-50 border-emerald-200',
    amber: 'text-amber-800 bg-amber-50 border-amber-200',
    rose: 'text-rose-700 bg-rose-50 border-rose-200',
    blue: 'text-blue-700 bg-blue-50 border-blue-200',
    gold: 'text-[#8A6522] bg-[#B48A3E]/12 border-[#B48A3E]/35',
    slate: 'text-slate-700 bg-slate-100 border-slate-200',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded border whitespace-nowrap ${styles[tone]}`}
    >
      {label}
    </span>
  );
};
