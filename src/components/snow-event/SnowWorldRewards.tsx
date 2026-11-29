import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { LuSnowflake as Snowflake, LuSparkles as Sparkles, LuGift as Gift } from 'react-icons/lu';
import { snowApi, snowError, type SnowReward, type SnowState } from '@/api/snowEvent';
import { hasSubscription } from './snowPresentation';
import { giftNames } from './snowGiftNames';
import { SnowDialog, SnowHeading } from './SnowEventUI';
import { gameDays, nounFor } from './snowGrammar';

type GiftView = 'shop' | 'personal' | 'received';

function optionsFor(reward: SnowReward, sub: SnowState['subscriptions'][number] | undefined) {
  return sub
    ? (reward.options ?? []).filter((option) =>
        option.kind === 'hours' ? !sub.daily : sub.traffic,
      )
    : [];
}

const giftArtByCost: Record<number, number> = {
  20: 0,
  35: 1,
  45: 2,
  80: 3,
  115: 4,
  190: 5,
  275: 6,
  490: 7,
  720: 8,
};
// Visible artwork bounds in the 1254px atlas, including a soft-edge margin.
const giftFrames = [
  [62, 51, 304, 333],
  [426, 22, 397, 379],
  [898, 11, 272, 397],
  [37, 425, 321, 371],
  [465, 432, 316, 366],
  [840, 449, 389, 322],
  [37, 824, 367, 401],
  [459, 811, 294, 405],
  [810, 806, 429, 415],
];
function GiftVisual({
  rewardId,
  cost,
  variant = 0,
  className = '',
}: {
  rewardId?: string;
  cost?: number;
  variant?: number;
  className?: string;
}) {
  const index =
    (cost === undefined ? undefined : giftArtByCost[cost]) ??
    (rewardId ? [...rewardId].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 9 : variant) % 9;
  const [x, y, width, height] = giftFrames[index];
  const size = Math.max(width, height);
  return (
    <span aria-hidden="true" className={`sv4-gift-emblem sm-gift-art ${className}`}>
      <span
        style={{
          width: `${(100 * width) / size}%`,
          height: `${(100 * height) / size}%`,
          backgroundSize: `${125400 / width}% ${125400 / height}%`,
          backgroundPosition: `${(100 * x) / (1254 - width)}% ${(100 * y) / (1254 - height)}%`,
        }}
      />
    </span>
  );
}

function eligible(state: SnowState, reward: SnowReward) {
  return state.subscriptions.some((sub) =>
    reward.options?.some((o) => (o.kind === 'hours' ? !sub.daily : sub.traffic)),
  );
}

function availability(state: SnowState, reward: SnowReward, status: ReturnType<typeof giftState>) {
  switch (status) {
    case 'available':
      return '';
    case 'delivery':
      return 'Оформлен · доставляем';
    case 'owned':
      return 'Получен';
    case 'closed':
      return state.phase === 'finished' ? 'Обмен завершён' : 'Обмен откроется 1 декабря';
    case 'subscription':
      return 'Нужна активная подписка';
    case 'personal':
      return `Цель: ${gameDays(reward.threshold ?? 0)} с победой`;
    case 'community':
      return (state.world?.total ?? 0) < (reward.threshold ?? 0)
        ? `Общая цель: ${reward.threshold} ❄`
        : 'Нужно заработать 100 личных снежинок';
    case 'ineligible':
      return 'Нет подходящей подписки';
    case 'insufficient': {
      const missing = reward.cost - state.progress.balance;
      return `Не хватает ${missing} ${nounFor(missing, 'снежинки', 'снежинок', 'снежинок')}`;
    }
  }
}
export function giftState(state: SnowState, reward: SnowReward) {
  const receipt = state.progress.receipts.find((r) => r.reward_id === reward.id);
  if (receipt) return receipt.status === 'sync_pending' ? 'delivery' : 'owned';
  if (state.phase === 'upcoming' || state.phase === 'finished') return 'closed';
  if (!hasSubscription(state)) return 'subscription';
  if (reward.id.startsWith('days_') && (state.completed_days || 0) < (reward.threshold || 0))
    return 'personal';
  if (
    reward.id.startsWith('community_') &&
    ((state.world?.total || 0) < (reward.threshold || 0) || state.progress.earned < 100)
  )
    return 'community';
  if (reward.options?.length && !eligible(state, reward)) return 'ineligible';
  return state.progress.balance < reward.cost ? 'insufficient' : 'available';
}

export default function SnowWorldRewards({
  state,
  preview,
  refresh,
  view: tab,
  changeView,
}: {
  state: SnowState;
  preview?: string;
  refresh: () => void;
  view: GiftView;
  changeView: (view: GiftView) => void;
}) {
  const giftTrigger = useRef<HTMLButtonElement | null>(null);
  const [selected, setSelected] = useState<SnowReward | null>(null);
  const [opened, setOpened] = useState<{
    reward: SnowReward;
    option?: string;
    pending: boolean;
  } | null>(null);
  const rewards = tab === 'shop' ? state.rewards : (state.personal_rewards ?? []);
  const tabs = [
    ['shop', 'За снежинки'],
    ['personal', 'За приключения'],
    ['received', 'Полученные'],
  ] as const;
  return (
    <section className="se-panel sw-gift-shop" aria-labelledby="sw-gifts-title">
      <div className="sm-shop-heading">
        <SnowHeading id="sw-gifts-title" title="Подарки">
          Дни подписки и трафик за снежинки из игры.
        </SnowHeading>
        <p className="sm-wallet">
          В кошельке <strong>{state.progress.balance} ❄</strong>
        </p>
      </div>
      {state.phase === 'shop_only' && <p>Обмен открыт до 8 января, 00:00 МСК.</p>}
      {state.phase === 'finished' && <p>Обмен завершён. Полученные подарки сохранены.</p>}
      <nav className="sw-tabs sv3-gift-tabs" aria-label="Подарки события">
        {tabs.map(([key, name]) => (
          <button
            type="button"
            key={key}
            aria-pressed={tab === key}
            onClick={() => changeView(key)}
          >
            {key === 'shop' ? (
              <Snowflake aria-hidden="true" />
            ) : key === 'personal' ? (
              <Sparkles aria-hidden="true" />
            ) : (
              <Gift aria-hidden="true" />
            )}
            <span>{name}</span>
          </button>
        ))}
      </nav>
      {tab === 'received' ? (
        <div className="sv3-receipts">
          {state.progress.receipts.length ? (
            state.progress.receipts
              .slice()
              .reverse()
              .map((receipt) => (
                <article key={receipt.id}>
                  <GiftVisual rewardId={receipt.reward_id} cost={receipt.cost} />
                  <div>
                    <h3>{giftNames[receipt.reward_id] || receipt.name}</h3>
                    <p>
                      {new Date(receipt.at).toLocaleString('ru-RU', {
                        timeZone: 'Europe/Moscow',
                        day: 'numeric',
                        month: 'long',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}{' '}
                      МСК
                    </p>
                    <small>
                      {receipt.status === 'sync_pending'
                        ? 'Подарок оформлен · доставляем'
                        : receipt.after_end
                          ? `Новый срок: ${new Date(receipt.after_end).toLocaleDateString('ru-RU', { timeZone: 'Europe/Moscow' })}`
                          : 'Подарок получен'}
                    </small>
                    {receipt.option && <p>{receipt.option.name}</p>}
                    {!!receipt.snow && <p>+{receipt.snow} ❄ в кошелёк</p>}
                  </div>
                  <strong>{receipt.cost ? `${receipt.cost} ❄` : 'Подарок'}</strong>
                </article>
              ))
          ) : (
            <div className="sv3-empty-gifts">
              <GiftVisual />
              <h3>Первый сюрприз ещё впереди</h3>
              <p>Здесь кот сохранит всё, что ты получил в лавке.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="sm-catalog">
          {!rewards.length && <p>В этой категории пока нет подарков.</p>}
          {rewards.map((reward) => {
            const status = giftState(state, reward);
            const name = giftNames[reward.id] || reward.name;
            const suitableOptions = (reward.options ?? []).filter((option) =>
              state.subscriptions.some((sub) => optionsFor(reward, sub).includes(option)),
            );
            const options = suitableOptions.length ? suitableOptions : (reward.options ?? []);
            const hasReceipt = status === 'owned' || status === 'delivery';
            return (
              <article className="sm-gift-row" key={reward.id} data-reward={reward.id}>
                <GiftVisual rewardId={reward.id} cost={reward.cost} />
                <div>
                  <h3>{name}</h3>
                  <p>
                    {options.length > 1 && 'На выбор: '}
                    {options.map((o) => o.name).join(' или ')}
                    {reward.snow ? `${options.length ? ' + ' : ''}${reward.snow} снежинок` : ''}
                    {!options.length && !reward.snow && reward.description}
                  </p>
                  {status !== 'available' && <small>{availability(state, reward, status)}</small>}
                </div>
                <div className="sm-gift-action">
                  <strong>{reward.cost ? `${reward.cost} ❄` : 'Без обмена'}</strong>
                  {!hasReceipt && (
                    <button
                      type="button"
                      className={status === 'available' ? 'se-button' : 'se-secondary'}
                      onClick={(event) => {
                        giftTrigger.current = event.currentTarget;
                        setSelected({ ...reward, name });
                      }}
                    >
                      {status === 'available' ? 'Получить подарок' : 'Подробнее'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {selected && (
        <GiftDialog
          key={selected.id}
          reward={selected}
          state={state}
          preview={preview}
          onClose={() => setSelected(null)}
          returnTo={() => giftTrigger.current}
          onError={refresh}
          onSuccess={(receipt) => {
            setOpened({
              reward: selected,
              option: receipt.option?.name,
              pending: receipt.status === 'sync_pending',
            });
            refresh();
          }}
        />
      )}
      <Dialog.Root
        open={!!opened}
        onOpenChange={(value) => {
          if (!value) setOpened(null);
        }}
      >
        <SnowDialog
          title={opened?.pending ? 'Подарок оформлен' : 'Подарок получен'}
          className="sv3-gift-unboxing"
          returnTo={() => giftTrigger.current}
        >
          <Dialog.Description>
            {opened?.pending
              ? 'Статус доставки появится в «Полученных».'
              : 'Подробности сохранены в «Полученных».'}
          </Dialog.Description>
          <div className="sv4-unbox-art">
            <GiftVisual rewardId={opened?.reward.id} cost={opened?.reward.cost} />
          </div>
          <h3>{opened?.reward.name}</h3>
          {opened?.option && <p className="sv3-unbox-reward">{opened.option}</p>}
          <button
            type="button"
            className="se-button"
            onClick={() => {
              setOpened(null);
              changeView('received');
            }}
          >
            Посмотреть полученные
          </button>
        </SnowDialog>
      </Dialog.Root>
    </section>
  );
}

function GiftDialog({
  reward,
  state,
  preview,
  onClose,
  onError,
  returnTo,
  onSuccess,
}: {
  reward: SnowReward;
  state: SnowState;
  preview?: string;
  onClose: () => void;
  onError: () => void;
  returnTo: () => HTMLElement | null;
  onSuccess: (receipt: SnowState['progress']['receipts'][number]) => void;
}) {
  const suitable = state.subscriptions.filter((sub) =>
    reward.options?.some((o) => (o.kind === 'hours' ? !sub.daily : sub.traffic)),
  );
  const [selectedId, setSubscriptionId] = useState(suitable[0]?.id ?? 0);
  const sub = suitable.find((s) => s.id === selectedId) ?? suitable[0];
  const subscriptionId = sub?.id ?? 0;
  const available = optionsFor(reward, sub);
  const [preferredOption, setOption] = useState<string>(
    available.find((o) => o.kind === 'hours')?.kind || available[0]?.kind || '',
  );
  const option =
    available.find((item) => item.kind === preferredOption)?.kind ?? available[0]?.kind ?? '';
  const status = giftState(state, reward);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const requestId = useRef(crypto.randomUUID());
  const valid = !reward.options?.length || available.some((o) => o.kind === option);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <SnowDialog className="sw-gift-dialog" title={reward.name} busy={busy} returnTo={returnTo}>
        <GiftVisual rewardId={reward.id} cost={reward.cost} className="sv4-gift-dialog-art" />
        <Dialog.Description>
          {reward.description.replace(/Один (подарок|вариант) на выбор\.?/gi, '').trim()}
        </Dialog.Description>
        {suitable.length === 1 && (
          <p>
            Подписка: <strong>{sub?.name}</strong>
          </p>
        )}
        {suitable.length > 1 && (
          <label className="snow-field">
            К какой подписке добавить
            <select
              value={subscriptionId}
              disabled={busy}
              onChange={(e) => {
                setSubscriptionId(Number(e.target.value));
                const next = optionsFor(
                  reward,
                  suitable.find((item) => item.id === Number(e.target.value)),
                );
                setOption(
                  next.some((item) => item.kind === option) ? option : (next[0]?.kind ?? ''),
                );
              }}
            >
              {suitable.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {!!reward.options?.length && (
          <>
            {available.length === 1 ? (
              <p className="sw-gift-choice">
                Для этой подписки: <strong>{available[0].name}</strong>
              </p>
            ) : (
              available.length > 1 && (
                <fieldset className="sw-gift-choice">
                  <legend>Выбери подарок</legend>
                  {available.map((o) => (
                    <label key={o.kind}>
                      <input
                        type="radio"
                        name="snow-gift-option"
                        value={o.kind}
                        checked={option === o.kind}
                        disabled={busy}
                        onChange={() => setOption(o.kind)}
                      />
                      <span>{o.name}</span>
                    </label>
                  ))}
                </fieldset>
              )
            )}
          </>
        )}
        {option === 'traffic' && (
          <p className="sw-traffic-policy">
            Трафик действует 30 дней. При смене тарифа неиспользованный остаток сгорит.
          </p>
        )}
        {option === 'hours' && <p>Время прибавится к сроку подписки. Деньги не спишутся.</p>}
        {!!reward.snow && (
          <p>Ещё +{reward.snow} снежинок в кошелёк. Общая цель от этого бонуса не увеличится.</p>
        )}
        <p className="snow-purchase-total">
          <span>Спишем снежинок</span>
          <strong>{reward.cost} ❄</strong>
        </p>
        {status !== 'available' && (
          <p className="sw-fine-print">{availability(state, reward, status)}</p>
        )}
        {error && (
          <p role="alert" className="snow-error">
            {error}
          </p>
        )}
        <button
          type="button"
          className="se-button"
          disabled={busy || !valid || status !== 'available'}
          onClick={async () => {
            if (lock.current || !valid || status !== 'available') return;
            lock.current = true;
            setBusy(true);
            setError('');
            try {
              const receipt = await snowApi.action<SnowState['progress']['receipts'][number]>(
                'claim',
                {
                  reward_id: reward.id,
                  request_id: requestId.current,
                  subscription_id: subscriptionId,
                  option,
                  ...(preview ? { preview_revision: state.preview_revision ?? '' } : {}),
                },
                preview,
              );
              onSuccess(receipt);
              onClose();
            } catch (e) {
              setError(snowError(e));
              onError();
            } finally {
              lock.current = false;
              setBusy(false);
            }
          }}
        >
          {busy ? 'Выдаём подарок…' : 'Подтвердить получение'}
        </button>
        <button type="button" className="sw-small-button" disabled={busy} onClick={onClose}>
          Отмена
        </button>
      </SnowDialog>
    </Dialog.Root>
  );
}
