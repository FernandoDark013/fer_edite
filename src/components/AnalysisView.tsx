import { useState } from 'react';
import { AlertCircle, CheckCircle2, Sparkles, Wrench } from 'lucide-react';
import { CODE_ANALYSIS_ITEMS } from '../data/analysis';
import type { AnalysisItem } from '../types/editor';

type FilterMode = 'todos' | AnalysisItem['severity'];

const FILTER_OPTIONS: { id: FilterMode; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'critico', label: 'Críticos' },
  { id: 'medio', label: 'Médios' },
  { id: 'melhoria', label: 'Novos recursos' },
];

const SEVERITY_META: Record<
  AnalysisItem['severity'],
  { label: string; colorClass: string; Icon: typeof AlertCircle }
> = {
  critico: {
    label: 'Crítico',
    colorClass: 'text-rose-400',
    Icon: AlertCircle,
  },
  medio: {
    label: 'Médio',
    colorClass: 'text-amber-400',
    Icon: Wrench,
  },
  melhoria: {
    label: 'Melhoria',
    colorClass: 'text-cyan-400',
    Icon: Sparkles,
  },
};

export function AnalysisView({ onOpenEditor }: { onOpenEditor: () => void }) {
  const [filter, setFilter] = useState<FilterMode>('todos');

  const counts = {
    critico: CODE_ANALYSIS_ITEMS.filter((i) => i.severity === 'critico').length,
    medio: CODE_ANALYSIS_ITEMS.filter((i) => i.severity === 'medio').length,
    melhoria: CODE_ANALYSIS_ITEMS.filter((i) => i.severity === 'melhoria').length,
  };

  const visibleItems =
    filter === 'todos'
      ? CODE_ANALYSIS_ITEMS
      : CODE_ANALYSIS_ITEMS.filter((item) => item.severity === filter);

  return (
    <div className="flex-1 overflow-y-auto bg-[#0B0D12]">
      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex flex-col gap-6 border-b border-[#222734] pb-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-white [text-wrap:balance]">
              Análise do código original e melhorias aplicadas
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#9DA7B8]">
              Revisão técnica do arquivo HTML enviado (<span className="font-mono text-xs text-[#C6CEDB]">index_e53046fc.html</span>, 2.054 linhas). Todos os problemas listados abaixo já foram corrigidos no editor desta aplicação.
            </p>
          </div>
          <button
            onClick={onOpenEditor}
            className="shrink-0 self-start rounded-lg bg-[#1A1F2B] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#252C3D] whitespace-nowrap md:self-auto"
          >
            Abrir editor
          </button>
        </div>

        {/* Summary row */}
        <div className="grid grid-cols-1 gap-6 border-b border-[#222734] py-6 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-[#8B95A7]">Bugs críticos corrigidos</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-rose-400">
              {counts.critico}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#8B95A7]">Ajustes de UX e arquitetura</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-400">
              {counts.medio}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#8B95A7]">Blocos de evolução</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-cyan-400">
              {counts.melhoria}
            </p>
          </div>
        </div>

        {/* Filter segmented control */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#12151D] p-1">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => setFilter(opt.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  filter === opt.id
                    ? 'bg-[#222838] text-white'
                    : 'text-[#8B95A7] hover:text-[#D1D7E2]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="font-mono text-xs tabular-nums text-[#7C8698]">
            {visibleItems.length} item{visibleItems.length === 1 ? '' : 's'}
          </p>
        </div>

        {/* Findings list */}
        <div className="mt-6 divide-y divide-[#1E2330] border-t border-b border-[#1E2330]">
          {visibleItems.map((item, idx) => {
            const meta = SEVERITY_META[item.severity];
            const Icon = meta.Icon;
            return (
              <article key={item.id} className="py-6">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                  <span className="font-mono tabular-nums text-[#6F798B]">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className={`inline-flex items-center gap-1 font-medium ${meta.colorClass}`}>
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    {meta.label}
                  </span>
                  <span aria-hidden="true" className="text-[#475063]">·</span>
                  <span className="capitalize text-[#8B95A7]">{item.category}</span>
                  <span aria-hidden="true" className="text-[#475063]">·</span>
                  <span className="font-mono text-[#7C8698]">{item.originalRef}</span>
                </div>

                <h2 className="mt-2 text-base font-semibold text-white">{item.title}</h2>

                <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-medium text-[#8B95A7]">Diagnóstico original</p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#B6BFCF]">
                      {item.problem}
                    </p>
                  </div>
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Melhoria implementada
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#D8DEE9]">
                      {item.solution}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
