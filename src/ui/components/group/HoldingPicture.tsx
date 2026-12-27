/** A holding as it takes shape: who has it above, its name and logo, and what is in it. What goes in slides into its place. */
import type { ReactNode } from 'react';
import type { Cents, Id } from '../../../engine/types';
import { fmtMoney } from '../../../i18n/format';
import { groupPage } from '../../../i18n/groupPage';
import { fill } from '../../../i18n/it';
import { CompanyMark } from '../CompanyMark';
import { PersonFace } from '../person/Portrait';
import { aboutMoney, partText } from './knots';

const t = groupPage.found;

export interface Inside { id: Id; name: string; part: number; worth: Cents }

export function HoldingPicture({ meId, over = null, name, logo, inside, cash, isGhost = false, label }: {
  meId: Id | null;
  /** The holding it goes under, if it does. */
  over?: string | null;
  name: string;
  /** Null while there is none to be shown. */
  logo: ReactNode;
  inside: readonly Inside[];
  cash: Cents | null;
  /** It is still to be made. */
  isGhost?: boolean;
  label: string;
}) {
  const worth = inside.reduce((sum, one) => sum + one.worth, 0) + (cash ?? 0);
  return (
    <div className={isGhost ? 'picture ghost' : 'picture'} role="group" aria-label={label} data-testid="holding-picture">
      <div className="picture-top">
        {meId !== null && <PersonFace id={meId} name={groupPage.you} size="card" />}
        <strong>{groupPage.you}</strong>
        {over !== null && <span className="picture-over">{over}</span>}
      </div>
      <i className="picture-stem" aria-hidden="true" />
      <div className="picture-box">
        <div className="picture-head">
          <span className="picture-logo">{logo ?? <i aria-hidden="true" />}</span>
          <p className={name === '' ? 'picture-name quiet' : 'picture-name'}>{name === '' ? groupPage.first.noName : name}</p>
        </div>
        {inside.length === 0 && <p className="quiet picture-empty">{t.emptyInside}</p>}
        <ul>
          {inside.map((one) => (
            <li key={one.id}><CompanyMark id={one.id} name={one.name} size="row" /><span title={one.name}>{one.name}</span><b className="num">{partText(one.part)}</b></li>
          ))}
        </ul>
        {!isGhost && (cash !== null || inside.length > 0) && (
          <dl className="pairs">
            {cash !== null && <div className="fact"><dt>{t.cash}</dt><dd className="num">{fmtMoney(cash)}</dd></div>}
            {inside.length > 0 && <div className="fact"><dt>{t.worth}</dt><dd className="num">{fill(groupPage.about, { amount: aboutMoney(worth) })}</dd></div>}
          </dl>
        )}
      </div>
    </div>
  );
}
