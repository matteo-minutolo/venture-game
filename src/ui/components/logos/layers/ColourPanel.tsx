/** The colours of the selected element, one for each part of its drawing, and those of the whole logo. */
import { fill } from '../../../../i18n/it';
import { logoEditorIt, partNames } from '../../../../i18n/logoEditor.it';
import { logosIt } from '../../../../i18n/logos.it';
import { SWATCH_IDS, SWATCHES } from '../../../../logos/colours';
import { kitOf, type StyleId } from '../../../../logos/v2/catalogue';
import { COLOURS_MAX, HOLE, type Element } from '../../../../logos/v2/model';
import { Grid } from './Grid';
import { nameOf } from './LayerList';

const t = logoEditorIt.colours;
/** The outline is chosen among the colours, after those of the drawing. */
export const OUTLINE = COLOURS_MAX;

const colourName = (hex: string) => {
  if (hex === HOLE) return t.hole;
  const id = SWATCH_IDS.find((s) => SWATCHES[s] === hex);
  return id === undefined ? hex : logosIt.colour[id];
};

interface Props {
  element: Element | undefined;
  style: StyleId;
  part: number;
  onPart(part: number): void;
  /** The part to point out on the drawing, or none. */
  onFlash(part: number | null): void;
  onColour(part: number, colour: string, tag?: string): void;
  onOutline(outline: Element['outline']): void;
  onPalette(palette: string[]): void;
}

export function ColourPanel({ element: e, style, part, onPart, onFlash, onColour, onOutline, onPalette }: Props) {
  const current = e === undefined ? undefined : part === OUTLINE ? e.outline?.colour : e.colours[part];
  return (
    <section className="colour-panel">
      <h3>{e === undefined ? t.title : fill(t.of, { name: nameOf(e) })}</h3>
      {e === undefined ? <p className="quiet">{logoEditorIt.fields.none}</p> : (
        <>
          <div className="colour-parts" role="group" aria-label={t.title}>
            {[...partNames(e).map((name, i) => ({ i, name, colour: e.colours[i] })).filter(({ name }) => name !== ''), { i: OUTLINE, name: t.outline, colour: e.outline?.colour }].map(({ i, name, colour }) => (
              <button
                key={i}
                type="button"
                aria-pressed={part === i}
                aria-label={i === OUTLINE ? fill(t.outlineOf, { name: nameOf(e), colour: colour === undefined ? t.none : colourName(colour) }) : fill(t.partOf, { part: name, name: nameOf(e), colour: colourName(colour!) })}
                onClick={() => onPart(i)}
                onPointerEnter={() => onFlash(i === OUTLINE ? null : i)}
                onPointerLeave={() => onFlash(null)}
                onFocus={() => onFlash(i === OUTLINE ? null : i)}
                onBlur={() => onFlash(null)}
              >
                <Chip colour={colour} outline={i === OUTLINE} />
                <span>{name}</span>
              </button>
            ))}
          </div>
          <Grid label={t.palette} className="colour-swatches">
            {SWATCH_IDS.map((s) => (
              <button key={s} type="button" tabIndex={-1} aria-pressed={current === SWATCHES[s]} aria-label={logosIt.colour[s]} title={logosIt.colour[s]} style={{ background: SWATCHES[s] }} onClick={() => onColour(part, SWATCHES[s])} />
            ))}
          </Grid>
          <div className="field-row">
            <label className="colour-free">
              <input type="color" value={current === undefined || current === HOLE ? '#ffffff' : current} onChange={(x) => onColour(part, x.target.value.toLowerCase(), `colour-${part}`)} />
              {t.free}
            </label>
            <button type="button" className="small-button" title={t.holeHelp} aria-pressed={current === HOLE} onClick={() => onColour(part, HOLE)}>{t.hole}</button>
            {part === OUTLINE && e.outline !== undefined && (
              <>
                <label className="colour-free">
                  {t.width}
                  <input type="range" min={0.5} max={6} step={0.5} value={e.outline.width} onChange={(x) => onOutline({ ...e.outline!, width: Number(x.target.value) })} />
                </label>
                <button type="button" className="small-button" onClick={() => onOutline(undefined)}>{t.noOutline}</button>
              </>
            )}
          </div>
        </>
      )}
      <h3>{t.whole}</h3>
      <div className="colour-palettes">
        {kitOf(style).palettes.map((palette, i) => (
          <button key={palette.join()} type="button" aria-label={fill(t.wholeOne, { n: String(i + 1) })} onClick={() => onPalette(palette)}>
            {[...new Set(palette)].map((c) => <span key={c} style={{ background: c }} />)}
          </button>
        ))}
      </div>
    </section>
  );
}

function Chip({ colour, outline }: { colour: string | undefined; outline: boolean }) {
  const empty = colour === undefined || colour === HOLE;
  return <span className={`colour-chip${colour === undefined ? ' none' : empty ? ' unset' : ''}${outline ? ' ring' : ''}`} style={empty ? undefined : outline ? { borderColor: colour } : { background: colour }} />;
}
