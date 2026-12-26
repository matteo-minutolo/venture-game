/** What the player knows of a company for having a post there, and what can be done with it. */
import type { CompanyRow, CompanyView } from '../../engine/viewTypes';
import { advice as ta } from '../../i18n/advice';
import { it } from '../../i18n/it';
import { adviceOn, goTo, stopAdvice, whyStill } from '../advice';
import type { Advice } from '../advice';
import { whyNot } from './Mandate';
import { Fact, Panel } from './Panel';
import { middleOf, Stars } from './Stars';
import './chairDesk.css';

const t = it.career.inside;

function AdviceText({ advice: { text, ways }, more }: { advice: Advice; more?: string | null }) {
  return (
    <div className="advice">
      <p>{text}{more != null && ` ${more}`}</p>
      {ways.length > 0 && (
        <div className="advice-ways">
          {ways.map(({ label, to }) => (
            <button key={to} type="button" className="control small" onClick={() => goTo(to)}>{label}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/** `hireMonths`: see `RulesView`; `teamCounts`: false in a game where people do not move the accounts, and nothing is advised. */
export function InsidePicture({ picture, view, row, hireMonths, teamCounts }: {
  picture: NonNullable<CompanyView['inside']>; view: CompanyView; row: CompanyRow; hireMonths: number | undefined; teamCounts: boolean;
}) {
  const { quality, outlook, brake, opinion } = picture;
  const advice = brake === null || !teamCounts ? null : adviceOn(view, row, brake);
  const why = whyStill(view, row);
  const stop = stopAdvice(view, row);
  return (
    <Panel title={t.title} className="inside-picture" testId="inside-picture">
      <p className="quiet">{t.lead}</p>
      <dl className="pairs">
        <Fact label={it.company.quality}>
          <Stars at={middleOf(quality)} range={quality} sureness="well" />
        </Fact>
        <Fact label={t.outlookTitle}>{t.outlook[outlook]}</Fact>
        <Fact label={t.brakeTitle}>{brake === null ? t.noBrake : t.brake[brake]}</Fact>
        {opinion !== null && <Fact label={t.opinionTitle}>{t.opinion[opinion]}</Fact>}
      </dl>
      {why.length > 0 && (
        <section data-testid="why-still">
          <h3>{ta.whyTitle}</h3>
          {why.map((text) => <p key={text}>{text}</p>)}
        </section>
      )}
      {advice !== null && (
        <section data-testid="brake-advice">
          <h3>{ta.title}</h3>
          <AdviceText advice={advice} more={advice.cannotHire ? whyNot(view, 'hire', hireMonths) : null} />
        </section>
      )}
      {stop !== null && (
        <section data-testid="stop-advice">
          <h3>{ta.stop.title}</h3>
          <AdviceText advice={stop} />
        </section>
      )}
    </Panel>
  );
}
