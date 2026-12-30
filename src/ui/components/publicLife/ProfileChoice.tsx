/** The one choice of a public life: how much to show oneself, and who sees to it. Of each, what it leads to and what it takes; what is confirmed is what is read. */
import { useId, useState } from 'react';
import type { Presence, ProfileCare } from '../../../engine/types';
import { PRESENCES, PROFILE_CARES } from '../../../engine/types';
import { fmtDate, fmtNumber, fmtPay } from '../../../i18n/format';
import { fill } from '../../../i18n/it';
import { publicPage } from '../../../i18n/publicPage';
import type { LifeInPublic } from './wanted';
import { followersText, pointsText } from './words';

const t = publicPage.profile;

export interface Draft { presence: Presence; care: ProfileCare }
export const draftOf = ({ presence, care }: LifeInPublic): Draft => ({ presence, care });
export const isChanged = (life: LifeInPublic, { presence, care }: Draft): boolean => presence !== life.presence || (care !== life.care && presence !== 'reserved');

/** For how long it stays so; and while it may not be changed, from when. */
export const restsText = ({ changesIso, restMonths }: LifeInPublic): string =>
  (changesIso !== null ? fill(t.fresh, { date: fmtDate(changesIso) }) : restMonths === undefined ? t.restsSome : fill(t.rests, { months: restMonths === 1 ? t.month : fill(t.months, { n: fmtNumber(restMonths) }) }));

function towardsText({ followers, towards }: LifeInPublic, presence: Presence): string | null {
  if (presence === 'reserved') return followers > 0 ? t.losing : t.noFollowers;
  return towards === undefined ? null : fill(t.towards, { followers: followersText(towards[presence]) });
}

export function ProfileChoice({ life, draft, onDraft }: { life: LifeInPublic; draft: Draft; onDraft(draft: Draft): void }) {
  const name = useId(), isFresh = life.changesIso !== null, { costM = 0 } = life.choices.find(({ presence }) => presence === draft.presence) ?? {};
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
                <span><b>{t.cares[care]}</b> <span className="quiet">{care === 'self' ? t.careHelp.self : costM === 0 ? t.careHelp.paidFree : fill(t.careHelp.paid, { pay: fmtPay(costM) })}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

/** What is kept to while the choice is being made. */
export const useDraft = (life: LifeInPublic) => useState<Draft>(() => draftOf(life));
