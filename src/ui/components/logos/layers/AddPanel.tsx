/** What can be put in the logo, with what belongs to the chosen style first. */
import { memo, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { fill } from '../../../../i18n/it';
import { answers, drawingName, logoEditorIt } from '../../../../i18n/logoEditor.it';
import { facesFor, isStyleOn, kitOf, offersOf, STYLES_ON, type Offer, type StyleId } from '../../../../logos/v2/catalogue';
import { examplesOf, inksFor, shortName } from '../../../../logos/v2/compose';
import { textWidth } from '../../../../logos/v2/letters';
import { standsIn } from '../../../../logos/v2/generate';
import { ELEMENTS_MAX, type LayeredLogo } from '../../../../logos/v2/model';
import { Segmented } from '../../Segmented';
import { LayeredMark } from '../LayeredMark';
import { Grid } from './Grid';

const t = logoEditorIt.add;
type Tab = 'examples' | Offer['kind'] | 'text';
const TILE = 58;
/** Drawings of the other styles shown at a time: there are about a thousand. */
const BATCH = 48;

/** One drawing alone, in the first colours of the style. */
const alone = (style: StyleId, { kind, id }: Offer): LayeredLogo => ({ style, width: 100, elements: [{ kind, id, x: 50, y: 50, size: 92, colours: inksFor(style, kind, id) }] });

interface Props {
  style: StyleId;
  company: string;
  trade: string;
  sector: string;
  full: boolean;
  onStyle(style: StyleId): void;
  onAdd(offer: Offer): void;
  onText(face: string): void;
  onExample(logo: LayeredLogo): void;
}

/** Hundreds of tiles: drawn again only when what they show is another, not at every step of a drag. */
export const AddPanel = memo(function AddPanel({ style, company, trade, sector, full, onStyle, onAdd, onText, onExample }: Props) {
  const [tab, setTab] = useState<Tab>('examples');
  const [typed, setTyped] = useState('');
  const word = typed.trim();
  const tile = (offer: Offer, named = false) => {
    const name = drawingName(offer.kind, offer.id);
    const full_ = named ? fill(t.from, { name, style: logoEditorIt.style[offer.style] }) : name;
    return (
      <button key={offer.id} type="button" tabIndex={-1} className="add-tile" title={full_} aria-label={fill(t.addOne, { name: full_ })} disabled={full} onClick={() => onAdd(offer)}>
        <LayeredMark logo={alone(style, offer)} size={TILE} whole />
        <span>{name}</span>
        {named && <small>{logoEditorIt.style[offer.style]}</small>}
      </button>
    );
  };

  return (
    <section className="add-panel" aria-label={t.title}>
      <div className="add-style">
        <label>
          {t.style}
          <select value={style} onChange={(e) => onStyle(e.target.value as StyleId)}>
            {!isStyleOn(style) && <option value={style}>{logoEditorIt.style[style] ?? style}</option>}
            {STYLES_ON.map((s) => <option key={s} value={s}>{logoEditorIt.style[s]}</option>)}
          </select>
        </label>
        {tab === 'symbol' && <input type="search" aria-label={t.search} placeholder={t.search} value={typed} onChange={(e) => setTyped(e.target.value)} />}
      </div>
      <Segmented<Tab>
        label={t.kinds}
        value={tab}
        onChange={setTab}
        options={[{ value: 'examples', label: t.examples }, { value: 'symbol', label: t.symbol }, { value: 'shape', label: t.shape }, { value: 'ornament', label: t.ornament }, { value: 'text', label: t.text }]}
      />
      {full && tab !== 'examples' && <p className="add-note">{fill(t.full, { max: String(ELEMENTS_MAX) })}</p>}
      {tab === 'examples' && <Examples style={style} company={company} trade={trade} sector={sector} onExample={onExample} />}
      {tab === 'text' && <Faces style={style} company={company} full={full} onText={onText} />}
      {tab !== 'examples' && tab !== 'text' && <Drawings key={`${tab}-${style}`} kind={tab} style={style} company={company} word={tab === 'symbol' ? word : ''} tile={tile} />}
    </section>
  );
});

function Drawings({ kind, style, company, word, tile }: { kind: Offer['kind']; style: StyleId; company: string; word: string; tile(offer: Offer, named?: boolean): ReactNode }) {
  const { own, others } = useMemo(() => offersOf(kind, style), [kind, style]);
  // Every style is loaded on its own: the others wait until somebody asks for them.
  const [wide, setWide] = useState(0);
  const isWord = kind === 'symbol' && style === 'scritta';
  const name = shortName(company);
  const fits = (o: Offer) => (word === '' || answers(o.id, word)) && (o.style !== 'scritta' || standsIn(name, o.id));
  const [mine, drawn] = [own.filter(fits), others.filter(fits)];
  const shown = Math.min(drawn.length, BATCH * (wide + (word !== '' || kind !== 'symbol' ? 1 : 0)));
  return (
    <Grid label={logoEditorIt.style[style]} className="add-list">
      {word !== '' && mine.length === 0 && <p className="add-note">{fill(drawn.length === 0 ? t.nothing : t.missing, { word })}</p>}
      {isWord && word === '' && <p className="add-note">{fill(mine.length > 0 ? t.letterHelp : t.letterNone, { name })}</p>}
      {mine.length > 0 && <h4>{fill(t.own, { style: logoEditorIt.style[style] })}</h4>}
      <div className="add-tiles">{mine.map((o) => tile(o))}</div>
      {shown > 0 && (
        <>
          <h4>{t.others}</h4>
          <div className="add-tiles">{drawn.slice(0, shown).map((o) => tile(o, true))}</div>
        </>
      )}
      {drawn.length > shown && (
        <button type="button" tabIndex={-1} className="add-more" onClick={() => setWide(wide + 1)}>{shown === 0 ? t.showOthers : fill(t.showMore, { count: String(drawn.length - shown) })}</button>
      )}
    </Grid>
  );
}

function Examples({ style, company, trade, sector, onExample }: { style: StyleId; company: string; trade: string; sector: string; onExample(logo: LayeredLogo): void }) {
  const examples = useMemo(() => examplesOf(style, company, trade, sector), [style, company, trade, sector]);
  return (
    <Grid label={t.examples} className="add-list">
      <p className="add-note">{examples.length === 0 ? t.noExamples : t.exampleHelp}</p>
      <div className="add-tiles large">
        {examples.map(({ key, logo }, i) => {
          const first = logo.elements.find((e) => e.kind === 'symbol') ?? logo.elements.find((e) => e.kind !== 'text');
          const name = first === undefined || first.kind === 'text' ? `${logoEditorIt.style[style]} ${i + 1}` : drawingName(first.kind, first.id);
          return (
            <button key={key} type="button" tabIndex={-1} className="add-tile" title={name} aria-label={fill(t.example, { name })} onClick={() => onExample(logo)}>
              <LayeredMark logo={logo} size={92} whole />
            </button>
          );
        })}
      </div>
    </Grid>
  );
}

function Faces({ style, company, full, onText }: { style: StyleId; company: string; full: boolean; onText(face: string): void }) {
  const name = shortName(company, 12);
  const faces = facesFor(style);
  const own = kitOf(style).faces.length;
  const tile = (face: string) => (
    <button key={face} type="button" tabIndex={-1} className="add-face" aria-label={fill(t.addOne, { name: logoEditorIt.face[face] ?? face })} disabled={full} onClick={() => onText(face)}>
      <LayeredMark logo={sample(name, face)} size={136} whole />
      <span>{logoEditorIt.face[face]}</span>
    </button>
  );
  return (
    <Grid label={t.text} className="add-list">
      <p className="add-note">{t.textHelp}</p>
      <h4>{logoEditorIt.style[style]}</h4>
      <div className="add-faces">{faces.slice(0, own).map(tile)}</div>
      <h4>{t.others}</h4>
      <div className="add-faces">{faces.slice(own).map(tile)}</div>
    </Grid>
  );
}

const sample = (text: string, face: string): LayeredLogo => ({
  style: 'geometrico', width: 260, elements: [{ kind: 'text', text, face, x: 130, y: 50, size: Math.min(56, 250 / textWidth(text, face, 1)), colours: ['#ece6d6'] }],
});
