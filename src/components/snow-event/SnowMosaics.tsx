import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Link, useLocation, useSearchParams } from 'react-router';
import { LuPuzzle, LuGamepad2, LuGift, LuRoute } from 'react-icons/lu';
import type { SnowChapter, SnowState } from '@/api/snowEvent';
import { PreviewBar } from './SnowEventControls';
import SnowMosaicPicture from './SnowMosaicPicture';
import { SnowDialog, SnowHeading } from './SnowEventUI';
import SnowPairs from './SnowPairs';
import SnowWorldRewards from './SnowWorldRewards';
import { hasSubscription } from './snowPresentation';
import { giftNames } from './snowGiftNames';
import { nounFor } from './snowGrammar';
import { useSnowPairs } from './useSnowPairs';
import { useSnowViewport } from './useSnowViewport';
import { SnowConstellation, SnowTracks, snowRemark } from './SnowAtmosphere';

const tabs = [
  ['mosaics', 'Мозаики'],
  ['play', 'Играть'],
  ['gifts', 'Подарки'],
  ['mine', 'Мой путь'],
] as const;
const tabIcons = { mosaics: LuPuzzle, play: LuGamepad2, gifts: LuGift, mine: LuRoute };

function fragments(count: number) {
  const form = new Intl.PluralRules('ru').select(count);
  return form === 'one' ? 'фрагмент' : form === 'few' ? 'фрагмента' : 'фрагментов';
}

export default function SnowMosaics({
  state,
  preview,
  refresh,
  stale,
  previewOpen,
  setPreviewOpen,
}: {
  state: SnowState & { mosaics: NonNullable<SnowState['mosaics']> };
  preview?: string;
  refresh: () => Promise<SnowState | undefined>;
  stale: boolean;
  previewOpen: boolean;
  setPreviewOpen: (open: boolean) => void;
}) {
  const data = state.mosaics;
  const viewport = useSnowViewport();
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const requestedTab = params.get('tab');
  const tab =
    tabs.find(([key]) => key === requestedTab)?.[0] ??
    (state.phase === 'shop_only' ? 'gifts' : 'mosaics');
  const view =
    params.get('view') === 'received'
      ? 'received'
      : params.get('view') === 'personal'
        ? 'personal'
        : 'shop';
  const selected = params.get('planet');
  const planets = data.chapters.filter((chapter) => chapter.kind === 'main');
  const bonuses = data.chapters.filter((chapter) => chapter.kind === 'bonus' && chapter.unlocked);
  const target = data.chapters.find((chapter) => chapter.id === data.target_id && chapter.unlocked);
  const defaultChapter =
    (preview &&
      data.chapters.find((chapter) => chapter.id === state.preview_planet && chapter.unlocked)) ||
    target ||
    planets.filter((chapter) => chapter.unlocked).slice(-1)[0];
  const chosen = data.chapters.find((chapter) => chapter.id === selected && chapter.unlocked);
  const chapter = chosen ?? defaultChapter;
  const completed = planets.filter((item) => item.story);
  const home = completed.length === 7;
  const subscribed = hasSubscription(state);
  const canPlay = state.phase === 'active' && subscribed && !!data.session_version;
  const unavailable = !data.session_version
    ? 'Игра временно недоступна. Обнови страницу чуть позже.'
    : state.phase === 'upcoming'
      ? 'Игры откроются 1 декабря в 00:00 МСК.'
      : state.phase !== 'active'
        ? 'Ежедневные игры завершены. Истории и результаты сохранены.'
        : !subscribed
          ? 'Для игры нужна активная подписка.'
          : '';
  const game = useSnowPairs(state, data, preview, tab === 'play', canPlay, refresh);
  const [story, setStory] = useState<SnowChapter | null>(null);
  const [arrival, setArrival] = useState('');
  const [reveal, setReveal] = useState('');
  const [newPlanet, setNewPlanet] = useState('');
  const visited = useRef(
    new Set(data.chapters.filter((item) => item.unlocked).map((item) => item.id)),
  );
  const seen = useRef(new Set(data.chapters.filter((item) => item.story).map((item) => item.id)));
  const root = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const illustration = useRef<HTMLDivElement>(null);
  const storyTrigger = useRef<HTMLButtonElement | null>(null);
  const previousLocation = useRef({ tab, selected });

  useEffect(() => {
    const previous = previousLocation.current;
    previousLocation.current = { tab, selected };
    if (tab !== previous.tab) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (selected && selected !== previous.selected)
      illustration.current?.scrollIntoView({ block: 'start' });
  }, [tab, selected]);

  useEffect(() => {
    if ((requestedTab && !tabs.some(([key]) => key === requestedTab)) || (selected && !chosen)) {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set('tab', tab);
          if (!chosen) next.delete('planet');
          return next;
        },
        { replace: true, preventScrollReset: true },
      );
    }
  }, [requestedTab, selected, chosen, tab, setParams]);

  useLayoutEffect(() => {
    const header = root.current;
    const menu = nav.current;
    if (!header || !menu) return;
    const measure = () => {
      const rect = menu.getBoundingClientRect();
      const fixed = getComputedStyle(menu).position === 'fixed';
      // Reserve the actual obstruction, including Telegram's raised bottom edge.
      // AppShell already provides trailing padding on the document scrollport.
      const host = header.closest('main');
      const existing = host ? parseFloat(getComputedStyle(host).paddingBottom) || 0 : 0;
      const gap = parseFloat(getComputedStyle(header).getPropertyValue('--sm-space')) || 0;
      const viewportBottom = Math.max(window.innerHeight, document.documentElement.clientHeight);
      const obstruction = fixed ? Math.max(0, viewportBottom - rect.top) : 0;
      header.style.setProperty('--sm-menu-height', `${fixed ? rect.height : 0}px`);
      header.style.setProperty(
        '--sm-bottom-clearance',
        `${fixed ? Math.max(0, obstruction + gap - existing) : 0}px`,
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(menu);
    const host = header.closest('main');
    if (host) observer.observe(host);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.visualViewport?.removeEventListener('resize', measure);
    };
  }, [viewport]);

  useEffect(() => {
    for (const item of data.chapters) {
      if (item.unlocked && !visited.current.has(item.id)) {
        visited.current.add(item.id);
        setNewPlanet(item.id);
      }
      if (!item.story || seen.current.has(item.id)) continue;
      seen.current.add(item.id);
      setArrival(item.id);
      setReveal(item.id);
    }
  }, [data.chapters]);
  useEffect(() => {
    if (!reveal) return;
    const timer = window.setTimeout(() => setReveal(''), 1500);
    return () => window.clearTimeout(timer);
  }, [reveal]);
  const currentStory = data.chapters.find((item) => item.id === story?.id && item.story);

  function link(nextTab: typeof tab, options?: { planet?: string; view?: string }) {
    const next = new URLSearchParams();
    next.set('tab', nextTab);
    if (options?.planet) next.set('planet', options.planet);
    if (options?.view) next.set('view', options.view);
    return `${pathname}?${next}`;
  }

  function read(item: SnowChapter, event: MouseEvent<HTMLButtonElement>) {
    if (!item.story) return;
    storyTrigger.current = event.currentTarget;
    setStory(item);
    if (arrival === item.id) setArrival('');
  }

  const chapterLabel = (item: SnowChapter) =>
    item.kind === 'main'
      ? `Глава ${planets.findIndex((planet) => planet.id === item.id) + 1} · ${item.planet}`
      : `Дополнительная глава · ${item.planet}`;
  const freshArrival = data.chapters.find((item) => item.id === arrival && item.story);
  const saved = !!game.saved;
  const best = Math.max(data.best, game.move?.best ?? 0);
  const canStart = canPlay && (saved || game.retry || (best < 30 && game.used < 3));
  const myChapters = data.chapters.filter(
    (item) => item.unlocked && data.personal_chapters[item.id] > 0,
  );
  const latestGift = state.progress.receipts[state.progress.receipts.length - 1];
  const subscriptionLabel =
    state.subscription === 'expired' ? 'Продлить подписку' : 'Оформить подписку';
  const subscriptionAction = preview ? (
    <button type="button" className="se-button" onClick={() => setPreviewOpen(true)}>
      {subscriptionLabel}
    </button>
  ) : (
    <Link className="se-button" to="/subscriptions">
      {subscriptionLabel}
    </Link>
  );
  const route = (
    <ol className="sm-route-list">
      {planets.map((item, i) => (
        <li key={item.id}>
          {item.unlocked ? (
            <Link
              to={link('mosaics', { planet: item.id })}
              aria-current={item.id === chapter?.id ? 'location' : undefined}
            >
              <span className="sm-step">{i + 1}</span>
              <span>
                <strong>{item.planet}</strong>
                <small>
                  {item.story ? 'Глава открыта' : item.id === target?.id ? 'Текущая' : 'Доступна'}
                </small>
              </span>
              <span className="sm-step-mark" aria-hidden="true">
                {item.story ? '✓' : '›'}
              </span>
            </Link>
          ) : (
            <div className="sm-route-locked">
              <span className="sm-step">{i + 1}</span>
              <span>
                <strong>{item.planet}</strong>
                <small>Закрыта</small>
              </span>
            </div>
          )}
        </li>
      ))}
    </ol>
  );

  return (
    <section
      ref={root}
      style={viewport}
      className="snow-page snow-experience snow-village sm-event"
    >
      {preview && (
        <PreviewBar
          state={state}
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          onChange={() => {
            setStory(null);
            setParams(
              (previous) => {
                const next = new URLSearchParams(previous);
                next.delete('planet');
                return next;
              },
              { replace: true, preventScrollReset: true },
            );
          }}
        />
      )}
      <header className="sm-heading">
        <Link
          to={preview ? '/admin/snow-event' : '/'}
          aria-label={preview ? 'Вернуться в админку' : 'Вернуться в кабинет'}
        >
          ←
        </Link>
        <div className="sm-event-title">
          <span className="sm-eyebrow">Путешествие Снежка · семь планет</span>
          <h1>Снежный переполох</h1>
        </div>
      </header>
      <nav ref={nav} className="sm-nav" aria-label="Зимнее событие">
        {tabs.map(([key, label]) => {
          const Icon = tabIcons[key];
          return (
            <Link key={key} to={link(key)} aria-current={tab === key ? 'page' : undefined}>
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
      {stale && (
        <div className="sm-note sm-update" role="status">
          <span>Не удалось обновить данные. Показан сохранённый прогресс.</span>
          <button type="button" className="se-secondary" onClick={() => void refresh()}>
            Повторить
          </button>
        </div>
      )}

      {tab === 'mosaics' && (
        <div className="sm-layout">
          <div className="sm-illustration" ref={illustration}>
            <SnowHeading
              title={chapter?.planet ?? 'Путешествие Снежка'}
              eyebrow={
                chapter?.kind === 'main'
                  ? `Планета ${planets.findIndex((item) => item.id === chapter.id) + 1} из ${planets.length}`
                  : home
                    ? 'Дорога домой'
                    : 'Зимнее путешествие'
              }
            >
              {chapter?.caption ||
                (home
                  ? 'Уголёк найден. Путь домой освещают наши огни.'
                  : 'Поможем Снежку найти Уголька.')}
            </SnowHeading>
            {chapter ? (
              <figure
                className="sm-world-art"
                data-world={chapter.id}
                data-reveal={reveal === chapter.id || undefined}
              >
                <SnowMosaicPicture key={chapter.id} chapter={chapter} preview={preview} />
                <figcaption className="sm-progress">
                  {reveal === chapter.id && (
                    <span className="sm-chapter-magic" role="status">
                      Ещё одна история ожила!
                    </span>
                  )}
                  <div className="sm-journey-progress">
                    <span className="sm-eyebrow">{chapter.planet} · общая мозаика</span>
                    <strong>
                      {chapter.count}
                      <span> / {chapter.total}</span>
                    </strong>
                  </div>
                  <div className="sm-fragment-trail" aria-hidden="true">
                    {Array.from({ length: 12 }, (_, index) => (
                      <span
                        key={index}
                        data-lit={chapter.count / chapter.total >= (index + 1) / 12 || undefined}
                      />
                    ))}
                  </div>
                  <span>
                    {chapter.count === chapter.total
                      ? 'Мозаика собрана'
                      : `До открытия главы — ${chapter.total - chapter.count} ${fragments(chapter.total - chapter.count)}`}
                  </span>
                  <progress
                    className="sr-only"
                    value={chapter.count}
                    max={chapter.total}
                    aria-label={`Мозаика планеты ${chapter.planet}`}
                  />
                </figcaption>
              </figure>
            ) : (
              <p className="sm-note">Первая планета откроется 1 декабря в 00:00 МСК.</p>
            )}
            {chapter && snowRemark(chapter, newPlanet === chapter.id) && (
              <p className="sm-snow-remark">
                <span>Снежок</span> {snowRemark(chapter, newPlanet === chapter.id)}
              </p>
            )}
            {canStart ? (
              <div className="sm-primary">
                <button
                  type="button"
                  className="se-button"
                  onClick={() => {
                    setParams({ tab: 'play' });
                    void game.start();
                  }}
                >
                  {game.retry
                    ? 'Проверить последний ход'
                    : saved
                      ? 'Продолжить игру'
                      : best > 0
                        ? 'Сыграть ещё раз'
                        : 'Играть сегодня'}
                </button>
                <p>
                  {best
                    ? 'Сегодняшний вклад уже учтён. За новый личный рекорд ты получишь разницу в снежинках.'
                    : target && chapter?.id !== target.id
                      ? `Твой сегодняшний вклад откроет фрагмент мозаики «${target.planet}».`
                      : home && !target
                        ? 'Первая партия дня пополнит общий резерв. За игру можно заработать 10–30 снежинок.'
                        : 'Первая завершённая игра дня откроет фрагмент. Собирай снежинки для обмена на дни VPN или трафик.'}
                </p>
              </div>
            ) : !subscribed && ['active', 'shop_only'].includes(state.phase) ? (
              <div className="sm-primary">
                {subscriptionAction}
                <p>
                  {state.subscription === 'expired'
                    ? 'Твой прогресс сохранён. Подписка откроет доступ к участию.'
                    : 'Истории доступны всем. Для участия нужна подписка.'}
                </p>
              </div>
            ) : state.phase === 'active' || state.phase === 'shop_only' ? (
              <Link className="se-button" to={link('gifts')}>
                Посмотреть подарки
              </Link>
            ) : null}
            {chapter?.story && (
              <article className="sm-story-card">
                <div>
                  <span className="sm-eyebrow">{chapterLabel(chapter)}</span>
                  <h3>{chapter.title}</h3>
                </div>
                <button
                  type="button"
                  className="se-secondary"
                  onClick={(event) => read(chapter, event)}
                >
                  Читать главу
                </button>
              </article>
            )}
            {freshArrival && freshArrival.id !== chapter?.id && (
              <div
                className="sm-arrival"
                role="status"
                data-reveal={reveal === freshArrival.id || undefined}
              >
                <Link to={link('mosaics', { planet: freshArrival.id })}>
                  {reveal === freshArrival.id ? 'Ещё одна история ожила!' : 'Открылась глава'} ·{' '}
                  {freshArrival.planet} →
                </Link>
              </div>
            )}
            {home && (
              <section className="sm-home-lights">
                <h3>Огни дороги домой</h3>
                <p>
                  Зажгли огней: <strong>{data.home_lights}</strong>. Каждый следующий огонь — пять
                  общих вкладов после финала.
                </p>
                <div aria-hidden="true">
                  {Array.from({ length: Math.min(24, data.home_lights) }, (_, i) => (
                    <span key={i}>✦</span>
                  ))}
                </div>
                {data.epilogue && (
                  <p>С Новым годом! Пусть надёжные маршруты всегда приводят туда, где тебя ждут.</p>
                )}
              </section>
            )}
          </div>

          <aside className="sm-route" aria-label="Маршрут семи планет">
            <header className="sm-route-head">
              <h3>Путь Снежка</h3>
              <small>
                Открыто {completed.length} из {planets.length}
              </small>
            </header>
            <div className="sm-route-sky">
              <SnowConstellation planets={planets} target={target?.id} />
              <SnowTracks />
            </div>
            <div>
              {route}
              {bonuses.length > 0 && (
                <details className="sm-rules">
                  <summary>Дополнительные истории</summary>
                  <ul>
                    {bonuses.map((item) => (
                      <li key={item.id}>
                        <Link to={link('mosaics', { planet: item.id })}>{item.title}</Link>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </aside>
          <details className="sm-prologue sm-rules">
            <summary>Как началось путешествие</summary>
            <p>
              В конце ноября Уголёк полетел помочь далёкой планете и обещал вернуться к празднику.
              Но после космической бури связь оборвалась. «Снежок, если задержусь, не переживай. Я
              обязательно вернусь. Ты только…» — и тишина.
            </p>
            <p>
              Дома остались наряженная ёлка, две чашки какао и подарок для друга. Снежок сел в
              маленький корабль XSG VPN и отправился на поиски. Поможем ему восстановить сигналы и
              собрать семь глав этой истории. Расстояние не имеет значения, когда тебя ждут.
            </p>
          </details>
        </div>
      )}
      {tab === 'play' && (
        <SnowPairs
          game={game}
          data={data}
          unavailable={unavailable}
          mosaicUrl={(planet) => link('mosaics', { planet })}
          giftsUrl={link('gifts')}
        />
      )}
      {tab === 'gifts' && (
        <>
          {!subscribed && ['active', 'shop_only'].includes(state.phase) && (
            <div className="sm-note sm-update">
              <p>Для обмена снежинок нужна активная подписка.</p>
              {subscriptionAction}
            </div>
          )}
          <SnowWorldRewards
            state={state}
            preview={preview}
            refresh={() => void refresh()}
            view={view}
            changeView={(next) =>
              setParams(next === 'shop' ? { tab: 'gifts' } : { tab: 'gifts', view: next })
            }
          />
        </>
      )}
      {tab === 'mine' && (
        <section className="sm-timeline">
          <header className="sm-journal-intro">
            <SnowHeading title="Мой путь" eyebrow="Дневник путешественника">
              {data.personal_contributions
                ? 'Каждая первая победа дня помогает Снежку двигаться дальше.'
                : canPlay
                  ? 'Найди шесть пар в первой игре. Твоя победа поможет Снежку в путешествии.'
                  : 'Здесь сохраняется твой вклад в путешествие Снежка.'}
            </SnowHeading>
            <dl className="sm-log-totals">
              <div>
                <dt>Дней с победой</dt>
                <dd>{data.personal_days.filter((day) => day.best > 0).length}</dd>
              </div>
              <div>
                <dt>Твоих фрагментов</dt>
                <dd>{data.personal_contributions - data.personal_reserve}</dd>
              </div>
              <div>
                <dt>Заработано в игре</dt>
                <dd>{data.personal_earned} ❄</dd>
              </div>
            </dl>
            {canPlay && (saved || !data.personal_days.length) && (
              <Link className="se-secondary" to={link('play')}>
                {saved ? 'К сохранённой партии' : 'К первой игре'}
              </Link>
            )}
          </header>
          {myChapters.length > 0 && (
            <section className="sm-log-section">
              <h3>Твои фрагменты в мозаиках</h3>
              <ul className="sm-my-chapters">
                {myChapters.map((item) => (
                  <li key={item.id}>
                    <Link to={link('mosaics', { planet: item.id })}>
                      {item.planet}
                      <span>
                        {data.personal_chapters[item.id]}{' '}
                        {fragments(data.personal_chapters[item.id])} ›
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {data.personal_reserve > 0 && (
            <p>Твой вклад в резерв дороги домой: {data.personal_reserve}.</p>
          )}
          {data.personal_days.length > 0 && (
            <details className="sm-rules">
              <summary>Дневник игр</summary>
              <ul className="sm-log-days">
                {data.personal_days
                  .slice()
                  .reverse()
                  .map((day) => (
                    <li key={day.date}>
                      <time dateTime={day.date}>
                        {new Date(day.date).toLocaleDateString('ru-RU', {
                          day: 'numeric',
                          month: 'long',
                          timeZone: 'UTC',
                        })}
                      </time>
                      <span>
                        {day.best > 0
                          ? `Лучший результат: ${day.best} ❄`
                          : day.attempts
                            ? 'Без победы'
                            : 'Без ходов'}
                        <small>
                          {day.attempts} {nounFor(day.attempts, 'попытка', 'попытки', 'попыток')}
                          {day.date === state.today && saved && ' · Партия сохранена'}
                        </small>
                      </span>
                    </li>
                  ))}
              </ul>
            </details>
          )}
          <section className="sm-log-section">
            <h3>Мои подарки</h3>
            <p>
              {latestGift
                ? `${latestGift.status === 'sync_pending' ? 'Доставляем' : 'Последний подарок'}: ${giftNames[latestGift.reward_id] || latestGift.name}.`
                : 'Пока здесь пусто. В лавке можно посмотреть награды за участие.'}
            </p>
            <Link
              className="se-secondary"
              to={link('gifts', latestGift ? { view: 'received' } : undefined)}
            >
              {latestGift ? 'История подарков' : 'В лавку подарков'}
            </Link>
          </section>
        </section>
      )}

      <Dialog.Root
        open={!!currentStory && tab === 'mosaics' && !previewOpen}
        onOpenChange={(value) => {
          if (!value) setStory(null);
        }}
      >
        {currentStory?.story && (
          <SnowDialog
            title={currentStory.title}
            eyebrow={chapterLabel(currentStory)}
            reader
            returnTo={() =>
              storyTrigger.current?.isConnected
                ? storyTrigger.current
                : (nav.current?.querySelector<HTMLElement>('[aria-current="page"]') ?? null)
            }
          >
            <article className="sm-story-text">
              {currentStory.caption && <p className="sm-story-caption">{currentStory.caption}</p>}
              {currentStory.story
                .trim()
                .split(/\n\s*\n/)
                .map((paragraph, index, all) => (
                  <p key={index} className={index === all.length - 2 ? 'sm-story-turn' : undefined}>
                    {paragraph}
                  </p>
                ))}
            </article>
            <Dialog.Close className="se-secondary">Вернуться к мозаике</Dialog.Close>
          </SnowDialog>
        )}
      </Dialog.Root>
    </section>
  );
}
