import { useRef, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useSnowViewport } from './useSnowViewport';

export function SnowHeading({
  title,
  eyebrow,
  children,
  id,
}: {
  title: string;
  eyebrow?: string;
  children?: ReactNode;
  id?: string;
}) {
  return (
    <header className="sm-section-title">
      {eyebrow && <span className="sm-eyebrow">{eyebrow}</span>}
      <h2 id={id}>{title}</h2>
      {children && <p>{children}</p>}
    </header>
  );
}

// Radix owns focus trapping, dismissal and the page scroll lock. Only the body scrolls.
export function SnowDialog({
  title,
  eyebrow,
  children,
  reader,
  busy,
  className = '',
  returnTo,
}: {
  title: string;
  eyebrow?: string;
  children: ReactNode;
  reader?: boolean;
  busy?: boolean;
  className?: string;
  returnTo?: () => HTMLElement | null;
}) {
  const opener = useRef<HTMLElement | null>(null);
  const viewport = useSnowViewport();
  const heading = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog.Portal>
      <Dialog.Overlay className="snow-event-overlay" />
      <Dialog.Content
        className={`snow-dialog snow-event-dialog sm-dialog ${className}`}
        data-reader={reader || undefined}
        style={viewport}
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          opener.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
          event.preventDefault();
          heading.current?.focus({ preventScroll: true });
        }}
        onCloseAutoFocus={(event) => {
          const target = returnTo?.() ?? opener.current;
          if (target?.isConnected && target !== document.body) {
            event.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
        onPointerDownOutside={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <header className="sm-dialog-head">
          <div>
            {eyebrow && <span className="sm-eyebrow">{eyebrow}</span>}
            <Dialog.Title ref={heading} tabIndex={-1}>
              {title}
            </Dialog.Title>
          </div>
          <Dialog.Close disabled={busy} className="sm-close" aria-label="Закрыть окно">
            ×
          </Dialog.Close>
        </header>
        <div className="sm-dialog-scroll">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
