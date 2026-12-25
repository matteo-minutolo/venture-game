/** What the player knows of a company for having a post there. */
import type { InsidePicture as Picture } from '../../engine/viewTypes';
import { it } from '../../i18n/it';
import { Fact, Panel } from './Panel';
import { middleOf, Stars } from './Stars';
import './chairDesk.css';

const t = it.career.inside;

export function InsidePicture({ picture }: { picture: Picture }) {
  const { quality, outlook, brake, opinion } = picture;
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
    </Panel>
  );
}
