/** The page «Vita pubblica»: how known by everybody who is played is, what it brings and what it risks today, who would pay for their face, and the one choice by which it goes on by itself. For whoever stays private, that choice and nothing else. */
import { useState } from 'react';
import { fmtDate, fmtPay, fmtStars } from '../../i18n/format';
import { fill, it } from '../../i18n/it';
import { peopleText, publicPage as t } from '../../i18n/publicPage';
import { Audience } from '../components/publicLife/Audience';
import { FaceSearch } from '../components/publicLife/FaceSearch';
import { MyDeals } from '../components/publicLife/Deals';
import { Offers } from '../components/publicLife/Offers';
import { Talk } from '../components/publicLife/Talk';
import { BestKnown, PopularTable } from '../components/publicLife/Popular';
import { isChanged, ProfileChoice, restsText, useDraft } from '../components/publicLife/ProfileChoice';
import type { Draft } from '../components/publicLife/ProfileChoice';
import { useCompaniesLed, usePublicLife } from '../components/publicLife/usePublicLife';
import type { Me } from '../components/publicLife/usePublicLife';
import { levelText, movesText, nowTexts, pointsText, sinceText } from '../components/publicLife/words';
import '../components/publicLife/publicLife.css';
import { Dialog } from '../components/ConfirmDialog';
import { PersonFace } from '../components/person/Portrait';
import { Said } from '../components/Said';
import { Segmented } from '../components/Segmented';
import { Stars } from '../components/Stars';
import { useStore } from '../store';
import { useSaidToday } from '../useSaidToday';
import type { PublicLifeView } from '../../engine/viewTypes';

const p = t.profile;

/** Gives it to the simulation; says why not, or null. */
function useSetProfile() {
  const run = useStore((s) => s.run);
  return async ({ presence, care }: Draft) => { const why = await run({ c: 'setProfile', presence, care }, { quiet: true }); return why === null ? null : it.errors[why]; };
}
const doneText = ({ presence }: Draft): string => (presence === 'reserved' ? p.done.reserved : p.done.other);

const audienceText = (stars: number): string => (stars === 0 ? t.audienceNone : fill(t.audience, { stars: fmtStars(stars) }));
const Stage = ({ stars, me }: { stars: number; me: Me }) => <Audience stars={stars} label={audienceText(stars)}><PersonFace id={me.id} name={me.name} size="card" /></Audience>;

function PrivateLife({ life, me, onSaid }: { life: PublicLifeView; me: Me; onSaid(text: string): void }) {
  const [draft, setDraft] = useDraft(life), [refusal, setRefusal] = useState<string | null>(null), set = useSetProfile(), led = useCompaniesLed(), willChange = isChanged(life, draft);
  const begin = async () => {
    const why = await set(draft);
    setRefusal(why);
    if (why === null) onSaid(doneText(draft));
  };
  return (
    <div className="public-private">
      <div className="public-calm">
        <Stage stars={life.popularity} me={me} />
        <div><h2>{t.private.title}</h2><p>{t.private.text}</p>{life.followers > 0 ? <p className="num public-fading">{fill(t.private.fading, { n: peopleText(life.followers) })}</p> : !life.hasHadOffers && life.popularity < 2 && <p className="quiet">{t.private.fromNothing}</p>}</div>
      </div>
      <ProfileChoice life={life} draft={draft} onDraft={setDraft} />
      <div className="public-begin">
        {(willChange || life.changesIso !== null) && <p className="quiet">{restsText(life)}</p>}
        {willChange && <button type="button" className="primary" onClick={() => void begin()}>{p.begin}</button>}
        {refusal !== null && <p className="refusal" role="alert">{refusal}</p>}
      </div>
      {led.length > 0 && (
        <div className="public-companies">
          <p className="quiet">{t.private.companies}</p>
          {led.map((one) => <FaceSearch key={one.id} company={one} label={fill(t.private.searchFor, { company: one.name })} onSaid={onSaid} />)}
        </div>
      )}
    </div>
  );
}

/** Year by year, on their way: only the shape, for the figures are beside it. */
function Years({ life: { years, followers } }: { life: PublicLifeView }) {
  if (years.length < 2) return null;
  const all = [...years.map((one) => one.followers), followers], most = Math.max(...all, 1), at = (n: number, i: number) => `${((100 * i) / (all.length - 1)).toFixed(1)},${(30 - (28 * n) / most).toFixed(1)}`;
  const line = all.map(at).join(' '), words = { first: peopleText(all[0]!), from: years[0]!.iso.slice(0, 4), last: peopleText(followers) };
  return (
    <svg className="public-years" viewBox="0 0 100 32" preserveAspectRatio="none" role="img" aria-label={fill(t.years, words)}>
      <title>{fill(t.years, words)}</title>
      <polygon points={`0,32 ${line} 100,32`} /><polyline points={line} />
    </svg>
  );
}

function HowKnown({ life, me }: { life: PublicLifeView; me: Me }) {
  const { popularity, followers, belief, moves, offers } = life, since = sinceText(life), { gain, risk } = nowTexts(life, offers.find(({ clash }) => clash !== null)?.companyName ?? null);
  return (
    <section className="public-known">
      <Stage stars={popularity} me={me} />
      <div className="public-says">
        <header><h2>{levelText(popularity)}</h2><Years life={life} /></header>
        <dl>
          <div className="public-followers"><dt>{t.followers}</dt><dd><strong className="num">{peopleText(followers)}</strong>{since !== null && <span className={`num quiet since-${since.way}`}>{since.text}</span>}</dd></div>
          <div><dt>{t.popularity}</dt><dd>{popularity === 0 ? <span className="quiet">{t.noStar}</span> : <Stars at={popularity} />}</dd></div>
          <div><dt>{t.belief}</dt><dd><span className={`belief-${belief}`}>{t.beliefs[belief]}</span></dd></div>
        </dl>
        <p>{movesText(moves)}</p>
      </div>
      <div className="public-now" data-testid="public-now">
        <div><h3>{t.now.gain}</h3><p>{gain}</p></div>
        <div><h3>{t.now.risk}</h3><p>{risk}</p></div>
      </div>
    </section>
  );
}

function ChangeProfile({ life, onDone, onCancel }: { life: PublicLifeView; onDone(done: string): void; onCancel(): void }) {
  const [draft, setDraft] = useDraft(life), set = useSetProfile(), willChange = isChanged(life, draft);
  return (
    <Dialog title={p.choose} text={p.lead} note={restsText(life)} isWide disabled={!willChange} action={willChange ? p.confirm : p.now} act={() => set(draft)} onDone={() => onDone(doneText(draft))} onCancel={onCancel}>
      <ProfileChoice life={life} draft={draft} onDraft={setDraft} />
    </Dialog>
  );
}

function Profile({ life, onSaid }: { life: PublicLifeView; onSaid(text: string): void }) {
  const [isOpen, setOpen] = useState(false), { presence, care, choices, changesIso } = life, one = choices.find((choice) => choice.presence === presence);
  return (
    <section className="public-profile" data-testid="public-profile">
      <header><h2>{p.title}</h2><button type="button" className="control small" onClick={() => setOpen(true)}>{p.change}</button></header>
      <p><b>{p.is[presence]}</b></p>
      {one !== undefined && <p className="num">{fill(p.kept[care], { pay: fmtPay(one.costM), points: pointsText(care === 'paid' ? one.attentionPaid : one.attention) })}</p>}
      {changesIso !== null && <p className="quiet">{fill(p.fresh, { date: fmtDate(changesIso) })}</p>}
      {isOpen && <ChangeProfile life={life} onCancel={() => setOpen(false)} onDone={(done) => { setOpen(false); onSaid(done); }} />}
    </section>
  );
}

type Side = 'mine' | 'popular';
const SIDES = (['mine', 'popular'] as const).map((value) => ({ value, label: t.views[value] }));

export function PublicLife() {
  const known = usePublicLife(), [side, setSide] = useState<Side>('mine'), [said, setSaid] = useSaidToday();
  // While it is not known, and in a game that has none of it, there is nothing to say.
  if (known === null || !known.life.isOpen) return <section className="screen"><header className="screen-head"><h1>{t.title}</h1></header></section>;
  const { life, me } = known;
  return (
    <section className="screen public-life">
      <header className="screen-head"><h1>{t.title}</h1><Segmented<Side> label={t.views.label} options={SIDES} value={side} onChange={setSide} /></header>
      {side === 'popular' ? <PopularTable me={me} /> : (
        <div className="public-page">
          {said !== null && <Said text={said} />}
          {life.talk !== null && <Talk talk={life.talk} onSaid={setSaid} />}
          {life.presence === 'reserved' ? <PrivateLife life={life} me={me} onSaid={setSaid} /> : (
            <>
              <HowKnown life={life} me={me} />
              <div className="public-columns">
                <div><Offers life={life} me={me} onSaid={setSaid} /><MyDeals life={life} onSaid={setSaid} /></div>
                <div><Profile life={life} onSaid={setSaid} /><BestKnown onAll={() => setSide('popular')} /></div>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
