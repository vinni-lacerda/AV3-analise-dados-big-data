'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle, BarChart3, ChevronDown, ChevronLeft, ChevronRight, Database,
  Download, HelpCircle, Menu, RotateCcw, Search,
} from 'lucide-react';
import ForecastSection from './ForecastSection';
import { apiUrl, getApiErrorMessage, readApiResponse } from '../lib/api';
import { INITIAL_QUESTIONS, SCHEMA_COLUMNS } from '../data/raisTourism';

interface ApiMetadata {
  fonte: string;
  unidade: string;
  anos: number[];
  ufs: { uf_codigo: string; uf_nome: string }[];
  regioes: { regiao_codigo: string; regiao_nome: string }[];
  atividades: { act_codigo: string; act_nome: string }[];
  sexos: string[];
  escolaridades: string[];
}

interface Indicators {
  periodo: { ano: number; mes_inicio: number; mes_fim: number };
  unidade: string;
  total_admissoes: number;
  serie_mensal: { mes: number; total_admissoes: number }[];
}

interface Summary {
  total_vinculos: number;
  remuneracao_media_reais: number | null;
  municipio_destaque: {
    municipio_nome: string;
    uf_nome: string;
    total_vinculos: number;
  } | null;
  por_act: {
    act_codigo: string;
    act_nome: string;
    total_vinculos: number;
    remuneracao_media_reais: number | null;
  }[];
}

interface GroupedRow {
  municipio_codigo: string;
  municipio_nome: string;
  uf_codigo: string;
  uf_nome: string;
  act_codigo: string;
  act_nome: string;
  total_vinculos: number;
  remuneracao_media_reais: number | null;
}

interface GroupedTable {
  pagina: number;
  por_pagina: number;
  total_grupos: number;
  itens: GroupedRow[];
}

type QuestionId = `q${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;
type SortKey = 'municipio' | 'uf' | 'act' | 'vinculos' | 'remuneracao';

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const SHORT_MONTHS = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
];
const FONT_STYLES = `
@import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Figtree:wght@400..700&display=swap');
.obs{font-family:'Figtree',system-ui,sans-serif;font-variant-numeric:tabular-nums}
.obs .display{font-family:'Bricolage Grotesque','Figtree',sans-serif;letter-spacing:-0.02em}
`;
const inputClass = 'mt-1 w-full rounded-md border border-teal-800 bg-teal-900/70 px-3 py-2 text-sm text-white focus:border-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-300 [&>option]:text-teal-950';

function formatNumber(value: number): string {
  return new Intl.NumberFormat('pt-BR').format(value);
}

function formatCurrency(value: number | null): string {
  if (value === null) return 'Indisponível';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

const QUESTION_FIELD_LABELS: Record<string, string> = {
  municipio_nome: 'Município',
  uf_nome: 'Estado',
  total_empregos: 'Vínculos de emprego',
  percentual_nacional: 'Participação no total nacional',
  mes_nome: 'Mês',
  mes_admissao: 'Mês de admissão',
  total_admissoes: 'Admissões',
  posicao: 'Posição no ranking',
  vinculos_remunerados_dezembro: 'Vínculos com remuneração válida',
  remuneracao_media_reais: 'Remuneração média',
  remuneracao_mediana_reais: 'Remuneração mediana',
  massa_salarial_dezembro_reais: 'Massa salarial em dezembro',
  cnae_subclasse: 'Subclasse CNAE',
  act_nome: 'Atividade característica do turismo',
  atividade_nome: 'Atividade econômica',
  total_mulheres: 'Vínculos ocupados por mulheres',
  percentual_mulheres: 'Participação das mulheres',
  total_trabalhadores: 'Trabalhadores neste nível',
  total_cidade: 'Total de trabalhadores no município',
  escolaridade_mais_comum: 'Escolaridade mais comum',
  percentual_na_cidade: 'Participação no município',
  total_atividade: 'Total de trabalhadores na atividade',
  percentual_na_atividade: 'Participação na atividade',
  indice_oportunidade: 'Índice de oportunidade',
};

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function humanizeFieldName(field: string): string {
  return QUESTION_FIELD_LABELS[field] ??
    field.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toLocaleUpperCase('pt-BR'));
}

function formatQuestionValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (field === 'mes_admissao' && typeof value === 'number') {
    return MONTH_NAMES[value - 1] ?? `Mês ${value}`;
  }
  if (typeof value === 'number') {
    if (/reais|remuneracao|massa_salarial/.test(field)) return formatCurrency(value);
    if (/percentual|indice_oportunidade/.test(field)) {
      return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format(value)}%`;
    }
    if (field === 'posicao') return `#${formatNumber(value)}`;
    return formatNumber(value);
  }
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  return String(value);
}

function questionSections(result: unknown): { title: string; rows: Record<string, unknown>[] }[] {
  const sectionName = (name: string) => ({
    por_cidade: 'Por município',
    por_atividade: 'Por atividade econômica',
  }[name] ?? humanizeFieldName(name));

  if (Array.isArray(result)) {
    return [{
      title: 'Resultados',
      rows: result.filter(isRecord),
    }];
  }
  if (!isRecord(result)) return [];

  const sections = Object.entries(result)
    .filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]))
    .map(([name, values]) => ({
      title: sectionName(name),
      rows: values.filter(isRecord),
    }));

  return sections.length > 0
    ? sections
    : [{ title: 'Resultado', rows: [result] }];
}

function QuestionResultView({ result }: { result: unknown }) {
  const sections = questionSections(result);
  if (sections.length === 0 || sections.every((section) => section.rows.length === 0)) {
    return (
      <p role="status" className="rounded-md bg-white p-4 text-sm text-teal-800">
        A análise não encontrou resultados para apresentar.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {sections.map((section) => (
        <section key={section.title} aria-label={section.title} className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold text-teal-950">{section.title}</h3>
            <span className="rounded-full bg-teal-950/5 px-2.5 py-1 text-xs font-medium text-teal-800">
              {section.rows.length > 5
                ? `5 primeiros de ${formatNumber(section.rows.length)} resultados`
                : `${formatNumber(section.rows.length)} ${section.rows.length === 1 ? 'resultado' : 'resultados'}`}
            </span>
          </div>
          {section.rows.length === 0 ? (
            <p className="rounded-md bg-white p-4 text-sm text-teal-700">
              Não há itens nesta categoria.
            </p>
          ) : (
            <ol className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {section.rows.slice(0, 5).map((row, index) => {
                const title = typeof row.municipio_nome === 'string'
                  ? `${row.municipio_nome}${row.uf_nome ? ` (${row.uf_nome})` : ''}`
                  : typeof row.atividade_nome === 'string'
                    ? row.atividade_nome
                    : typeof row.act_nome === 'string'
                      ? row.act_nome
                      : typeof row.cnae_subclasse === 'string'
                        ? row.cnae_subclasse
                        : `Resultado ${index + 1}`;
                const details = Object.entries(row).filter(([field, value]) =>
                  value !== null && value !== undefined &&
                  !['municipio_codigo', 'act_codigo', 'municipio_nome', 'uf_nome', 'atividade_nome', 'act_nome', 'cnae_subclasse'].includes(field),
                );

                return (
                  <li
                    key={`${section.title}-${index}`}
                    className="rounded-lg border border-teal-950/10 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-start gap-3">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-950 text-sm font-bold text-amber-300">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-semibold leading-snug text-teal-950">{title}</h4>
                        {typeof row.atividade_nome === 'string' && typeof row.municipio_nome === 'string' && (
                          <p className="mt-1 text-xs text-teal-700">{row.atividade_nome}</p>
                        )}
                        {typeof row.act_nome === 'string' &&
                          typeof row.atividade_nome === 'string' &&
                          row.act_nome !== row.atividade_nome && (
                            <p className="mt-1 text-xs text-teal-700">{row.act_nome}</p>
                          )}
                        {typeof row.cnae_subclasse === 'string' && title !== row.cnae_subclasse && (
                          <p className="mt-1 text-xs text-teal-700">CNAE: {row.cnae_subclasse}</p>
                        )}
                      </div>
                    </div>
                    {details.length > 0 && (
                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-teal-950/10 pt-3">
                        {details.map(([field, value]) => (
                          <div key={field} className="min-w-0">
                            <dt className="text-xs leading-snug text-teal-700">{humanizeFieldName(field)}</dt>
                            <dd className="mt-0.5 break-words text-sm font-semibold text-teal-950">
                              {formatQuestionValue(field, value)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      ))}
    </div>
  );
}

export default function ObservatoryDashboard() {
  const [activeTab, setActiveTab] = useState<'explorer' | 'questions' | 'forecast'>('explorer');
  const [showFilters, setShowFilters] = useState(false);
  const [metadata, setMetadata] = useState<ApiMetadata | null>(null);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [indicators, setIndicators] = useState<Indicators | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [retryVersion, setRetryVersion] = useState(0);
  const [year, setYear] = useState<number | null>(null);
  const [monthStart, setMonthStart] = useState<number | null>(null);
  const [monthEnd, setMonthEnd] = useState<number | null>(null);
  const [activityCode, setActivityCode] = useState('');
  const [search, setSearch] = useState('');
  const [ufCode, setUfCode] = useState('');
  const [regionCode, setRegionCode] = useState('');
  const [sex, setSex] = useState('');
  const [education, setEducation] = useState('');
  const [groupedTable, setGroupedTable] = useState<GroupedTable | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [sortKey, setSortKey] = useState<SortKey>('vinculos');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [questionResults, setQuestionResults] = useState<Record<string, unknown>>({});
  const [questionErrors, setQuestionErrors] = useState<Record<string, string>>({});
  const [questionLoading, setQuestionLoading] = useState<string | null>(null);
  const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [showSchema, setShowSchema] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setMetadataLoading(true);
    setMetadataError(null);

    fetch(apiUrl('/api/metadados'), { signal: controller.signal })
      .then(readApiResponse<ApiMetadata>)
      .then((result) => {
        setMetadata(result);
        setYear((currentYear) => currentYear ?? result.anos[0] ?? null);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setMetadataError(getApiErrorMessage(error, 'Não foi possível carregar os filtros.'));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setMetadataLoading(false);
      });

    return () => controller.abort();
  }, [retryVersion]);

  const filterParams = useMemo(() => {
    if (year === null) return null;

    const params = new URLSearchParams({ ano: String(year) });
    if (monthStart !== null) params.set('mes_inicio', String(monthStart));
    if (monthEnd !== null) params.set('mes_fim', String(monthEnd));
    if (activityCode) params.set('act_codigo', activityCode);
    const searchTerm = search.trim();
    if (searchTerm) params.set('busca', searchTerm);
    if (ufCode) params.set('uf_codigo', ufCode);
    if (regionCode) params.set('regiao_codigo', regionCode);
    if (sex) params.set('sexo', sex);
    if (education) params.set('escolaridade', education);
    return params;
  }, [year, monthStart, monthEnd, activityCode, search, ufCode, regionCode, sex, education]);

  useEffect(() => {
    if (!metadata || !filterParams) {
      setIndicators(null);
      setSummary(null);
      setDataLoading(false);
      return;
    }

    const controller = new AbortController();
    const tableParams = new URLSearchParams(filterParams);
    tableParams.set('pagina', String(page));
    tableParams.set('por_pagina', String(pageSize));
    tableParams.set('ordem', sortKey);
    tableParams.set('direcao', sortDirection);

    setDataLoading(true);
    setDataError(null);
    Promise.all([
      fetch(apiUrl(`/api/indicadores?${filterParams}`), { signal: controller.signal })
        .then(readApiResponse<Indicators>),
      fetch(apiUrl(`/api/resumo?${filterParams}`), { signal: controller.signal })
        .then(readApiResponse<Summary>),
      fetch(apiUrl(`/api/vinculos/agrupamentos?${tableParams}`), { signal: controller.signal })
        .then(readApiResponse<GroupedTable>),
    ])
      .then(([indicatorResult, summaryResult, tableResult]) => {
        setIndicators(indicatorResult);
        setSummary(summaryResult);
        setGroupedTable(tableResult);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setDataError(getApiErrorMessage(error, 'Não foi possível carregar os indicadores.'));
          setIndicators(null);
          setSummary(null);
          setGroupedTable(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDataLoading(false);
      });

    return () => controller.abort();
  }, [metadata, filterParams, page, pageSize, sortKey, sortDirection, retryVersion]);

  const retry = useCallback(() => setRetryVersion((version) => version + 1), []);

  useEffect(() => {
    setPage(1);
  }, [filterParams]);

  const loadQuestion = async (id: QuestionId, toggle = true) => {
    if (toggle) setExpandedQuestion((current) => current === id ? null : id);
    if (questionResults[id] !== undefined || questionLoading === id) return;

    setQuestionLoading(id);
    setQuestionErrors((current) => ({ ...current, [id]: '' }));
    try {
      const response = await fetch(apiUrl(`/api/perguntas/${id}`));
      const result = await readApiResponse<{ resultado: unknown }>(response);
      setQuestionResults((current) => ({ ...current, [id]: result.resultado }));
    } catch (error) {
      setQuestionErrors((current) => ({
        ...current,
        [id]: getApiErrorMessage(error, 'Não foi possível carregar esta análise.'),
      }));
    } finally {
      setQuestionLoading(null);
    }
  };

  const exportCsv = async () => {
    if (!filterParams) return;
    setExportError(null);
    const params = new URLSearchParams(filterParams);
    params.set('ordem', sortKey);
    params.set('direcao', sortDirection);

    try {
      const response = await fetch(apiUrl(`/api/vinculos/agrupamentos.csv?${params}`));
      if (!response.ok) {
        await readApiResponse<never>(response);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `vinculos-${year}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(getApiErrorMessage(error, 'Não foi possível exportar o CSV.'));
    }
  };

  const exportJson = () => {
    if (!groupedTable) return;
    const blob = new Blob([JSON.stringify(groupedTable.itens, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `agrupamentos-vinculos-${year ?? 'rais'}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDirection(key === 'municipio' || key === 'uf' || key === 'act' ? 'asc' : 'desc');
    }
  };

  const clearFilters = () => {
    setYear(metadata?.anos[0] ?? null);
    setMonthStart(null);
    setMonthEnd(null);
    setActivityCode('');
    setSearch('');
    setUfCode('');
    setRegionCode('');
    setSex('');
    setEducation('');
  };

  const monthlyData = useMemo(() => {
    if (!indicators) return [];
    const { mes_inicio: firstMonth, mes_fim: lastMonth } = indicators.periodo;
    const totals = new Map(
      indicators.serie_mensal.map((item) => [item.mes, item.total_admissoes]),
    );
    return Array.from(
      { length: lastMonth - firstMonth + 1 },
      (_, index) => {
        const month = firstMonth + index;
        return { month, total: totals.get(month) };
      },
    );
  }, [indicators]);

  const maxMonthlyTotal = Math.max(
    1,
    ...monthlyData.map((item) => item.total ?? 0),
  );
  const maxCategoryTotal = Math.max(1, ...(summary?.por_act.map((item) => item.total_vinculos) ?? []));
  let periodLabel = 'Período não selecionado';
  if (year !== null) {
    periodLabel = monthStart === null && monthEnd === null
      ? `Ano inteiro (${year})`
      : `${MONTHS[(monthStart ?? 1) - 1]} a ${MONTHS[(monthEnd ?? 12) - 1]} de ${year}`;
  }
  const isEmpty = indicators !== null && indicators.total_admissoes === 0;
  const totalPages = Math.max(1, Math.ceil((groupedTable?.total_grupos ?? 0) / pageSize));

  return (
    <div className="obs min-h-screen bg-[#EEF3F1] text-teal-950 lg:flex">
      <style>{FONT_STYLES}</style>
      <aside className="bg-teal-950 text-teal-50 lg:sticky lg:top-0 lg:h-screen lg:w-80 lg:shrink-0 lg:overflow-y-auto">
        <div className="flex flex-col gap-7 px-5 py-6 lg:min-h-full lg:py-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="display text-2xl font-bold text-white">Observatório</div>
              <div className="mt-1 text-sm text-teal-300">Turismo · RAIS</div>
            </div>
            {activeTab === 'explorer' && (
              <button
                type="button"
                onClick={() => setShowFilters((visible) => !visible)}
                aria-expanded={showFilters}
                className="inline-flex items-center gap-2 rounded-md border border-teal-800 px-3 py-2 text-sm lg:hidden"
              >
                <Menu className="h-4 w-4" />
                Filtros
              </button>
            )}
          </div>

          <nav className="space-y-1" aria-label="Seções do painel">
            <button
              type="button"
              onClick={() => setActiveTab('explorer')}
              aria-current={activeTab === 'explorer' ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium ${
                activeTab === 'explorer' ? 'bg-amber-300 text-teal-950' : 'text-teal-100 hover:bg-teal-900'
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              Explorador de dados
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('questions')}
              aria-current={activeTab === 'questions' ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium ${
                activeTab === 'questions' ? 'bg-amber-300 text-teal-950' : 'text-teal-100 hover:bg-teal-900'
              }`}
            >
              <HelpCircle className="h-4 w-4" />
              Perguntas de negócio
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('forecast')}
              aria-current={activeTab === 'forecast' ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium ${
                activeTab === 'forecast' ? 'bg-amber-300 text-teal-950' : 'text-teal-100 hover:bg-teal-900'
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              Projeção sazonal
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setShowSchema(true)}
            className="inline-flex items-center gap-2 rounded-md border border-teal-800 px-3 py-2 text-sm text-teal-100 hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Database className="h-4 w-4 text-amber-300" />
            Dicionário de dados
          </button>

          {activeTab === 'explorer' && (
            <section
              aria-labelledby="filters-heading"
              className={`${showFilters ? 'block' : 'hidden'} space-y-4 border-t border-teal-800 pt-4 lg:block`}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 id="filters-heading" className="text-base font-semibold text-white">Filtros</h2>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Limpar
                </button>
              </div>

              <label className="block text-xs font-medium text-teal-200" htmlFor="filter-year">
                Ano de referência
                <select
                  id="filter-year"
                  value={year ?? ''}
                  onChange={(event) => setYear(Number(event.target.value))}
                  disabled={metadataLoading || !metadata?.anos.length}
                  className={inputClass}
                >
                  {(metadata?.anos ?? []).map((availableYear) => (
                    <option key={availableYear} value={availableYear}>{availableYear}</option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-teal-200" htmlFor="filter-search">
                Busca (município, região ou CNAE)
                <span className="relative mt-1 block">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-teal-400" />
                  <input
                    id="filter-search"
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Ex.: São Paulo, hotéis…"
                    className={`${inputClass} pl-9`}
                  />
                </span>
              </label>

              <label className="block text-xs font-medium text-teal-200" htmlFor="filter-region">
                Macrorregião
                <select
                  id="filter-region"
                  value={regionCode}
                  onChange={(event) => setRegionCode(event.target.value)}
                  className={inputClass}
                >
                  <option value="">Todas as regiões</option>
                  {(metadata?.regioes ?? []).map((region) => (
                    <option key={region.regiao_codigo} value={region.regiao_codigo}>{region.regiao_nome}</option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-teal-200" htmlFor="filter-uf">
                Estado (UF)
                <select
                  id="filter-uf"
                  value={ufCode}
                  onChange={(event) => setUfCode(event.target.value)}
                  className={inputClass}
                >
                  <option value="">Todas as UFs</option>
                  {(metadata?.ufs ?? []).map((uf) => (
                    <option key={uf.uf_codigo} value={uf.uf_codigo}>{uf.uf_nome}</option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-teal-200" htmlFor="filter-month-start">
                  Mês inicial
                  <select
                    id="filter-month-start"
                    value={monthStart ?? ''}
                    aria-describedby="month-filter-help"
                    onChange={(event) => {
                      const nextMonth = event.target.value === '' ? null : Number(event.target.value);
                      setMonthStart(nextMonth);
                      if (nextMonth !== null && monthEnd !== null && nextMonth > monthEnd) {
                        setMonthEnd(nextMonth);
                      }
                    }}
                    className="mt-1 w-full rounded-md border border-teal-800 bg-teal-900/70 px-2 py-2 text-sm text-white focus:border-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-300"
                  >
                    <option value="">Sem limite</option>
                    {MONTHS.map((month, index) => (
                      <option key={month} value={index + 1}>{month}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium text-teal-200" htmlFor="filter-month-end">
                  Mês final
                  <select
                    id="filter-month-end"
                    value={monthEnd ?? ''}
                    aria-describedby="month-filter-help"
                    onChange={(event) => {
                      const nextMonth = event.target.value === '' ? null : Number(event.target.value);
                      setMonthEnd(nextMonth);
                      if (nextMonth !== null && monthStart !== null && nextMonth < monthStart) {
                        setMonthStart(nextMonth);
                      }
                    }}
                    className="mt-1 w-full rounded-md border border-teal-800 bg-teal-900/70 px-2 py-2 text-sm text-white focus:border-amber-300 focus:outline-none focus:ring-1 focus:ring-amber-300"
                  >
                    <option value="">Sem limite</option>
                    {MONTHS.map((month, index) => (
                      <option key={month} value={index + 1}>{month}</option>
                    ))}
                  </select>
                </label>
                <p id="month-filter-help" className="col-span-2 text-xs text-teal-200">
                  Para incluir vínculos sem mês de admissão informado, deixe os dois meses sem limite.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-teal-200" htmlFor="filter-sex">
                  Sexo
                  <select id="filter-sex" value={sex} onChange={(event) => setSex(event.target.value)} className={inputClass}>
                    <option value="">Todos</option>
                    {(metadata?.sexos ?? []).map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
                <label className="block text-xs font-medium text-teal-200" htmlFor="filter-education">
                  Escolaridade
                  <select
                    id="filter-education"
                    value={education}
                    onChange={(event) => setEducation(event.target.value)}
                    className={inputClass}
                  >
                    <option value="">Todas</option>
                    {(metadata?.escolaridades ?? []).map((value) => <option key={value} value={value}>{value}</option>)}
                  </select>
                </label>
              </div>

              <label className="block text-xs font-medium text-teal-200" htmlFor="filter-activity">
                Atividade característica (ACT)
                <select id="filter-activity" value={activityCode} onChange={(event) => setActivityCode(event.target.value)} className={inputClass}>
                  <option value="">Todas as atividades</option>
                  {(metadata?.atividades ?? []).map((activity) => (
                    <option key={activity.act_codigo} value={activity.act_codigo}>{activity.act_nome}</option>
                  ))}
                </select>
              </label>
            </section>
          )}

          <div className="mt-auto border-t border-teal-800 pt-4 text-xs leading-relaxed text-teal-300">
            <p className="flex items-start gap-2">
              <Database className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Fonte: {metadata?.fonte ?? 'RAIS Turismo'}
            </p>
            <p className="mt-2">Dados carregados da API do projeto. Explore gráficos, análises e agrupamentos de vínculos.</p>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-5 py-7 sm:px-8 lg:px-10 lg:py-10">
        <div className="mx-auto max-w-6xl space-y-8">
          <header>
            <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">Painel de indicadores</p>
            <h1 className="mt-1 text-3xl font-bold leading-tight sm:text-4xl">
              Empregos formais no turismo brasileiro
            </h1>
          </header>

          {activeTab === 'forecast' && <ForecastSection />}

          {activeTab === 'questions' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-3 border-t-2 border-teal-950 pt-3">
                <div>
                  <h2 className="display text-xl font-semibold text-teal-950">
                    {INITIAL_QUESTIONS.length} perguntas estratégicas sobre turismo
                  </h2>
                  <p className="mt-1 max-w-2xl text-sm text-teal-800/80">
                    Resultados fornecidos pelas análises do backend. Essas perguntas consultam a base completa,
                    independentemente dos filtros do Explorador.
                  </p>
                </div>
              </div>
              <div className="divide-y divide-teal-950/15 border-b border-teal-950/15">
                {INITIAL_QUESTIONS.map((question: any) => {
                  const expanded = expandedQuestion === question.id;
                  const result = questionResults[question.id];
                  const error = questionErrors[question.id];
                  return (
                    <article key={question.id}>
                      <button
                        type="button"
                        onClick={() => loadQuestion(question.id as QuestionId)}
                        aria-expanded={expanded}
                        className="flex w-full items-start gap-4 py-5 text-left hover:bg-white/60 sm:items-center"
                      >
                        <span className="display w-10 shrink-0 text-4xl font-bold leading-none text-teal-700">
                          {question.number}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-teal-700">{question.tag}</span>
                          <span className="display mt-1 block text-lg font-semibold leading-snug sm:text-xl">
                            {question.title}
                          </span>
                        </span>
                        <ChevronDown className={`mt-1 h-5 w-5 shrink-0 text-teal-700 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                      </button>
                      {expanded && (
                        <div className="space-y-4 pb-6 sm:pl-14">
                          <p className="max-w-3xl border-l-2 border-amber-400 pl-3 text-sm leading-relaxed text-teal-900">
                            <strong>Abordagem:</strong> {question.methodology}
                          </p>
                          {questionLoading === question.id ? (
                            <p role="status" className="rounded-md bg-white p-4 text-sm text-teal-800">
                              Consultando a análise…
                            </p>
                          ) : error ? (
                            <div role="alert" className="rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-950">
                              <p>{error}</p>
                              <button
                                type="button"
                                onClick={() => {
                                  setQuestionResults((current) => {
                                    const next = { ...current };
                                    delete next[question.id];
                                    return next;
                                  });
                                  void loadQuestion(question.id as QuestionId, false);
                                }}
                                className="mt-2 font-semibold underline"
                              >
                                Tentar novamente
                              </button>
                            </div>
                          ) : result !== undefined ? (
                            <QuestionResultView result={result} />
                          ) : (
                            <p className="rounded-md bg-white p-4 text-sm text-teal-800">
                              Abra esta pergunta para consultar os resultados disponíveis na API.
                            </p>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'explorer' && (
            <>
              <section className="flex flex-wrap gap-x-6 gap-y-2 border-y border-teal-950/15 py-3 text-sm text-teal-800" aria-label="Contexto dos dados ativos">
                <span><strong className="text-teal-950">Fonte:</strong> {metadata?.fonte ?? 'RAIS Turismo'}</span>
                <span><strong className="text-teal-950">Período:</strong> {periodLabel}</span>
                <span><strong className="text-teal-950">Indicador principal:</strong> admissões</span>
                <span><strong className="text-teal-950">Categoria:</strong> {activityCode ? metadata?.atividades.find((item) => item.act_codigo === activityCode)?.act_nome : 'Todas as ACTs'}</span>
              </section>

              {metadataError || dataError ? (
                <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-5 text-red-950">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                    <div className="min-w-0">
                      <h2 className="font-semibold">Não foi possível carregar os dados</h2>
                      <p className="mt-1 break-words text-sm">{metadataError ?? dataError}</p>
                      <button
                        type="button"
                        onClick={retry}
                        className="mt-3 rounded-md bg-red-900 px-3 py-2 text-sm font-semibold text-white hover:bg-red-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-900"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  </div>
                </div>
              ) : metadataLoading || dataLoading ? (
                <div role="status" aria-live="polite" className="rounded-lg border border-teal-950/15 bg-white p-8 text-center">
                  <p className="font-semibold text-teal-950">Carregando indicadores…</p>
                  <p className="mt-1 text-sm text-teal-700">Consultando a API da RAIS Turismo.</p>
                </div>
              ) : metadata?.anos.length === 0 ? (
                <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-5 text-amber-950">
                  Não há anos disponíveis na base para consultar.
                </div>
              ) : indicators && summary ? (
                <>
                  {isEmpty && (
                    <div role="status" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
                      Nenhuma admissão encontrada no recorte selecionado. Ajuste o período ou a categoria.
                    </div>
                  )}

                  <section aria-label="Resumo do período" className="grid grid-cols-2 divide-y divide-teal-950/15 border-y border-teal-950/15 sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
                    <article className="py-5 sm:pr-5">
                      <p className="text-sm text-teal-800">Admissões no período</p>
                      <p className="mt-1 text-4xl font-bold">{formatNumber(indicators.total_admissoes)}</p>
                      <p className="mt-1 text-xs text-teal-700">{indicators.unidade}</p>
                    </article>
                    <article className="py-5 pl-4 sm:px-5">
                      <p className="text-sm text-teal-800">Vínculos no recorte</p>
                      <p className="mt-1 text-4xl font-bold">{formatNumber(summary.total_vinculos)}</p>
                      <p className="mt-1 text-xs text-teal-700">vínculos ativos na base tratada</p>
                    </article>
                    <article className="border-t border-teal-950/15 py-5 sm:border-t-0 sm:pl-5">
                      <p className="text-sm text-teal-800">Remuneração média</p>
                      <p className="mt-1 text-3xl font-bold">{formatCurrency(summary.remuneracao_media_reais)}</p>
                      <p className="mt-1 text-xs text-teal-700">reais, conforme o backend</p>
                    </article>
                    <article className="border-t border-teal-950/15 py-5 pl-4 sm:pl-5 lg:border-t-0">
                      <p className="text-sm text-teal-800">Município com mais vínculos</p>
                      <p className="display mt-1 truncate text-xl font-bold" title={summary.municipio_destaque
                        ? `${summary.municipio_destaque.municipio_nome} (${summary.municipio_destaque.uf_nome})`
                        : undefined}
                      >
                        {summary.municipio_destaque
                          ? `${summary.municipio_destaque.municipio_nome} (${summary.municipio_destaque.uf_nome})`
                          : '—'}
                      </p>
                      <p className="mt-1 text-xs text-teal-700">
                        {summary.municipio_destaque
                          ? `${formatNumber(summary.municipio_destaque.total_vinculos)} vínculos`
                          : 'Sem dados para o recorte'}
                      </p>
                    </article>
                  </section>

                  <section className="grid grid-cols-1 gap-10 xl:grid-cols-2">
                    <article className="min-w-0 space-y-4">
                      <div className="border-t-2 border-teal-950 pt-3">
                        <h2 className="text-xl font-semibold">Evolução mensal de admissões</h2>
                        <p className="mt-1 text-sm text-teal-700">
                          Total mensal no período selecionado · unidade: admissões
                        </p>
                      </div>
                      {indicators.total_admissoes > 0 ? (
                        <>
                          <div className="flex h-56 items-end gap-1 border-b-2 border-teal-950 px-1 pt-6 sm:gap-2">
                            {monthlyData.map(({ month, total }) => (
                              <div
                                key={month}
                                className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                                title={total === undefined
                                  ? `${MONTHS[month - 1]}: sem registros`
                                  : `${MONTHS[month - 1]}: ${formatNumber(total)} admissões`}
                              >
                                <span className="mb-1 text-center text-[11px] font-semibold text-teal-950 sm:text-xs">
                                  {total === undefined ? '—' : formatNumber(total)}
                                </span>
                                {total !== undefined && (
                                  <div
                                    className="w-full bg-teal-700 transition-[height]"
                                    style={{ height: `${Math.max(4, (total / maxMonthlyTotal) * 100)}%` }}
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                          <div className="flex gap-1 sm:gap-2" aria-hidden="true">
                            {monthlyData.map(({ month }) => (
                              <span key={month} className="flex-1 text-center text-[11px] text-teal-800 sm:text-xs">
                                {SHORT_MONTHS[month - 1]}
                              </span>
                            ))}
                          </div>
                          <p className="text-xs text-teal-700">
                            Meses sem registros são mostrados como lacunas, conforme a série da API.
                          </p>
                        </>
                      ) : (
                        <p className="rounded-md bg-teal-950/5 p-4 text-sm text-teal-800">
                          Sem dados mensais para este recorte.
                        </p>
                      )}
                    </article>

                    <article className="min-w-0 space-y-4">
                      <div className="border-t-2 border-teal-950 pt-3">
                        <h2 className="text-xl font-semibold">Comparação por atividade (ACT)</h2>
                        <p className="mt-1 text-sm text-teal-700">
                          Vínculos por categoria · unidade: vínculos · valores consultados no resumo da API
                        </p>
                      </div>
                      {summary.por_act.length > 0 ? (
                        <ul className="space-y-4">
                          {summary.por_act.map((activity) => (
                            <li key={activity.act_codigo}>
                              <div className="flex items-baseline justify-between gap-3 text-sm">
                                <span className="min-w-0 font-medium">{activity.act_nome}</span>
                                <strong className="shrink-0">{formatNumber(activity.total_vinculos)}</strong>
                              </div>
                              <div
                                className="mt-1.5 h-2 w-full bg-teal-950/10"
                                role="img"
                                aria-label={`${activity.act_nome}: ${formatNumber(activity.total_vinculos)} vínculos`}
                              >
                                <div
                                  className="h-full bg-teal-700"
                                  style={{ width: `${(activity.total_vinculos / maxCategoryTotal) * 100}%` }}
                                />
                              </div>
                              <p className="mt-1 text-xs text-teal-700">
                                Remuneração média: {formatCurrency(activity.remuneracao_media_reais)}
                              </p>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="rounded-md bg-teal-950/5 p-4 text-sm text-teal-800">
                          Nenhuma categoria possui vínculos neste recorte.
                        </p>
                      )}
                    </article>
                  </section>

                  <section className="space-y-4">
                    <div className="flex flex-wrap items-end justify-between gap-3 border-t-2 border-teal-950 pt-3">
                      <div>
                        <h2 className="display text-xl font-semibold text-teal-950">Agrupamentos de vínculos</h2>
                        <p className="mt-1 text-sm text-teal-800/80">
                          Registros agregados por município e atividade, conforme os campos retornados pela API.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={exportCsv}
                          className="inline-flex items-center gap-2 rounded-md border border-teal-950/25 bg-white px-3 py-2 text-sm font-medium hover:border-teal-950"
                        >
                          <Download className="h-4 w-4" />
                          Exportar CSV completo
                        </button>
                        <button
                          type="button"
                          onClick={exportJson}
                          disabled={!groupedTable?.itens.length}
                          className="inline-flex items-center gap-2 rounded-md border border-teal-950/25 bg-white px-3 py-2 text-sm font-medium hover:border-teal-950 disabled:opacity-50"
                        >
                          <Download className="h-4 w-4" />
                          Exportar página JSON
                        </button>
                        <label className="sr-only" htmlFor="page-size">Linhas por página</label>
                        <select
                          id="page-size"
                          value={pageSize}
                          onChange={(event) => {
                            setPageSize(Number(event.target.value));
                            setPage(1);
                          }}
                          className="rounded-md border border-teal-950/25 bg-white px-2.5 py-2 text-sm"
                        >
                          <option value={10}>10 por página</option>
                          <option value={25}>25 por página</option>
                          <option value={50}>50 por página</option>
                          <option value={100}>100 por página</option>
                        </select>
                      </div>
                    </div>

                    {exportError && <p role="alert" className="text-sm text-red-800">{exportError}</p>}
                    <div className="overflow-x-auto rounded-md border border-teal-950/15 bg-white">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b-2 border-teal-950 bg-white text-xs font-semibold text-teal-800">
                            {([
                              ['municipio', 'Município'],
                              ['uf', 'UF'],
                              ['act', 'Atividade (ACT)'],
                              ['vinculos', 'Vínculos'],
                              ['remuneracao', 'Remuneração média'],
                            ] as [SortKey, string][]).map(([key, label]) => (
                              <th key={key} scope="col" className="whitespace-nowrap px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => handleSort(key)}
                                  aria-sort={sortKey === key ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none'}
                                  className="font-semibold hover:text-teal-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                                >
                                  {label}{sortKey === key ? (sortDirection === 'asc' ? ' ↑' : ' ↓') : ''}
                                </button>
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-teal-950/10">
                          {groupedTable?.itens.length ? groupedTable.itens.map((row) => (
                            <tr key={`${row.municipio_codigo}-${row.act_codigo}`} className="hover:bg-amber-50">
                              <td className="whitespace-nowrap px-4 py-2.5 font-medium">{row.municipio_nome}</td>
                              <td className="whitespace-nowrap px-4 py-2.5">{row.uf_nome}</td>
                              <td className="px-4 py-2.5">{row.act_nome}</td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold">{formatNumber(row.total_vinculos)}</td>
                              <td className="whitespace-nowrap px-4 py-2.5 text-right">{formatCurrency(row.remuneracao_media_reais)}</td>
                            </tr>
                          )) : (
                            <tr>
                              <td colSpan={5} className="px-4 py-12 text-center text-teal-800">
                                Nenhum agrupamento encontrado com os filtros atuais.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex flex-col gap-3 text-sm text-teal-800 sm:flex-row sm:items-center sm:justify-between">
                      <p>
                        Mostrando {groupedTable?.total_grupos ? (page - 1) * pageSize + 1 : 0} a{' '}
                        {Math.min(page * pageSize, groupedTable?.total_grupos ?? 0)} de{' '}
                        {formatNumber(groupedTable?.total_grupos ?? 0)} grupos
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setPage((current) => Math.max(1, current - 1))}
                          disabled={page <= 1 || dataLoading}
                          className="inline-flex items-center gap-1 rounded-md border border-teal-950/25 bg-white px-3 py-1.5 hover:border-teal-950 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <ChevronLeft className="h-4 w-4" /> Anterior
                        </button>
                        <span className="px-2 font-semibold text-teal-950">Página {page} de {totalPages}</span>
                        <button
                          type="button"
                          onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                          disabled={page >= totalPages || dataLoading}
                          className="inline-flex items-center gap-1 rounded-md border border-teal-950/25 bg-white px-3 py-1.5 hover:border-teal-950 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          Próxima <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </section>
                </>
              ) : null}
            </>
          )}
        </div>
      </main>

      {showSchema && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-teal-950/50"
          onClick={() => setShowSchema(false)}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="schema-title"
            onClick={(event) => event.stopPropagation()}
            className="flex h-full w-full max-w-3xl flex-col bg-[#F8FAF9] shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 bg-teal-950 px-6 py-5 text-white">
              <div>
                <p className="text-sm text-amber-300">Dicionário de dados</p>
                <h2 id="schema-title" className="display mt-1 text-xl font-semibold">
                  Campos da base RAIS Turismo
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowSchema(false)}
                className="rounded-md px-3 py-1.5 text-sm text-teal-100 hover:bg-teal-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                Fechar
              </button>
            </header>
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              <p className="mb-4 text-sm text-teal-800">
                Os agrupamentos exibidos no Explorador usam os campos e agregações publicados pela API.
                A tabela não apresenta registros individuais.
              </p>
              <div className="overflow-x-auto rounded-md border border-teal-950/15 bg-white">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-teal-950 text-xs font-semibold text-teal-800">
                      <th scope="col" className="px-3 py-2.5">Campo</th>
                      <th scope="col" className="px-3 py-2.5">Tipo</th>
                      <th scope="col" className="px-3 py-2.5">Dimensão</th>
                      <th scope="col" className="px-3 py-2.5">Descrição</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-950/10">
                    {SCHEMA_COLUMNS.map((column: any) => (
                      <tr key={column.key} className="align-top hover:bg-amber-50">
                        <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-teal-800">{column.key}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-teal-700">{column.type}</td>
                        <td className="whitespace-nowrap px-3 py-2.5">{column.category}</td>
                        <td className="px-3 py-2.5 text-teal-800">{column.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
