import { useQuery } from '@tanstack/react-query';
import { useId, useState } from 'react';
import {
  LuActivity,
  LuChevronDown,
  LuGlobe,
  LuGauge,
  LuShield,
  LuWrench,
  LuCircleCheck,
  LuTriangleAlert,
  LuCircleX,
  LuCircleHelp,
} from 'react-icons/lu';
import MobileCoverage from './MobileCoverage';
import { coverageModel } from './mobileCoverageModel';
import { fetchStatus, fetchStatusSummary } from '@/api/serverStatus';
import {
  loadPresentation,
  normalizeStatus,
  statePresentation,
  statusIsFresh,
  type PublicStatus,
} from './serverStatusModel';
import './server-status.css';
export { fetchStatus } from '@/api/serverStatus';

const emptyStatus: PublicStatus = {
  ok: false,
  status: 'down',
  servers: [],
  load: { now: NaN, series: [] },
};
const colors = {
  up: 'var(--status-success)',
  down: 'var(--status-error)',
  degraded: 'var(--status-warning)',
  unknown: 'var(--text-muted)',
  maintenance: 'var(--accent-text)',
  info: 'var(--status-info)',
};

function LoadChart({ values, id }: { values: number[]; id: string }) {
  if (!values.length) return <p className="services-note">История нагрузки пока недоступна.</p>;
  const points = values
    .map(
      (value, i) => `${values.length === 1 ? 300 : (i * 300) / (values.length - 1)},${100 - value}`,
    )
    .join(' ');
  return (
    <figure className="services-chart">
      <figcaption>Нагрузка за последние 24 часа</figcaption>
      <div className="services-chart-plot">
        <div className="services-chart-axis" aria-hidden="true">
          <span>100%</span>
          <span>50%</span>
          <span>0%</span>
        </div>
        <svg
          viewBox="0 0 300 100"
          preserveAspectRatio="none"
          role="img"
          aria-label="История общей нагрузки за последние 24 часа, шкала от 0 до 100 процентов"
        >
          <defs>
            <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--accent-primary)" stopOpacity=".22" />
              <stop offset="1" stopColor="var(--accent-primary)" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 50, 100].map((y) => (
            <line
              key={y}
              x1="0"
              x2="300"
              y1={y}
              y2={y}
              stroke="var(--border-divider)"
              vectorEffect="non-scaling-stroke"
            />
          ))}
          {values.length > 1 ? (
            <>
              <polygon points={`0,100 ${points} 300,100`} fill={`url(#${id})`} />
              <polyline
                points={points}
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
            </>
          ) : (
            <circle cx="300" cy={100 - values[0]} r="2" fill="var(--accent-primary)" />
          )}
        </svg>
      </div>
      <div className="services-chart-times">
        <span>24 часа назад</span>
        <span>Сейчас</span>
      </div>
    </figure>
  );
}

export default function ServerStatus() {
  const [serversOpen, setServersOpen] = useState(false);
  const [loadOpen, setLoadOpen] = useState(false);
  const id = useId();
  const statusQuery = useQuery({
    queryKey: ['server-status'],
    queryFn: ({ signal }) => fetchStatus(signal),
    refetchInterval: 60_000,
    staleTime: 30_000,
    retry: false,
  });
  const summaryQuery = useQuery({
    queryKey: ['server-status-summary'],
    queryFn: ({ signal }) => fetchStatusSummary(signal),
    refetchInterval: 60_000,
    staleTime: 30_000,
    retry: false,
  });
  const data = statusQuery.data ?? emptyStatus;
  const summary = summaryQuery.isError ? undefined : summaryQuery.data;
  const fresh = !statusQuery.isError && data.ok && statusIsFresh(data, summary);
  const model = normalizeStatus(
    fresh ? data : { ...data, updated: 0 },
    summary,
    summaryQuery.isError || !summary,
  );
  const mobile = data.mobile ?? data.servers.find((s) => s.mobile)?.mobile;
  const coverage = mobile ? coverageModel(mobile, data.mobileNodes) : null;
  const routeMaintenance = model.servers.some(
    (s) => s.state === 'maintenance' && (s.mobile || /белые списки/i.test(s.name)),
  );
  const mobileState =
    !fresh || !coverage
      ? 'unknown'
      : routeMaintenance
        ? 'maintenance'
        : coverage.down
          ? coverage.up
            ? 'degraded'
            : 'down'
          : coverage.tone === 'success' &&
              coverage.at > 0 &&
              Date.now() / 1000 - coverage.at >= -60 &&
              Date.now() / 1000 - coverage.at <= 86400
            ? 'up'
            : 'unknown';
  const mobileLabel = {
    up: 'Работают',
    degraded: 'Возможны проблемы',
    down: 'Недоступны',
    unknown: 'Уточняем',
    maintenance: 'Техработы',
  }[mobileState];
  const mobileProblem = mobileState === 'down' || mobileState === 'degraded';
  const state =
    model.state === 'up' && mobileProblem
      ? 'degraded'
      : model.state === 'up' && mobileState === 'unknown'
        ? 'unknown'
        : model.state;
  const allDown = model.servers.length > 0 && model.counts.down === model.servers.length;
  const color = colors[state === 'down' && !allDown ? 'degraded' : state];
  const headline =
    state === 'degraded'
      ? 'Частичное нарушение работы'
      : state === 'unknown'
        ? 'Уточняем состояние сервисов'
        : model.headline;
  const Icon =
    state === 'maintenance'
      ? LuWrench
      : state === 'up'
        ? LuCircleCheck
        : state === 'unknown'
          ? LuCircleHelp
          : allDown
            ? LuCircleX
            : LuTriangleAlert;
  const note = [
    model.description,
    mobileProblem && !routeMaintenance ? 'Возможны проблемы с подключением в мобильных сетях.' : '',
    state === 'unknown' && !model.description
      ? 'Актуальные данные о состоянии сервисов пока недоступны.'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  const series =
    Array.isArray(data.load?.series) &&
    data.load.series.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100)
      ? data.load.series
      : [];
  const load = loadPresentation(data.load?.now, fresh, series.length > 0);
  return (
    <section className="services-status" aria-label="Статус сервисов">
      <h2 className="services-heading">
        <LuActivity aria-hidden="true" />
        <span>Статус сервисов</span>
      </h2>
      <div role="status" className="services-health" style={{ color }}>
        <Icon aria-hidden="true" />
        <span>{headline}</span>
      </div>
      {note && <p className="services-note">{note}</p>}
      <button
        type="button"
        className="services-row services-toggle"
        aria-expanded={serversOpen}
        aria-controls={`services-details-${id}`}
        onClick={() => setServersOpen((value) => !value)}
      >
        <span className="services-label">
          <LuGlobe aria-hidden="true" />
          Серверы
        </span>
        <span className="services-value">
          {fresh && model.servers.length
            ? `${model.counts.up} из ${model.servers.length} доступны`
            : 'Уточняем'}
          <LuChevronDown
            aria-hidden="true"
            className={serversOpen ? 'services-chevron is-open' : 'services-chevron'}
          />
        </span>
      </button>
      <div
        id={`services-details-${id}`}
        className="services-disclosure"
        data-open={serversOpen}
        aria-hidden={!serversOpen}
      >
        <div>
          <div className="services-locations">
            {model.servers.map((server) => {
              const special = !!server.mobile || /белые списки/i.test(server.name);
              const plural = special || /^(нидерланды|сша|оаэ)$/i.test(server.name);
              const up = plural
                ? 'Доступны'
                : server.cc === 'sg' || server.cc === 'kz'
                  ? 'Доступен'
                  : 'Доступна';
              const label =
                server.state === 'up'
                  ? up
                  : server.state === 'maintenance'
                    ? 'Техработы'
                    : server.state === 'degraded'
                      ? 'Нестабильно'
                      : server.state === 'down'
                        ? plural
                          ? 'Недоступны'
                          : up === 'Доступен'
                            ? 'Недоступен'
                            : 'Недоступна'
                        : 'Уточняем';
              const flag = /^[a-z]{2}$/i.test(server.cc ?? '')
                ? [...server.cc!.toUpperCase()]
                    .map((c) => String.fromCodePoint(c.charCodeAt(0) + 127397))
                    .join('')
                : '';
              return (
                <div key={server.name} className="services-row">
                  <span className="services-label">
                    {special ? (
                      <LuShield aria-hidden="true" />
                    ) : flag ? (
                      <span className="services-flag" aria-hidden="true">
                        {flag}
                      </span>
                    ) : (
                      <LuGlobe aria-hidden="true" />
                    )}
                    <span>{server.name.replace(/^\[📡\]\s*/, '')}</span>
                  </span>
                  <span
                    className="services-badge"
                    style={{ color: statePresentation[server.state].color }}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
            {!model.servers.length && (
              <p className="services-note">Список локаций пока недоступен.</p>
            )}
          </div>
        </div>
      </div>
      <MobileCoverage
        mobile={mobile ?? { ok: 0, total: 0 }}
        progress={data.mobileNodes}
        compactStatus={{ text: mobileLabel, color: colors[mobileState] }}
      />
      <button
        type="button"
        className="services-row services-toggle"
        aria-expanded={loadOpen}
        aria-controls={`services-history-${id}`}
        onClick={() => setLoadOpen((value) => !value)}
      >
        <span className="services-label">
          <LuGauge aria-hidden="true" />
          Нагрузка
        </span>
        <span className="services-value">
          <span
            className="services-badge"
            style={{ color: colors[load.tone as keyof typeof colors] }}
          >
            {load.label}
          </span>
          {load.value !== null && <span className="services-percent">{load.value}%</span>}
          <LuChevronDown
            aria-hidden="true"
            className={loadOpen ? 'services-chevron is-open' : 'services-chevron'}
          />
        </span>
      </button>
      <div
        id={`services-history-${id}`}
        className="services-disclosure"
        data-open={loadOpen}
        aria-hidden={!loadOpen}
      >
        <div>
          <LoadChart values={fresh ? series : []} id={`services-load-${id}`} />
        </div>
      </div>
    </section>
  );
}
