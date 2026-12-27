/** The story of the family as a file to be kept: a page that opens by itself, with no need of the game, with the faces drawn in it. */
import type { Id } from '../../../engine/types';
import type { StoryView } from '../../../engine/viewTypes';
import { drawFace } from '../../../faces/draw';
import { FRAMES } from '../../../faces/sizes';
import { estatePage } from '../../../i18n/estatePage';
import { fill } from '../../../i18n/it';
import type { FaceFacts } from '../person/Portrait';
import { chapterText, spanText, storyText, sumText } from './storyText';
import type { Chapter } from './storyText';
import { nameOf } from './words';

const t = estatePage.story;
const escaped = (text: string): string => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const STYLE = `body{margin:0;background:#22302f;color:#26302e;font:18px/1.65 Palatino,'Palatino Linotype','Book Antiqua',Georgia,serif}article{max-width:640px;margin:40px auto;padding:56px 64px;background:#efe7d5}
h1{font-size:40px;line-height:1.15;margin:8px 0 4px;font-weight:400}h2{font-size:28px;margin:4px 0;font-weight:400}.when,.mark,li .num{color:#7a6a45;font-size:15px;margin:0}svg{display:block;width:220px;height:275px;margin:20px 0;filter:saturate(.7)}ol{list-style:none;margin:28px 0 0;padding:18px 0 0;border-top:1px solid #b9a980}li{display:grid;grid-template-columns:64px 1fr;margin:4px 0}@media print{body{background:none}article{margin:0;page-break-after:always}}`;

/** `faces`: of whom there is one; who has the name of a real person has none. `daysOf`: the days of a chapter, already written as a list. */
export function storyFile(story: StoryView, faces: ReadonlyMap<Id, FaceFacts>, daysOf: (chapter: Chapter) => string = () => ''): string {
  const face = (id: Id): string => {
    const facts = faces.get(id);
    return facts?.look == null ? '' : `<svg viewBox="${FRAMES.page.box.join(' ')}" aria-hidden="true">${drawFace(facts.look, facts.sex, facts.age, 'page', {})}</svg>`;
  };
  const title = escaped(fill(t.title, { family: story.family })), chapters = story.chapters.map((one, i) => `<article><p class="mark">${chapterText(i)}</p><h2>${escaped(nameOf(one.person))}</h2><p class="when">${spanText(one.bornIso, one.diedIso)}</p>${face(one.person.id)}<p>${escaped(storyText(one, story.chapters[i - 1] ?? null).join(' '))}</p>${daysOf(one)}</article>`);
  const last = story.chapters.at(-1), end = story.endedIso === null || last === undefined ? '' : `<article><h2>${escaped(fill(t.end, { family: story.family }))}</h2><p>${escaped(fill(t.endText, { name: nameOf(last.person) }))}</p>${sumText(story).map((line) => `<p>${line}</p>`).join('')}</article>`;
  return `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>${title}</title><style>${STYLE}</style></head><body><article><h1>${title}</h1><p class="when">${spanText(story.chapters[0]?.fromIso ?? '', story.endedIso)}</p></article>${chapters.join('')}${end}</body></html>`;
}
