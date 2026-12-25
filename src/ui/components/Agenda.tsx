/** The items that wait for a board, in the order in which it takes them; the Chair can change it. */
import { useLayoutEffect, useRef, useState } from 'react';
import type { Id } from '../../engine/types';
import type { MotionView } from '../../engine/viewTypes';
import { fmtDate, fmtNumber } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { useStore } from '../store';
import './chairDesk.css';

const t = it.chair.agenda;

/** The open items of one board, among the votes of a view. */
export const boardItems = (motions: MotionView[], companyId: Id): MotionView[] =>
  motions.filter((m) => m.companyId === companyId && m.body === 'board' && m.status === 'open');

/** The order counts only among what is decided on the same day. */
const sameMeeting = (a: MotionView, b: MotionView | undefined) =>
  b !== undefined && a.votingFromIso === b.votingFromIso && a.deadlineIso === b.deadlineIso;

/** Whether there is any order to choose. */
export const canOrder = (items: MotionView[]): boolean => items.some((m, i) => sameMeeting(m, items[i + 1]));

type Way = -1 | 1;
const WAYS: { by: Way; label: string; path: string }[] = [
  { by: -1, label: t.up, path: 'M2 8l4-4 4 4' },
  { by: 1, label: t.down, path: 'M2 4l4 4 4-4' },
];

export function Agenda({ companyId, items }: { companyId: Id; items: MotionView[] }) {
  const run = useStore((s) => s.run);
  const [said, setSaid] = useState<{ text: string; isError: boolean } | null>(null);
  const sending = useRef(false);
  /** The button just pressed: its row moves in the page, and the focus must follow it. */
  const pressed = useRef<HTMLButtonElement | null>(null);
  const order = items.map((m) => m.id).join();
  useLayoutEffect(() => {
    const button = pressed.current;
    pressed.current = null;
    if (button?.isConnected && document.activeElement === document.body) button.focus();
  }, [order]);

  const move = async (at: number, by: Way, button: HTMLButtonElement) => {
    const item = items[at]!;
    if (sending.current || !sameMeeting(item, items[at + by])) return;
    sending.current = true;
    pressed.current = button;
    const ids = items.map((m) => m.id);
    [ids[at], ids[at + by]] = [ids[at + by]!, ids[at]!];
    const refusal = await run({ c: 'orderItems', companyId, motionIds: ids }, { quiet: true });
    sending.current = false;
    if (refusal === null) {
      const words = { name: it.decisions.motion[item.kind].title, n: fmtNumber(at + by + 1) };
      setSaid({ text: fill(t.moved, words), isError: false });
    } else {
      pressed.current = null;
      setSaid({ text: refusal === 'notAllowed' || refusal === 'notFound' ? t.refused : it.errors[refusal], isError: true });
    }
  };

  if (items.length === 0) return <p className="quiet">{t.none}</p>;
  return (
    <>
      {canOrder(items) && <p className="quiet">{t.lead}</p>}
      <ol className="agenda">
        {items.map((m, i) => {
          const name = it.decisions.motion[m.kind].title;
          const isMovable = sameMeeting(m, items[i - 1]) || sameMeeting(m, items[i + 1]);
          const date = fmtDate(m.waitsForMeeting ? m.votingFromIso : m.deadlineIso);
          return (
            <li key={m.id}>
              <span className="agenda-place num" aria-hidden="true">
                {i + 1}
              </span>
              <span>
                {name} <span className="quiet num">{fill(m.waitsForMeeting ? t.meeting : t.voting, { date })}</span>
              </span>
              {isMovable && (
                <span className="agenda-moves">
                  {WAYS.map(({ by, label, path }) => (
                    <button
                      key={by}
                      type="button"
                      className="control"
                      aria-label={fill(label, { name })}
                      // Not `disabled`, which would drop the focus of who has just brought it to the end.
                      aria-disabled={!sameMeeting(m, items[i + by])}
                      onClick={(e) => void move(i, by, e.currentTarget)}
                    >
                      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                        <path d={path} />
                      </svg>
                    </button>
                  ))}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {said !== null && (
        <p className={said.isError ? 'refusal' : 'quiet'} role={said.isError ? 'alert' : 'status'}>
          {said.text}
        </p>
      )}
    </>
  );
}
