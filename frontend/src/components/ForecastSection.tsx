'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiUrl, getApiErrorMessage, readApiResponse } from '../lib/api';

interface SerieItem {
  ano: number;
  mes: number;
  total_admissoes: number;
}

interface PrevisaoItem {
  ano: number;
  mes: number;
  previsto: number | null;
  referencia: string;
}

interface ComparacaoItem {
  ano: number;
  mes: number;
  real: number;
  previsto: number;
  erro_absoluto: number;
}

interface PrevisaoData {
  disponivel: boolean;
  origem_dados?: string;
  mensagem?: string;
  anos_disponiveis?: number[];
  metodo?: string;
  serie_observada?: SerieItem[];
  previsoes?: PrevisaoItem[];
  backtesting?: {
    disponivel: boolean;
    mae: number | null;
    total_meses_avaliados: number;
    comparacoes: ComparacaoItem[];
    observacao?: string | null;
  };
}

const MONTH_NAMES: Record<number, string> = {
  1: 'Jan', 2: 'Fev', 3: 'Mar', 4: 'Abr', 5: 'Mai', 6: 'Jun',
  7: 'Jul', 8: 'Ago', 9: 'Set', 10: 'Out', 11: 'Nov', 12: 'Dez',
};

function formatMonthYear(month: number, year: number): string {
  return `${MONTH_NAMES[month] ?? String(month).padStart(2, '0')}/${year}`;
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(value);
}

export default function ForecastSection() {
  const [data, setData] = useState<PrevisaoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [horizon, setHorizon] = useState(3);
  const [retryVersion, setRetryVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setData(null);

    fetch(apiUrl(`/api/previsao?horizonte=${horizon}`), { signal: controller.signal })
      .then(readApiResponse<PrevisaoData>)
      .then(setData)
      .catch((fetchError: unknown) => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(fetchError, 'Não foi possível carregar a previsão.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [horizon, retryVersion]);

  const chartPoints = useMemo(() => {
    if (!data?.disponivel) return [];
    const observed = [...(data.serie_observada ?? [])]
      .sort((a, b) => a.ano - b.ano || a.mes - b.mes)
      .slice(-12)
      .map((item) => ({
        key: `observed-${item.ano}-${item.mes}`,
        label: formatMonthYear(item.mes, item.ano),
        value: item.total_admissoes,
        kind: 'observed' as const,
      }));
    const projected = (data.previsoes ?? []).map((item) => ({
      key: `forecast-${item.ano}-${item.mes}`,
      label: formatMonthYear(item.mes, item.ano),
      value: item.previsto,
      kind: 'forecast' as const,
    }));
    return [...observed, ...projected];
  }, [data]);

  const maxChartValue = Math.max(1, ...chartPoints.map((point) => point.value ?? 0));

  return (
    <section className="space-y-6">
      <div className="border-t-2 border-teal-950 pt-4">
        <h2 className="text-xl font-bold text-teal-950">Projeção sazonal</h2>
        <p className="text-sm text-teal-800/80">
          Série observada e estimativas consultadas diretamente na API da RAIS Turismo.
        </p>
      </div>

      {error ? (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-5 text-red-950">
          <p className="font-semibold">Não foi possível carregar a projeção</p>
          <p className="mt-1 break-words text-sm">{error}</p>
          <button
            type="button"
            onClick={() => setRetryVersion((version) => version + 1)}
            className="mt-3 rounded-md bg-red-900 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-900"
          >
            Tentar novamente
          </button>
        </div>
      ) : loading ? (
        <div role="status" aria-live="polite" className="rounded-lg border border-teal-950/15 bg-white p-8 text-center">
          <p className="font-semibold text-teal-950">Carregando série histórica e estimativas…</p>
        </div>
      ) : data ? (
        <>
          <p className="text-sm text-teal-800">
            Fonte: {data.origem_dados === 'csv_real' ? 'RAIS Turismo (MTur)' : data.origem_dados ?? 'API de indicadores'}.
            {' '}Unidade: admissões por mês.
            {data.anos_disponiveis?.length ? ` Anos disponíveis: ${data.anos_disponiveis.join(', ')}.` : ''}
          </p>

          {!data.disponivel ? (
            <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <p className="font-medium">{data.mensagem ?? 'Projeção indisponível para o histórico atual.'}</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <article className="rounded-lg border border-teal-950/15 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">Método</p>
                  <p className="mt-1 text-sm font-semibold text-teal-950">{data.metodo}</p>
                </article>
                <article className="rounded-lg border border-teal-950/15 bg-white p-4">
                  <label htmlFor="forecast-horizon" className="block text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                    Horizonte projetado
                  </label>
                  <select
                    id="forecast-horizon"
                    value={horizon}
                    onChange={(event) => setHorizon(Number(event.target.value))}
                    className="mt-1 rounded-md border border-teal-950/20 bg-white px-2.5 py-1 text-lg font-bold text-teal-950 focus:border-teal-700 focus:outline-none"
                  >
                    {Array.from({ length: 12 }, (_, index) => index + 1).map((months) => (
                      <option key={months} value={months}>{months} {months === 1 ? 'mês' : 'meses'}</option>
                    ))}
                  </select>
                </article>
              </div>

              {chartPoints.length > 0 && (
                <div className="rounded-lg border border-teal-950/15 bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-teal-950">Observado e projetado</h3>
                      <p className="text-xs text-teal-700">As projeções são exibidas após a série observada.</p>
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs text-teal-800" aria-label="Legenda do gráfico">
                      <span className="inline-flex items-center gap-2">
                        <span className="h-3 w-3 bg-teal-700" aria-hidden="true" />
                        Observado
                      </span>
                      <span className="inline-flex items-center gap-2">
                        <span className="h-3 w-3 border-2 border-dashed border-orange-600 bg-orange-100" aria-hidden="true" />
                        Projetado
                      </span>
                    </div>
                  </div>
                  <div className="mt-5 flex h-56 items-end gap-1 overflow-x-auto border-b-2 border-teal-950 px-1 pt-6 sm:gap-2">
                    {chartPoints.map((point) => (
                      <div
                        key={point.key}
                        className="flex h-full min-w-8 flex-1 flex-col items-center justify-end"
                        title={`${point.label}: ${point.value === null ? 'sem histórico' : `${formatNumber(point.value)} admissões ${point.kind === 'observed' ? 'observadas' : 'projetadas'}`}`}
                      >
                        <span className="mb-1 text-center text-[10px] font-semibold text-teal-950">
                          {point.value === null ? '—' : formatNumber(point.value)}
                        </span>
                        {point.value !== null && (
                          <div
                            className={`w-full ${
                              point.kind === 'observed'
                                ? 'bg-teal-700'
                                : 'border-2 border-dashed border-orange-600 bg-orange-100'
                            }`}
                            style={{ height: `${Math.max(4, (point.value / maxChartValue) * 100)}%` }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="mt-1 flex gap-1 overflow-x-auto sm:gap-2" aria-hidden="true">
                    {chartPoints.map((point) => (
                      <span key={point.key} className="min-w-8 flex-1 text-center text-[9px] text-teal-800">
                        {point.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <article className="rounded-lg border border-teal-950/15 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">Erro absoluto médio (MAE)</p>
                  {data.backtesting?.mae !== null && data.backtesting?.mae !== undefined ? (
                    <p className="mt-1 text-2xl font-bold text-teal-950">
                      {formatNumber(data.backtesting.mae)}
                      <span className="ml-2 text-xs font-normal text-teal-700">
                        admissões/mês · {formatNumber(data.backtesting.total_meses_avaliados)} meses avaliados
                      </span>
                    </p>
                  ) : (
                    <p className="mt-1 text-sm font-semibold text-teal-950">Indisponível: histórico comparável insuficiente.</p>
                  )}
                </article>
                <article className="rounded-lg border border-teal-950/15 bg-white p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">Período observado</p>
                  <p className="mt-1 text-sm text-teal-950">
                    {data.serie_observada?.length
                      ? `${formatMonthYear(data.serie_observada[0].mes, data.serie_observada[0].ano)} a ${formatMonthYear(
                        data.serie_observada[data.serie_observada.length - 1].mes,
                        data.serie_observada[data.serie_observada.length - 1].ano,
                      )}`
                      : 'Sem observações'}
                  </p>
                </article>
              </div>

              {data.previsoes && data.previsoes.length > 0 && (
                <div className="rounded-lg border border-teal-950/15 bg-white p-4">
                  <h3 className="mb-3 text-base font-semibold text-teal-950">Valores da projeção</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-teal-950/15 text-xs uppercase text-teal-800">
                          <th className="py-2 pr-4">Mês projetado</th>
                          <th className="py-2 pr-4">Referência sazonal</th>
                          <th className="py-2 text-right">Admissões estimadas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-teal-950/10">
                        {data.previsoes.map((item) => (
                          <tr key={`${item.ano}-${item.mes}`}>
                            <td className="py-2 pr-4 font-medium text-teal-950">{formatMonthYear(item.mes, item.ano)}</td>
                            <td className="py-2 pr-4 text-teal-700">{item.referencia}</td>
                            <td className="py-2 text-right font-semibold text-teal-950">
                              {item.previsto === null ? 'Sem histórico' : formatNumber(item.previsto)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {data.backtesting?.disponivel && data.backtesting.comparacoes.length > 0 ? (
                <div className="rounded-lg border border-teal-950/15 bg-white p-4">
                  <h3 className="mb-1 text-base font-semibold text-teal-950">Avaliação temporal (observado vs. estimado)</h3>
                  <p className="mb-3 text-xs text-teal-700">Valores do backtesting retornados pelo backend.</p>
                  <div className="max-h-72 overflow-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-teal-950/15 text-xs uppercase text-teal-800">
                          <th className="py-2 pr-4">Período</th>
                          <th className="py-2 pr-4 text-right">Observado</th>
                          <th className="py-2 pr-4 text-right">Projetado</th>
                          <th className="py-2 text-right">Erro absoluto</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-teal-950/10">
                        {data.backtesting.comparacoes.map((comparison) => (
                          <tr key={`${comparison.ano}-${comparison.mes}`}>
                            <td className="py-2 pr-4 font-medium text-teal-950">{formatMonthYear(comparison.mes, comparison.ano)}</td>
                            <td className="py-2 pr-4 text-right">{formatNumber(comparison.real)}</td>
                            <td className="py-2 pr-4 text-right text-teal-700">{formatNumber(comparison.previsto)}</td>
                            <td className="py-2 text-right font-medium text-orange-800">{formatNumber(comparison.erro_absoluto)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <p className="rounded-lg border border-teal-950/15 bg-white p-4 text-sm text-teal-800">
                  {data.backtesting?.observacao ?? 'Backtesting indisponível para o histórico atual.'}
                </p>
              )}
            </>
          )}
        </>
      ) : null}
    </section>
  );
}
