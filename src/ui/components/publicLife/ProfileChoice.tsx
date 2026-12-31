/** The one choice of a public life: how much to show oneself, and who sees to it. Of each, what it leads to and what it takes; what is confirmed is what is read. */
import { useId, useState } from 'react';
import type { Presence, ProfileCare } from '../../../engine/types';
import { PRESENCES, PROFILE_CARES } from '../../../engine/types';
import { fmtDate, fmtNumber, fmtPay } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { publicPage } from '../../../i18n/publicPage';
import { followersText, pointsText } from './words';
import type { PublicLifeView } from '../../../engine/viewTypes';

const t = publicPage.profile;

export interface Draft { presence: Presence; care: ProfileCare }
export const draftOf = ({ presence, care }: PublicLifeView): Draft => ({ presence, care });
export const isChanged = (life: PublicLifeView, { presence, care }: Draft): boolean => presence !== life.presence || (care !== life.care && presence !== 'reserved');

/** For how long it stays so; and while it may not be changed, from when. */
export const restsText = ({ changesIso, restMonths }: PublicLifeView): string =>
  (changesIso !== null ? fill(t.fresh, { date: fmtDate(changesIso) }) : fill(t.rests, { months: restMonths === 1 ? t.month : fill(t.months, { n: fmtNumber(restMonths) }) }));

/** So near to where they are going, as a part of it, that they are there. */
const NEARLY = 0.1;
function towardsText({ followers, towards }: PublicLifeView, presence: Presence): string {
  if (presence === 'reserved') return followers > 0 ? t.losing : t.noFollowers;
  const to = towards[presence];
  // Where they are nearly there already nothing is to come in ten years.
  return fill(Math.abs(to - followers) <= NEARLY * to ? t.stays : t.towards, { followers: followersText(to) });
}

export function ProfileChoice({ life, draft, onDraft }: { life: PublicLifeView; draft: Draft; onDraft(draft: Draft): void }) {
  const name = useId(), isFresh = life.changesIso !== null, { costM = 0, attention = 0, attentionPaid = 0 } = life.choices.find(({ presence }) => presence === draft.presence) ?? {};
  const points = (n: number) => (n === 1 ? t.point : fill(t.points, { n: fmtNumber(n) })), help = { pay: fmtPay(costM), paid: points(attentionPaid), self: points(attention) };
  return (
    <div className="profile-choice">
      <fieldset>
        <legend>{t.presence}</legend>
        <div className="presences">
          {PRESENCES.map((presence) => {
            const one = life.choices.find((choice) => choice.presence === presence);
            if (one === undefined) return null;
            const isOff = isFresh && presence !== life.presence, isPaid = draft.care === 'paid' && presence !== 'reserved', leads = towardsText(life, presence);
            return (
              <label key={presence} className={`presence${draft.presence === presence ? ' chosen' : ''}${isOff ? ' off' : ''}`}>
                <span className="presence-name"><input type="radio" name={`${name}-presence`} checked={draft.presence === presence} disabled={isOff} onChange={() => onDraft({ ...draft, presence })} /><b>{t.names[presence]}</b></span>
                <span>{t.gives[presence]}</span>
                {leads !== null && <span className="num">{leads}</span>}
                <span className="presence-takes quiet num" title={t.attentionHelp}>
                  {pointsText(isPaid ? one.attentionPaid : one.attention)}{presence !== 'reserved' && isPaid && <>, {one.costM === 0 ? t.free.toLocaleLowerCase('it') : fill(t.costs, { pay: fmtPay(one.costM) })}</>}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {draft.presence !== 'reserved' && (
        <fieldset className="cares">
          <legend>{t.care}</legend>
          <div>
            {PROFILE_CARES.map((care) => (
              <label key={care}>
                <input type="radio" name={`${name}-care`} checked={draft.care === care} onChange={() => onDraft({ ...draft, care })} />
                <span><b>{t.cares[care]}</b> <span className="quiet">{care === 'self' ? t.careHelp.self : fill(costM === 0 ? t.careHelp.paidFree : t.careHelp.paid, help)}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

/** What is kept to while the choice is being made. */
export const useDraft = (life: PublicLifeView) => useState<Draft>(() => draftOf(life));
