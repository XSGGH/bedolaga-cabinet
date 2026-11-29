import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import type { SnowChapter } from '@/api/snowEvent';
import { SnowDialog } from './SnowEventUI';

const tracks = [
  'Кажется, здесь недавно проходил Уголёк…',
  'Снежок принюхался. Пахнет приключениями. И немного мандаринами.',
  'Кто-то оставил здесь след. Интересно, куда он ведёт?',
  'На краю следа блестит снежинка. Снежок бережно обходит её.',
  '«Лапы мёрзнут, а любопытство — нет», — подумал Снежок.',
  'След совсем маленький. А вопросов у Снежка уже целый корабль.',
  '«Уголёк бы сказал: сначала какао, потом загадки».',
  'Ветер стёр половину следа. Но Снежок всё равно улыбнулся.',
  '«Интересно, у звёзд тоже бывают любимые подоконники?»',
  'Кто-то прошёл очень тихо. Почти как кот к праздничному столу.',
  'Снежок поправил шарф. Маленький след — хороший повод идти дальше.',
  '«Надеюсь, друг тоже смотрит сейчас на звёзды».',
];

export function SnowTracks() {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <button
        ref={trigger}
        type="button"
        className="sm-track"
        aria-label="Рассмотреть кошачий след"
        onClick={() => {
          setIndex((previous) => (previous + 1) % tracks.length);
          setOpen(true);
        }}
      >
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <ellipse cx="8" cy="11" rx="3" ry="4" transform="rotate(-24 8 11)" />
          <ellipse cx="15" cy="7" rx="3" ry="4" />
          <ellipse cx="23" cy="10" rx="3" ry="4" transform="rotate(24 23 10)" />
          <path d="M8 23c0-4 5-10 8-10s8 6 8 10c0 6-5 3-8 3s-8 3-8-3Z" />
        </svg>
      </button>
      {open && (
        <SnowDialog title="След среди звёзд" returnTo={() => trigger.current}>
          <Dialog.Description className="sm-secret-line">
            {tracks[Math.max(0, index)]}
          </Dialog.Description>
          <Dialog.Close className="se-secondary">Идём дальше</Dialog.Close>
        </SnowDialog>
      )}
    </Dialog.Root>
  );
}

const points = [
  [12, 25],
  [44, 13],
  [76, 29],
  [109, 10],
  [140, 24],
  [174, 12],
  [207, 25],
];
export function SnowConstellation({
  planets,
  target,
}: {
  planets: SnowChapter[];
  target?: string;
}) {
  return (
    <svg
      className="sm-constellation"
      viewBox="0 0 220 40"
      role="img"
      aria-label="Созвездие маршрута семи планет"
    >
      <path d="M12 25 44 13 76 29 109 10 140 24 174 12 207 25" className="sm-star-line" />
      {planets.slice(0, 7).map((planet, index) => {
        const [x, y] = points[index];
        const status = planet.story
          ? 'complete'
          : planet.id === target && planet.unlocked
            ? 'current'
            : 'future';
        return (
          <g key={planet.id} data-star={status}>
            <title>
              {planet.planet} ·{' '}
              {status === 'complete'
                ? 'глава открыта'
                : status === 'current'
                  ? 'текущая планета'
                  : 'впереди'}
            </title>
            <path
              d={`M${x} ${y - 4}l1.2 2.8L${x + 4} ${y}l-2.8 1.2L${x} ${y + 4}l-1.2-2.8L${x - 4} ${y}l2.8-1.2Z`}
            />
            {status === 'current' && <circle cx={x} cy={y} r="7" />}
          </g>
        );
      })}
    </svg>
  );
}

export function snowRemark(chapter: SnowChapter, newlyOpened: boolean) {
  if (newlyOpened && !chapter.story) return '«Ого… Новый мир! Посмотрим, какие следы он хранит?»';
  if (chapter.story) return '«Мы справились! Давай узнаем, что произошло дальше».';
  const left = chapter.total - chapter.count;
  if (left > 0 && left <= 3) return '«Ещё чуть-чуть! Кажется, мы совсем близко!»';
  return '';
}
