import { CheckCircle2, Clock, Lock, XCircle } from 'lucide-react';
import type { SessionStatus, SpotStatus } from '../types';
import { getSessionStatusLabel, getSpotStatusLabel } from '../utils/formatters';

export function SpotStatusBadge({ status }: { status: SpotStatus }) {
  if (status === 'AVAILABLE') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-sm font-medium text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        {getSpotStatusLabel(status)}
      </span>
    );
  }
  if (status === 'RESERVED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-sm font-medium text-amber-800 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 text-amber-600" />
        {getSpotStatusLabel(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-sm font-medium text-rose-800 whitespace-nowrap">
      <Lock className="h-3.5 w-3.5 text-rose-600" />
      {getSpotStatusLabel(status)}
    </span>
  );
}

export function SessionStatusBadge({ status }: { status: SessionStatus }) {
  if (status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-sm font-medium text-emerald-800 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
        {getSessionStatusLabel(status)}
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-sm font-medium text-rose-800 whitespace-nowrap">
        <XCircle className="h-3.5 w-3.5 text-rose-600" />
        {getSessionStatusLabel(status)}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-sm font-medium text-amber-800 whitespace-nowrap">
      <Clock className="h-3.5 w-3.5 text-amber-600" />
      {getSessionStatusLabel(status)}
    </span>
  );
}

export function ScoreCategoryBadge({ score }: { score: number }) {
  if (score >= 75) {
    return (
      <span className="inline-flex items-center rounded-md border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-sm font-semibold text-sky-900 whitespace-nowrap">
        Sangat Layak
      </span>
    );
  }
  if (score >= 50) {
    return (
      <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-sm font-semibold text-amber-900 whitespace-nowrap">
        Layak
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-sm font-semibold text-rose-900 whitespace-nowrap">
      Kurang Layak
    </span>
  );
}
