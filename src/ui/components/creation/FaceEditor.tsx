/** The face: one of those proposed, or changed by hand one trait of it at a time. Nothing else of the face moves. */
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { GENES, readLook, withGene } from '../../../engine/looks';
import type { GeneId, Look } from '../../../engine/looks';
import { anatomyOf } from '../../../faces/anatomy';
import { cutOf } from '../../../faces/hairdo';
import { hairColour, hex, irisColour, SKINS } from '../../../faces/palette';
import { creation } from '../../../i18n/creation';
import { fill } from '../../../i18n/it';
import { LivePortrait } from './LivePortrait';
import { Pick } from './Pick';

const t = creation.face;

type Group = keyof typeof t.groups;
const GROUPS: Record<Group, readonly GeneId[]> = {
  shape: ['skin', 'shape', 'jaw', 'cheekbones', 'build'],
  eyes: ['eyeColour', 'eyeSize', 'eyeSlant', 'brows', 'gaze'],
  nose: ['noseLength', 'noseWidth', 'mouth'],
  hair: ['hairColour', 'hairKind', 'greying'],
  cut: ['style'],
  beard: ['beard'],
  manner: ['mood', 'dress'],
};
const stepsOf = (id: GeneId) => GENES.find((gene) => gene.id === id)!.steps;
const stepIn = (look: Look, id: GeneId) => readLook(look).genes[GENES.findIndex((gene) => gene.id === id)]!;
const all = (id: GeneId) => Array.from({ length: stepsOf(id) }, (_, i) => i);

/** The small faces follow the age once it has stopped moving. */
const STILL_MS = 250;
function useStill<T>(value: T): T {
  const [still, setStill] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setStill(value), STILL_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return still;
}

interface Face { look: Look; sex: 'm' | 'f'; age: number }
/** `what` names what is moved: see `changed` (draft.ts). */
type ChooseLook = (part: { look: Look }, what?: string) => void;
interface GeneProps extends Face { id: GeneId; choose: ChooseLook }

function Scale({ id, look, choose }: GeneProps) {
  const [name, least, most] = t.genes[id];
  const [step, total] = [stepIn(look, id), stepsOf(id)];
  return (
    <label className="gene">
      <span>{name}</span>
      <input
        type="range" min={0} max={total - 1} value={step} aria-valuetext={fill(t.ofScale, { n: String(step + 1), total: String(total), least, most })}
        onChange={(e) => choose({ look: withGene(look, id, Number(e.target.value)) }, `gene ${id}`)}
      />
      <span className="gene-ends" aria-hidden="true"><i>{least}</i><i>{most}</i></span>
    </label>
  );
}

/** The colours as the face will have them: those that would come out the same are shown once. */
function Colours({ id, look, sex, choose }: GeneProps) {
  const step = stepIn(look, id);
  const colourOf = (i: number): string => {
    if (id === 'skin') return hex(SKINS[i]!);
    // At an age when nobody is grey.
    const a = anatomyOf(withGene(look, id, i), sex, 25);
    return hex(id === 'hairColour' ? hairColour(a) : irisColour(a));
  };
  const colours = all(id).map(colourOf);
  return (
    <fieldset className="gene swatches">
      <legend>{t.genes[id][0]}</legend>
      <div>
        {colours.map((colour, i) => colours.indexOf(colour) === i && (
          <Pick
            key={i} name={`gene-${id}`} className="swatch" label={t.colours[id]?.[i] ?? String(i + 1)} checked={colours[step] === colour}
            onChoose={() => choose({ look: withGene(look, id, i) })}
          >
            <i style={{ background: colour }} />
          </Pick>
        ))}
      </div>
    </fieldset>
  );
}

/** So few that whoever looks would ask why. */
const FEW_CUTS = 4;
/** Cuts and beards are chosen by seeing them on that very face. */
function Shown({ id, look, sex, age, choose }: GeneProps) {
  const step = stepIn(look, id);
  const kinds = useMemo(() => all(id).map((i) => (id === 'style' ? cutOf(anatomyOf(withGene(look, id, i), sex, age)) : String(i))), [id, look, sex, age]);
  const label = id === 'style' ? t.cut : t.beard;
  let n = 0;
  return (
    <>
      <fieldset className="gene shown-faces">
        <legend className="creation-unseen">{t.genes[id][0]}</legend>
        <div>
          {kinds.map((kind, i) => kinds.indexOf(kind) === i && (
            <Pick
              key={i} name={`gene-${id}`} className="small-face" label={fill(label, { n: String(n += 1) })} checked={kinds[step] === kind}
              onChoose={() => choose({ look: withGene(look, id, i) })}
            >
              <LivePortrait look={withGene(look, id, i)} sex={sex} age={age} size="card" />
            </Pick>
          ))}
        </div>
      </fieldset>
      {id === 'style' && new Set(kinds).size <= FEW_CUTS && <p className="quiet">{t.fewCuts}</p>}
    </>
  );
}

interface Props extends Face {
  /** Those proposed now, and which page of them it is. */
  faces: readonly Look[];
  page: number;
  choose: ChooseLook;
  onPage(page: number): void;
}

export function FaceEditor({ look, sex, age: today, faces, page, choose, onPage }: Props) {
  const age = useStill(today);
  // The small faces are drawn after the large one.
  const later = useDeferredValue(look);
  const [group, setGroup] = useState<Group>('shape');
  const open: Group = group === 'beard' && sex === 'f' ? 'hair' : group;
  const controlOf = (id: GeneId) => {
    const props = { id, look, sex, age, choose };
    if (id === 'style' || id === 'beard') return <Shown key={id} {...props} look={later} />;
    return id === 'skin' || id === 'hairColour' || id === 'eyeColour' ? <Colours key={id} {...props} /> : <Scale key={id} {...props} />;
  };
  return (
    <section className="face-editor" aria-labelledby="face-title">
      <div className="faces-head">
        <h3 id="face-title">{t.title}</h3>
        <button type="button" className="control small" disabled={page === 0} onClick={() => onPage(page - 1)}>{t.before}</button>
        <button type="button" className="control small" onClick={() => onPage(page + 1)}>{t.others}</button>
      </div>
      <div className="proposed" role="radiogroup" aria-labelledby="face-title">
        {faces.map((face, i) => (
          <Pick
            key={face} name="face" className="small-face" label={fill(t.proposal, { n: String(page * faces.length + i + 1) })} checked={face === look}
            onChoose={() => choose({ look: face })}
          >
            <LivePortrait look={face} sex={sex} age={age} size="card" />
          </Pick>
        ))}
      </div>
      <div className="by-hand">
        <div className="face-parts" role="radiogroup" aria-label={t.parts}>
          {(Object.keys(GROUPS) as Group[]).filter((one) => one !== 'beard' || sex === 'm').map((one) => (
            <Pick key={one} name="face-part" className="face-part" checked={one === open} onChoose={() => setGroup(one)}>{t.groups[one]}</Pick>
          ))}
        </div>
        <div className="genes">{GROUPS[open].map(controlOf)}</div>
      </div>
    </section>
  );
}
