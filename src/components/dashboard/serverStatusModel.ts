import type { MobileProgress, MobileStatus } from './mobileCoverageModel';

export type ServerState = 'up' | 'maintenance' | 'degraded' | 'down' | 'unknown';
export interface PublicServer {
  name: string;
  cc?: string;
  online?: boolean | null;
  maintenance?: boolean;
  uptime30?: number | null;
  load: number[];
  loadNow?: number;
  mobile?: MobileStatus;
}
export interface PublicStatus {
  ok: boolean;
  status: 'ok' | 'degraded' | 'down';
  updated?: number;
  online?: number;
  total?: number;
  load: { now: number; series: number[] };
  servers: PublicServer[];
  mobile?: MobileStatus;
  mobileNodes?: MobileProgress;
}
export interface SummaryServer {
  name: string;
  kind: string;
  online: boolean;
  maintenance: boolean;
  members?: number;
  membersOnline?: number;
  maintTo?: number;
}
export interface StatusSummary {
  monitoringDown?: boolean;
  lastCheckTs?: number;
  pollInterval?: number;
  servers: SummaryServer[];
}
export interface StatusEvent {
  k: string;
  t: string;
  p?: string;
  ts?: number;
  from?: number;
  to?: number;
  done?: boolean;
  tl?: unknown[];
}
export interface StatusEvents {
  now?: number;
  feed: StatusEvent[];
  history: StatusEvent[];
  mwin?: { name: string; from: number; to: number }[];
}

export const statePresentation: Record<ServerState, { label: string; color: string }> = {
  up: { label: 'Работает', color: 'rgb(var(--color-success-400))' },
  maintenance: { label: 'Технические работы', color: 'var(--accent-text)' },
  degraded: { label: 'Нестабильная работа', color: '#fb923c' },
  down: { label: 'Недоступен', color: 'rgb(var(--color-critical-500))' },
  unknown: { label: 'Нет данных', color: 'rgb(var(--color-dark-400))' },
};

/** Match the upstream monitoring timeout: three poll intervals plus a minute. */
export function statusIsFresh(
  data: PublicStatus,
  summary?: StatusSummary,
  now = Date.now() / 1000,
) {
  const age = now - (data.updated ?? 0);
  const interval = summary?.pollInterval;
  const maxAge = typeof interval === 'number' && interval > 0 ? 3 * interval + 60 : 300;
  return !!data.updated && age >= -60 && age <= maxAge && !summary?.monitoringDown;
}

/** Availability, maintenance and load are independent signals. */
export function normalizeStatus(
  data: PublicStatus,
  summary?: StatusSummary,
  detailsUnavailable = false,
) {
  const now = Date.now() / 1000;
  const fresh = statusIsFresh(data, summary, now);
  const summaryFresh =
    !summary?.lastCheckTs ||
    now - summary.lastCheckTs <= Math.max(300, 3 * (summary.pollInterval || 60) + 60);
  const servers = data.servers.map((server) => {
    const detail = summaryFresh
      ? summary?.servers.find((s) => s.kind === 'server' && s.name === server.name)
      : undefined;
    const source =
      detail && summary?.lastCheckTs && summary.lastCheckTs >= (data.updated ?? 0)
        ? detail
        : server;
    const aligned =
      detail && detail.online === source.online && detail.maintenance === !!source.maintenance;
    const maintenance = source.maintenance === true && (!detail?.maintTo || detail.maintTo > now);
    let state: ServerState = 'unknown';
    if (fresh) {
      if (maintenance) state = 'maintenance';
      else if (source.online === false) state = 'down';
      else if (source.online === true) {
        state =
          aligned &&
          Number.isInteger(detail.members) &&
          Number.isInteger(detail.membersOnline) &&
          (detail.membersOnline ?? 0) < (detail.members ?? 0)
            ? 'degraded'
            : 'up';
      }
    }
    return { ...server, state, maintTo: maintenance ? detail?.maintTo : undefined };
  });
  const counts = { up: 0, maintenance: 0, degraded: 0, down: 0, unknown: 0 };
  for (const server of servers) counts[server.state]++;
  const state: ServerState = counts.down
    ? 'down'
    : counts.degraded
      ? 'degraded'
      : counts.maintenance
        ? 'maintenance'
        : !fresh || detailsUnavailable || !summaryFresh || counts.unknown || !servers.length
          ? 'unknown'
          : 'up';
  const allDown = servers.length > 0 && counts.down === servers.length;
  const headline =
    state === 'down'
      ? allDown
        ? 'Сервисы временно недоступны'
        : 'Частичное нарушение работы'
      : state === 'degraded'
        ? 'Частичное нарушение работы'
        : state === 'maintenance'
          ? 'Технические работы'
          : state === 'unknown'
            ? 'Уточняем состояние сервисов'
            : 'Всё работает штатно';
  const names = (kind: ServerState) =>
    servers
      .filter((s) => s.state === kind)
      .map((s) => s.name.replace(/^\[📡\]\s*/, ''))
      .join(', ');
  const problems = [
    counts.maintenance ? `Проводятся технические работы — ${names('maintenance')}.` : '',
    counts.down ? `Временно недоступны — ${names('down')}.` : '',
    counts.degraded ? `Возможны проблемы с подключением — ${names('degraded')}.` : '',
    counts.unknown || state === 'unknown'
      ? 'Часть актуальных данных мониторинга пока недоступна.'
      : '',
  ].filter(Boolean);
  return {
    servers,
    counts,
    state,
    headline,
    color:
      state === 'maintenance'
        ? 'var(--accent-text)'
        : statePresentation[state === 'down' && !allDown ? 'degraded' : state].color,
    description: problems.join(' '),
  };
}

export function loadPresentation(value: unknown, fresh: boolean, hasSamples: boolean) {
  if (
    !fresh ||
    !hasSamples ||
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > 100
  )
    return { label: 'Уточняем', tone: 'unknown', value: null };
  return {
    label: value < 40 ? 'Низкая' : value < 70 ? 'Умеренная' : value < 85 ? 'Повышенная' : 'Высокая',
    tone: value < 40 ? 'up' : value < 70 ? 'info' : value < 85 ? 'degraded' : 'down',
    value,
  };
}

/** Derive transitions only from typed events and their confirmed timestamps. */
export function statusTimeline(data: StatusEvents) {
  const rows: { at: number; label: string; title: string; detail?: string; state: ServerState }[] =
    [];
  const seen = new Set<string>();
  function add(at: number | undefined, label: string, e: StatusEvent, state: ServerState) {
    if (!at || !Number.isFinite(at)) return;
    const key = `${at}:${label}:${e.t}`;
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ at, label, title: e.t, detail: e.p, state });
  }
  for (const e of [...data.feed, ...data.history]) {
    if (!e || typeof e.k !== 'string' || typeof e.t !== 'string') continue;
    if (e.done === true && Array.isArray(e.tl)) {
      add(e.from, 'Технические работы', e, 'maintenance');
      add(e.to, 'Обслуживание завершено', e, 'up');
    } else if (e.k === 'plan') {
      add(
        e.ts,
        (e.ts ?? 0) > (data.now ?? Date.now() / 1000)
          ? 'Запланированы работы'
          : 'Технические работы',
        e,
        'maintenance',
      );
    } else if (e.k === 'down' || e.k === 'warn') {
      add(e.from ?? e.ts, 'Нарушение доступности', e, e.k === 'down' ? 'down' : 'degraded');
      if (e.to && e.to <= (data.now ?? Date.now() / 1000))
        add(e.to, 'Работа восстановлена', e, 'up');
    } else if (e.k === 'mon') add(e.from ?? e.ts, 'Мониторинг был недоступен', e, 'unknown');
  }
  for (const m of data.mwin ?? [])
    add(m.from, 'Технические работы', { k: 'plan', t: m.name }, 'maintenance');
  return rows.sort((a, b) => b.at - a.at).slice(0, 8);
}
