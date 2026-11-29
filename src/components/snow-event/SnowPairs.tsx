import { SnowHeading } from './SnowEventUI';
import { nounFor } from './snowGrammar';
import { Link } from 'react-router';
import type { MosaicState } from '@/api/snowEvent';
import type { useSnowPairs } from './useSnowPairs';

const cards: Record<string, [string, string]> = {
  scarf: ['🧣', 'Шарф'],
  mitten: ['🧤', 'Варежка'],
  ornament: ['🔴', 'Ёлочная игрушка'],
  snowflake: ['❄️', 'Снежинка'],
  cocoa: ['☕', 'Какао'],
  star: ['⭐', 'Звезда'],
};

export default function SnowPairs({
  game,
  data,
  unavailable,
  mosaicUrl,
  giftsUrl,
}: {
  game: ReturnType<typeof useSnowPairs>;
  data: MosaicState;
  unavailable: string;
  mosaicUrl: (id?: string) => string;
  giftsUrl: string;
}) {
  const { attempt, saved, elapsed, busy, retry, move } = game;
  const playing = attempt && !attempt.finished && ['ready', 'active'].includes(attempt.status);
  const used = game.used;
  const status = attempt?.status ?? data.attempt_end;
  const remaining = Math.max(0, 180 - Math.floor(elapsed));
  const clock = [Math.floor(remaining / 60), remaining % 60]
    .map((value) => String(value).padStart(2, '0'))
    .join(':');
  const result = move && status === 'completed' && !saved ? move : null;
  const destination = result?.destination;
  const chapter = destination?.mosaic_id
    ? data.chapters.find((item) => item.id === destination.mosaic_id && item.unlocked)
    : undefined;
  return (
    <div className="sm-play">
      <SnowHeading title="Найди пару">
        {playing
          ? 'Открывай по две карточки и запоминай рисунки.'
          : 'Собери шесть пар зимних находок, чтобы помочь Снежку.'}
      </SnowHeading>
      <div className="sm-game-stats">
        <span>
          Новых попыток сегодня: <strong>{Math.max(0, 3 - used)}</strong>
        </span>
        <span>
          Лучший результат сегодня: <strong>{Math.max(data.best, move?.best ?? 0)} ❄</strong>
        </span>
      </div>
      {unavailable ? (
        <p className="sm-note">{unavailable}</p>
      ) : playing ? (
        <>
          <dl className="sm-round">
            <div>
              <dt>Осталось</dt>
              <dd role="timer" aria-live="off">
                {clock}
              </dd>
            </div>
            <div>
              <dt>Пары</dt>
              <dd>{attempt.matched.length / 2} / 6</dd>
            </div>
            <div>
              <dt>Ошибки</dt>
              <dd>{attempt.errors}</dd>
            </div>
          </dl>
          <div className="sm-board" aria-busy={busy}>
            {attempt.cards.map((card, i) => {
              const value = card ?? game.mismatch?.[i];
              const symbol = value ? cards[value] : undefined;
              const matched = attempt.matched.includes(i);
              const wrong = !!game.mismatch?.[i];
              return (
                <button
                  type="button"
                  key={i}
                  className={symbol ? 'sm-card sm-card-open' : 'sm-card'}
                  data-matched={matched || undefined}
                  data-wrong={wrong || undefined}
                  aria-disabled={!!(busy || retry || symbol || game.mismatch)}
                  aria-label={
                    symbol
                      ? `Карточка ${i + 1}, ${symbol[1]}${matched ? ', пара найдена' : wrong ? ', разные рисунки' : ', открыта'}`
                      : `Открыть карточку ${i + 1}`
                  }
                  onClick={() => {
                    if (!symbol && !busy && !retry && !game.mismatch) void game.flip(i);
                  }}
                >
                  {symbol ? (
                    <span className="sm-card-face" aria-hidden="true">
                      {symbol[0]}
                    </span>
                  ) : (
                    <span className="sm-card-back" aria-hidden="true">
                      ❄
                    </span>
                  )}
                  {matched && <small aria-hidden="true">✓</small>}
                </button>
              );
            })}
          </div>
          <button type="button" className="se-secondary" onClick={game.pause}>
            Сохранить и выйти на паузу
          </button>
        </>
      ) : (
        <>
          {status === 'timeout' && (
            <p className="sm-note" role="status">
              Активное время попытки закончилось.
            </p>
          )}
          {result && (
            <section className="sm-result" role="status">
              <p className="sm-snow-remark">
                <span>Снежок</span> «Спасибо! С тобой идти по звёздам гораздо веселее».
              </p>
              <span className="sm-eyebrow">Все шесть пар собраны</span>
              <strong>
                {result.earned
                  ? `+${result.earned} ${nounFor(result.earned, 'снежинка', 'снежинки', 'снежинок')}`
                  : `Рекорд дня: ${result.best} ❄`}
              </strong>
              <p>
                {destination?.kind === 'reserve'
                  ? 'Снежку будет светлее по пути домой. Твой вклад пополнил общий резерв.'
                  : destination
                    ? `Снежок нашёл ещё один фрагмент ${chapter ? `мозаики «${chapter.planet}»` : destination.kind === 'bonus' ? 'бонусной мозаики' : 'общей мозаики'} благодаря тебе.`
                    : 'Сегодня ты уже помог Снежку. Твой первый вклад за день сохранён.'}
              </p>
              {!result.earned && (
                <p>
                  Сегодняшний лучший результат сохранён. Дополнительных снежинок за эту партию нет.
                </p>
              )}
              <Link className="se-button" to={destination ? mosaicUrl(chapter?.id) : giftsUrl}>
                {destination ? 'К общему путешествию' : 'Посмотреть подарки'}
              </Link>
            </section>
          )}
          <button
            type="button"
            className={result ? 'se-secondary' : 'se-button'}
            disabled={busy || (!saved && !retry && used >= 3)}
            onClick={() => void game.start()}
          >
            {busy
              ? 'Загружаем партию…'
              : retry
                ? 'Проверить результат'
                : saved
                  ? 'Продолжить игру'
                  : used >= 3
                    ? 'Попытки закончились'
                    : data.best > 0
                      ? 'Сыграть ещё'
                      : 'Играть сегодня'}
          </button>
        </>
      )}
      {game.error && (
        <p role="alert" className="snow-error">
          {game.error}
        </p>
      )}
      {retry && playing && (
        <button
          type="button"
          className="se-secondary"
          disabled={busy}
          onClick={() => void game.flip()}
        >
          Повторить ход
        </button>
      )}
      <details className="sm-rules">
        <summary>Правила и награды</summary>
        <p>
          Открой шесть пар за 180 секунд активной игры. Попытка начинается с первого хода. В день по
          Москве доступны три попытки.
        </p>
        <p>
          До 40 секунд и двух ошибок — 30 снежинок. До 75 секунд и шести ошибок — 20. Остальные
          завершённые партии — 10.
        </p>
        <p>
          При улучшении начисляем разницу. Первая завершённая партия за день добавляет один общий
          вклад.
        </p>
      </details>
    </div>
  );
}
