/** Ready compositions: invented companies, each one composed by the rules of its style. The editor offers them with the player's name. */
import { laceOf } from './lace';
import { textWidth } from './letters';
import type { DrawingElement, Element, LayeredLogo, TextElement } from './model';

type More<T> = Partial<Omit<T, 'kind' | 'x' | 'y' | 'size' | 'colours'>>;
export const sym = (id: string, x: number, y: number, size: number, colours: string[], more: More<DrawingElement> = {}): Element => ({ kind: 'symbol', id, x, y, size, colours, ...more });
export const shp = (id: string, x: number, y: number, size: number, colours: string[], more: More<DrawingElement> = {}): Element => ({ kind: 'shape', id, x, y, size, colours, ...more });
export const orn = (id: string, x: number, y: number, size: number, colours: string[], more: More<DrawingElement> = {}): Element => ({ kind: 'ornament', id, x, y, size, colours, ...more });
export const txt = (text: string, face: string, x: number, y: number, size: number, colours: string[] | string, more: Partial<Omit<TextElement, 'kind'>> = {}): Element => ({ kind: 'text', text, face, x, y, size, colours: typeof colours === 'string' ? [colours] : colours, ...more });

/** As large as `size`, or less where it would be wider than `room`. */
export const fit = (text: string, face: string, x: number, y: number, size: number, room: number, colours: string[] | string, more: Partial<Omit<TextElement, 'kind'>> = {}): Element =>
  txt(text, face, x, y, Math.round(Math.min(size, room / textWidth(text, face, 1, more.spacing)) * 10) / 10, colours, more);

/** Initials that pass over and under one another, as far apart as suits those letters. */
export const laced = (text: string, face: string, x: number, y: number, size: number, colours: string[]): Element => txt(text, face, x, y, size, colours, { ...laceOf(text, face), laced: true });

/** A word where one drawing stands in for a letter: what comes before it, the drawing, what comes after. */
export function word(before: string, id: string, after: string, face: string, size: number, wide: number, ink: string[], more = 0): { width: number; elements: Element[] } {
  const [a, b] = [before === '' ? 0 : textWidth(before, face, size), after === '' ? 0 : textWidth(after, face, size)];
  const gap = size * 0.1 + more;
  const w = size * wide;
  const total = a + (a > 0 ? gap : 0) + w + (b > 0 ? gap : 0) + b;
  const width = Math.ceil(total + 16);
  let x = (width - total) / 2;
  const elements: Element[] = [];
  if (a > 0) { elements.push(txt(before, face, x + a / 2, 50, size, ink[0]!)); x += a + gap; }
  elements.push(sym(id, x + w / 2, 50, size, ink.slice(1)));
  x += w + gap;
  if (b > 0) elements.push(txt(after, face, x + b / 2, 50, size, ink[0]!));
  return { width, elements };
}

export interface Sample { name: string; trade: string; logo: LayeredLogo }
const S = (name: string, trade: string, style: string, width: number, ...elements: Element[]): Sample => ({ name, trade, logo: { style, width, elements } });

export const STYLES: { id: string; title: string; note: string; samples: Sample[] }[] = [
  { id: 'geometrico', title: 'Geometrico a moduli', note: 'Cerchi, quarti e tagli dritti su una griglia', samples: [
    S('Leovanto', 'Assicurazioni', 'geometrico', 100, sym('lion.geometrico', 50, 36, 72, ['#f2a03d', '#d9572b', '#ffd98a', '#5a1f2b']), txt('leovanto', 'tondo', 50, 87, 15, '#ffe9c9')),
    S('Fringuel', 'Viaggi', 'geometrico', 100, sym('bird.geometrico', 50, 36, 68, ['#ff6b57', '#2f6fed', '#ffc845', '#10202b']), txt('fringuel', 'tondo', 50, 87, 15, '#ffffff')),
    S('Monterula', 'Acque minerali', 'geometrico', 100, sym('mountain.geometrico', 50, 36, 72, ['#1fa88f', '#0f6f78', '#eafff6', '#ffcf5c']), fit('monterula', 'tondo', 50, 87, 15, 84, '#eafff6')),
    S('Incrocia', 'Software', 'geometrico', 200, sym('mark.geometrico', 42, 50, 66, ['#8b7bff', '#4be0c2', '#ffd166']), txt('incrocia', 'tondo', 138, 50, 24, '#ffffff')),
    S('Spigamia', 'Molini', 'geometrico', 100, sym('wheat.geometrico', 50, 37, 70, ['#f4b942', '#e07a2f', '#fff0c2']), txt('spigamia', 'tondo', 50, 87, 14.5, '#fff0c2')),
  ] },
  { id: 'linea', title: 'Linea unica', note: 'Un solo tratto che non si stacca mai dal foglio', samples: [
    S('Alida', 'Voli', 'linea', 100, sym('bird.linea', 50, 40, 74, ['#8fd3ff']), txt('ALIDA', 'filo', 50, 88, 11, '#ffffff', { spacing: 30 })),
    S('Crinale', 'Abbigliamento', 'linea', 100, sym('mountain.linea', 50, 38, 78, ['#f5efe2']), txt('CRINALE', 'filo', 50, 88, 11, '#f5efe2', { spacing: 30 })),
    S('Lenta', 'Caffè', 'linea', 100, sym('cup.linea', 50, 38, 66, ['#ffb48a']), txt('LENTA', 'filo', 50, 88, 11, '#ffffff', { spacing: 30 })),
    S('Leandra', 'Gioielli', 'linea', 100, sym('lion.linea', 50, 38, 70, ['#e9c46a']), txt('LEANDRA', 'filo', 50, 88, 11, '#e9c46a', { spacing: 30 })),
    S('Olmora', 'Cosmesi', 'linea', 100, sym('tree.linea', 50, 38, 70, ['#a7e0b0']), txt('OLMORA', 'filo', 50, 88, 11, '#ffffff', { spacing: 30 })),
  ] },
  { id: 'araldico', title: 'Stemma araldico', note: 'Scudo, corona, animali di sostegno e cartiglio', samples: [
    S('Corvalle', 'Banca privata', 'araldico', 130,
      orn('corona', 65, 11, 24, ['#e9c169', '#b3263a', '#7b1a2a']),
      sym('lion.araldico', 24, 46, 52, ['#e9c169', '#c8402f'], { mirror: true }), sym('lion.araldico', 106, 46, 52, ['#e9c169', '#c8402f']),
      shp('scudoFrancese', 65, 48, 56, ['#16356b', '#e9c169']), sym('key.araldico', 65, 46, 40, ['#f7ecd0']),
      orn('cartiglio', 65, 84, 104, ['#f3e6c4', '#a8894a']), txt('CORVALLE', 'romano', 65, 88.6, 8, '#3a2413', { arc: -186, spacing: 12 })),
    S('Leobruno', 'Birra', 'araldico', 100, shp('scudo', 50, 50, 100, ['#8f1d2c', '#edc46b']), sym('lion.araldico', 50, 47, 66, ['#edc46b', '#f7ecd0'])),
    S('Aquilante', 'Compagnia aerea', 'araldico', 100, sym('bird.araldico', 50, 42, 78, ['#e8edf2', '#e0a63a']), txt('AQUILANTE', 'romano', 50, 92, 10, '#e8edf2', { spacing: 14 })),
    S('Portogrande', 'Cantieri navali', 'araldico', 100, orn('corona', 50, 12, 26, ['#e2b85c', '#1f7a8c', '#0f3f4a']), shp('scudoCapo', 50, 60, 76, ['#134b63', '#e2b85c', '#f3e6c4']), orn('stelle', 50, 34.6, 46, ['#134b63']), sym('anchor.araldico', 50, 67, 42, ['#f3e6c4', '#e2b85c'])),
    S('Covonaro', 'Pastificio', 'araldico', 100, shp('scudoOvale', 50, 40, 78, ['#f3e6c4', '#2f5d3a']), sym('wheat.araldico', 50, 40, 56, ['#b9791f', '#2f5d3a']), orn('cartiglio', 50, 84, 98, ['#2f5d3a', '#c9d8b4']), txt('COVONARO', 'romano', 50, 88, 7, '#f3e6c4', { arc: -166, spacing: 10 })),
  ] },
  { id: 'incisione', title: 'Incisione', note: 'Tratteggio da bulino: linee che si gonfiano dove c’è ombra', samples: [
    S('Querciola', 'Vivai', 'incisione', 100, sym('tree.incisione', 50, 41, 82, ['#f1e7d0', '#1d2a22']), txt('QUERCIOLA', 'romano', 50, 92, 9.5, '#f1e7d0', { spacing: 16 })),
    S('Roccasilva', 'Rifugi', 'incisione', 100, shp('finestra', 50, 50, 100, ['#e6ebe4', '#1b3040']), sym('mountain.incisione', 50, 43, 70, ['#e6ebe4', '#1b3040']), fit('ROCCASILVA', 'romano', 50, 83, 7.4, 64, '#1b3040', { spacing: 12 })),
    S('Ancorella', 'Liquori', 'incisione', 100, shp('moneta', 50, 50, 98, ['#efe3c8', '#20303c']), sym('anchor.incisione', 50, 50, 68, ['#efe3c8', '#20303c'])),
    S('Leardo', 'Distilleria', 'incisione', 100, sym('lion.incisione', 50, 42, 84, ['#f0dcb0', '#2a1a10']), txt('LEARDO', 'romano', 50, 92.5, 9.5, '#f0dcb0', { spacing: 24 })),
    S('Fornasina', 'Panificio', 'incisione', 100, shp('etichetta', 50, 50, 98, ['#f3dfb6', '#4a2712']), sym('wheat.incisione', 50, 44, 66, ['#f3dfb6', '#4a2712']), fit('FORNASINA', 'romano', 50, 82, 8, 70, '#4a2712', { spacing: 12 })),
  ] },
  { id: 'vintage', title: 'Insegna d’epoca', note: 'Targhe e etichette, nome ad arco, due inchiostri più uno', samples: [
    S('Officine Brandaglio', 'Meccanica', 'vintage', 100, shp('corona', 50, 50, 100, ['#f0dcb4', '#a83a24', '#1f3440']), sym('tools.vintage', 50, 49, 50, ['#f0dcb4', '#c9a56a', '#e4582f']), txt('OFFICINE', 'egizio', 50, 14.8, 8, '#f0dcb4', { arc: 35.2, spacing: 16 }), txt('BRANDAGLIO', 'egizio', 50, 85.2, 8, '#f0dcb4', { arc: -35.2, spacing: 10 })),
    S('Valdorsa', 'Campeggi', 'vintage', 100, sym('mountain.vintage', 50, 38, 80, ['#f2dfb8', '#d9a066', '#e8743b', '#1f5a4c']), orn('fascia', 50, 76, 100, ['#1f5a4c', '#f2dfb8']), fit('VALDORSA', 'egizio', 50, 75, 11, 72, '#f2dfb8', { spacing: 8 }), txt('TENDE E SENTIERI', 'grottesco', 50, 95, 5, '#f2dfb8', { spacing: 22 })),
    S('Torrefazione Brunalto', 'Caffè', 'vintage', 100, shp('rondella', 50, 50, 100, ['#f5e4c3', '#4a2618', '#d98a3d']), sym('cup.vintage', 50, 48.5, 52, ['#fff6e2', '#4a2618', '#b8392b']), txt('TORREFAZIONE', 'stretto', 50, 13.6, 8.6, '#f5e4c3', { arc: 36.4, spacing: 12 }), txt('BRUNALTO', 'stretto', 50, 86.4, 8.6, '#f5e4c3', { arc: -36.4, spacing: 12 })),
    S('Rotta Sud', 'Conserve di mare', 'vintage', 100, shp('losanga', 50, 50, 88, ['#17506b', '#f4e6c8']), sym('anchor.vintage', 50, 34, 40, ['#f4e6c8', '#c9b182']), orn('fascia', 50, 57.5, 100, ['#d8452e', '#f4e6c8']), fit('ROTTASUD', 'egizio', 50, 56.6, 13, 80, '#f4e6c8', { spacing: 6 }), orn('onde', 50, 79, 18, ['#f4e6c8'])),
    S('Grandivento', 'Mulino', 'vintage', 150, sym('wheat.vintage', 75, 36, 66, ['#f3cf73', '#b9772a', '#d8452e']), fit('GRANDIVENTO', 'egizio', 75, 63, 15, 134, '#f7ecd2', { arc: 260, spacing: 6, outline: { width: 2, colour: 'hole' } }), orn('filetto', 34, 88, 30, ['#b9772a']), orn('filetto', 116, 88, 30, ['#b9772a']), txt('MULINO', 'grottesco', 75, 88, 7, '#f3cf73', { spacing: 24 })),
  ] },
  { id: 'mascotte', title: 'Mascotte', note: 'Personaggi con contorno grosso, luce e ombra', samples: [
    S('Ruggito', 'Snack', 'mascotte', 100, sym('lion.mascotte', 50, 42, 78, ['#ffb629', '#e2541f', '#fff4dc', '#2b120c'], { outline: { width: 2, colour: '#fff4dc' } }), fit('RUGGITO', 'corsa', 50, 87, 17, 86, '#ffd23f', { outline: { width: 3, colour: '#8f1f12' } })),
    S('Altipiuma', 'Sport', 'mascotte', 100, sym('bird.mascotte', 50, 40, 76, ['#1c4fa0', '#ffb81c', '#f4f8ff', '#101c3a'], { outline: { width: 2, colour: '#3f7bea' } }), fit('ALTIPIUMA', 'corsa', 50, 88, 14.5, 88, '#ffffff', { outline: { width: 3, colour: '#1c4fa0' } })),
    S('Zummo', 'Consegne', 'mascotte', 100, sym('rocket.mascotte', 50, 42, 74, ['#eef4ff', '#ff4f3d', '#ffffff', '#1a1f4a'], { turn: 14, outline: { width: 2, colour: '#7fd6ff' } }), fit('ZUMMO', 'massiccio', 50, 88, 16, 88, '#ffd23f', { outline: { width: 3, colour: '#3a2fb0' } })),
    S('Gocciolo', 'Idraulica', 'mascotte', 100, sym('drop.mascotte', 50, 42, 76, ['#35b6f2', '#ff6b4a', '#ffffff', '#0d2b52'], { outline: { width: 2, colour: '#ffffff' } }), fit('GOCCIOLO', 'massiccio', 50, 90, 13, 88, '#ffffff', { outline: { width: 3, colour: '#0f6fc4' } })),
    S('Tazzotto', 'Bar', 'mascotte', 100, sym('cup.mascotte', 52, 43, 74, ['#2fbf9b', '#7a3d1e', '#fff6e6', '#23160f'], { outline: { width: 2, colour: '#fff6e6' } }), fit('TAZZOTTO', 'massiccio', 50, 90, 13, 88, '#fff6e6', { outline: { width: 3, colour: '#7a3d1e' } })),
  ] },
  { id: 'sfumato', title: 'Sfumato', note: 'Fogli piegati e strati d’aria, colore che scorre', samples: [
    S('Ondalia', 'Acquedotti', 'sfumato', 100, sym('drop.sfumato', 50, 38, 68, ['#6fe3ff', '#1668e8', '#3a1fb8', '#ffffff']), txt('Ondalia', 'medio', 50, 88, 14, '#ffffff')),
    S('Colibrea', 'Moda', 'sfumato', 100, sym('bird.sfumato', 50, 39, 74, ['#ff4f8b', '#8a2be2', '#ffb35c', '#ffffff']), txt('Colibrea', 'medio', 50, 88, 13, '#ffffff')),
    S('Esavento', 'Intelligenza artificiale', 'sfumato', 216, sym('mark.sfumato', 44, 50, 72, ['#ff7a3d', '#e8306e', '#6a1fd0']), txt('Esavento', 'medio', 148, 50, 22, '#ffffff')),
    S('Alborenda', 'Turismo', 'sfumato', 100, sym('mountain.sfumato', 50, 38, 72, ['#4b2f8f', '#ff9e6d', '#5b2a7a', '#fff1c4']), txt('Alborenda', 'medio', 50, 90, 13, '#ffffff')),
    S('Marevio', 'Energia', 'sfumato', 100, sym('waves.sfumato', 50, 38, 72, ['#1b3f8f', '#0a86c9', '#37d6c5', '#e9fff7']), txt('Marevio', 'medio', 50, 90, 13, '#ffffff')),
  ] },
  { id: 'negativo', title: 'Spazio vuoto', note: 'Un solo inchiostro: il vuoto disegna la seconda cosa', samples: [
    S('Portachiara', 'Immobiliare', 'negativo', 100, sym('house.negativo', 50, 38, 70, ['#ffd23f']), fit('PORTACHIARA', 'massiccio', 50, 88, 11, 90, '#ffd23f')),
    S('Rondalta', 'Funivie', 'negativo', 100, sym('mountain.negativo', 50, 38, 74, ['#f4f7fa']), fit('RONDALTA', 'massiccio', 50, 88, 11, 90, '#f4f7fa')),
    S('Altotosto', 'Caffè', 'negativo', 100, sym('cup.negativo', 53, 37, 68, ['#ff7a59']), fit('ALTOTOSTO', 'massiccio', 50, 88, 11, 90, '#ff7a59')),
    S('Fogliacqua', 'Depuratori', 'negativo', 100, sym('drop.negativo', 50, 38, 70, ['#39d98a']), fit('FOGLIACQUA', 'massiccio', 50, 88, 11, 90, '#39d98a')),
    S('Leosole', 'Sicurezza', 'negativo', 100, sym('lion.negativo', 50, 38, 72, ['#e8edf2']), fit('LEOSOLE', 'massiccio', 50, 88, 11, 90, '#e8edf2')),
  ] },
  { id: 'scritta', title: 'Scritta figurata', note: 'Una lettera del nome diventa la cosa', samples: [
    ((w) => S('Bullonia', 'Automazione', 'scritta', w.width, ...w.elements))(word('BULL', 'gear.scritta', 'NIA', 'massiccio', 34, 1.08, ['#eef2f5', '#ff8a1f', '#eef2f5'])),
    ((w) => S('Alpenta', 'Attrezzatura da montagna', 'scritta', w.width, ...w.elements))(word('', 'mountain.scritta', 'LPENTA', 'grottesco', 38, 1.12, ['#ffffff', '#2fb5a8', '#ffffff'], -1)),
    ((w) => S('Volanda', 'Droni', 'scritta', w.width, ...w.elements))(word('', 'bird.scritta', 'OLANDA', 'grottesco', 34, 1.1, ['#ffffff', '#5cc2ff', '#ffffff'], -1)),
    ((w) => S('Gustola', 'Caffetterie', 'scritta', w.width, ...w.elements))(word('G', 'cup.scritta', 'STOLA', 'massiccio', 32, 1.0, ['#ffe9d2', '#ffe9d2', '#e0713a'])),
    ((w) => S('Razzino', 'Spedizioni', 'scritta', w.width, ...w.elements))(word('RAZZ', 'rocket.scritta', 'NO', 'massiccio', 34, 0.66, ['#ffffff', '#ffffff', '#ff4d5e'])),
  ] },
  { id: 'monogramma', title: 'Monogramma intrecciato', note: 'Iniziali che passano una sopra e una sotto l’altra', samples: [
    S('Maison Dorellina', 'Pelletteria', 'monogramma', 100, shp('anelli', 50, 40, 78, ['#d9b56d']), laced('MD', 'nastro', 50, 40, 36, ['#f6e7c3', '#d9b56d']), txt('DORELLINA', 'romano', 50, 91, 8.5, '#f6e7c3', { spacing: 24 })),
    S('Corte Olmi', 'Hotel', 'monogramma', 100, laced('CO', 'didone', 50, 38, 58, ['#f0f3f5', '#7fb8a4']), txt('CORTE OLMI', 'didone', 50, 86, 8.5, '#f0f3f5', { spacing: 20 })),
    S('Atelier Verani', 'Sartoria', 'monogramma', 100, shp('rombo', 50, 42, 82, ['#e7a9b4']), laced('AV', 'romano', 50, 42, 32, ['#fff2f0', '#e7a9b4']), txt('VERANI', 'romano', 50, 93, 8, '#fff2f0', { spacing: 28 })),
    S('Studio Orsani', 'Avvocati', 'monogramma', 100, shp('ottagono', 50, 40, 76, ['#b9c4d0']), laced('SO', 'nastro', 50, 40, 40, ['#ffffff', '#8fa7c4']), fit('STUDIO ORSANI', 'didone', 50, 91, 7.6, 90, '#ffffff', { spacing: 16 })),
    S('Rosa Gelmira', 'Profumi', 'monogramma', 100, orn('alloro', 50, 37, 74, ['#6fae86']), laced('RG', 'nastro', 50, 36, 34, ['#ffe6d6', '#f2946f']), txt('GELMIRA', 'romano', 50, 92, 8.5, '#ffe6d6', { spacing: 24 })),
  ] },
  { id: 'intaglio', title: 'Intagliato a mano', note: 'Linoleum: tagli di coltello, due colori fuori registro', samples: [
    S('Leobirbo', 'Birrificio', 'intaglio', 100, sym('lion.intaglio', 50, 38, 72, ['#f6ead2', '#e2592b']), fit('LEOBIRBO', 'intaglio', 50, 88, 14, 90, '#f6ead2')),
    S('Merlaccio', 'Osteria', 'intaglio', 100, sym('bird.intaglio', 50, 38, 74, ['#f6ead2', '#e8a628']), fit('MERLACCIO', 'intaglio', 50, 88, 14, 90, '#f6ead2')),
    S('Ortagno', 'Frutta', 'intaglio', 100, sym('tree.intaglio', 50, 38, 74, ['#f6ead2', '#4fa35b']), fit('ORTAGNO', 'intaglio', 50, 88, 14, 90, '#f6ead2')),
    S('Casagnola', 'Agriturismo', 'intaglio', 100, sym('house.intaglio', 50, 40, 70, ['#f6ead2', '#d9483b']), fit('CASAGNOLA', 'intaglio', 50, 90, 14, 90, '#f6ead2')),
    S('Pagnotto', 'Forno', 'intaglio', 100, sym('wheat.intaglio', 50, 40, 74, ['#f6ead2', '#c9772b']), fit('PAGNOTTO', 'intaglio', 50, 88, 14, 90, '#f6ead2')),
  ] },
  { id: 'isometrico', title: 'Isometrico', note: 'Solidi visti d’angolo: luce, mezza luce, ombra', samples: [
    S('Casablocco', 'Costruzioni', 'isometrico', 100, sym('house.isometrico', 50, 42, 70, ['#fff3e0', '#ff6b4a', '#2b3a67', '#58c08a']), fit('CASABLOCCO', 'tecnico', 50, 90, 10, 90, '#ffffff')),
    S('Rotisma', 'Ingranaggi', 'isometrico', 100, sym('gear.isometrico', 50, 38, 74, ['#4d8dff', '#ffc53d', '#ff6b57']), fit('ROTISMA', 'tecnico', 50, 90, 10, 90, '#ffffff')),
    S('Pietralva', 'Cave', 'isometrico', 100, sym('mountain.isometrico', 50, 42, 62, ['#6fc276', '#8b86a8', '#ffffff', '#2f8fd0']), fit('PIETRALVA', 'tecnico', 50, 90, 10, 90, '#ffffff')),
    S('Pixelbosco', 'Videogiochi', 'isometrico', 100, sym('tree.isometrico', 50, 37, 70, ['#4fc36a', '#7fdc6a', '#a8683a', '#ff5d5d']), fit('PIXELBOSCO', 'tecnico', 50, 90, 10, 90, '#ffffff')),
    S('Edifora', 'Consulenza', 'isometrico', 100, sym('mark.isometrico', 50, 41, 68, ['#8c6bff', '#2ee6c8']), fit('EDIFORA', 'tecnico', 50, 90, 10, 90, '#ffffff')),
  ] },
  { id: 'deco', title: 'Art Déco', note: 'Simmetria, ventagli di linee, metallo e uno smalto', samples: [
    S('Grand Hotel Cervalta', 'Alberghi', 'deco', 100, sym('mountain.deco', 50, 38, 72, ['#e6c884', '#2c8c86']), fit('CERVALTA', 'deco', 50, 90, 11, 84, '#e6c884', { spacing: 14 })),
    S('Aliseda', 'Crociere', 'deco', 100, sym('bird.deco', 50, 38, 72, ['#e9d7b0', '#c8553d']), fit('ALISEDA', 'deco', 50, 90, 11, 84, '#e9d7b0', { spacing: 14 })),
    S('Spigarosa', 'Champagneria', 'deco', 100, sym('wheat.deco', 50, 36, 72, ['#e6c884', '#8fae6a']), fit('SPIGAROSA', 'deco', 50, 90, 11, 88, '#e6c884', { spacing: 10 })),
    S('Torre Adele', 'Immobiliare', 'deco', 100, sym('house.deco', 50, 40, 70, ['#dfe6ea', '#3f7fd1']), fit('TORRE ADELE', 'deco', 50, 92, 10, 90, '#dfe6ea', { spacing: 8 })),
    S('Stilladoro', 'Profumi', 'deco', 100, sym('drop.deco', 50, 38, 70, ['#e6c884', '#4a7fe0']), fit('STILLADORO', 'deco', 50, 91, 10, 90, '#e6c884', { spacing: 6 })),
  ] },
];

const crown = (id: string, x: number, y: number, size: number, colours: string[], turn = 0): Element => sym(`crown.${id}`, x, y, size, colours, { turn, outline: { width: 1.6, colour: 'hole' } });
const L = (style: string, ...elements: Element[]): LayeredLogo => ({ style, width: 100, elements });

export const COMBINATIONS: { title: string; logos: { note: string; logo: LayeredLogo }[] }[] = [
  { title: 'Il leone con la corona', logos: [
    { note: 'Geometrico', logo: L('geometrico', sym('lion.geometrico', 50, 60, 78, ['#f2a03d', '#d9572b', '#ffd98a', '#5a1f2b']), crown('geometrico', 50, 18, 34, ['#ffd84d', '#fff3c4'])) },
    { note: 'Araldico', logo: L('araldico', shp('scudo', 50, 56, 88, ['#17406e', '#e9c169']), sym('lion.araldico', 51, 58, 54, ['#e9c169', '#f7ecd0']), orn('corona', 50, 11, 36, ['#e9c169', '#b3263a', '#7b1a2a'], { outline: { width: 1.8, colour: 'hole' } })) },
    { note: 'Incisione', logo: L('incisione', sym('lion.incisione', 50, 58, 84, ['#f0dcb0', '#2a1a10']), sym('crown.incisione', 50, 18, 34, ['#f0dcb0', '#2a1a10'])) },
    { note: 'Mascotte', logo: L('mascotte', sym('lion.mascotte', 50, 59, 78, ['#ffb629', '#e2541f', '#fff4dc', '#2b120c'], { outline: { width: 2, colour: '#fff4dc' } }), sym('crown.mascotte', 58, 17, 32, ['#ffd84d', '#35b6f2', '#fff4dc', '#2b120c'], { turn: 12, outline: { width: 2, colour: '#fff4dc' } })) },
    { note: 'Intagliato', logo: L('intaglio', sym('lion.intaglio', 52, 58, 84, ['#f6ead2', '#e2592b']), crown('intaglio', 33, 21, 25, ['#f6ead2', '#e8a628'], -8)) },
    { note: 'Linea', logo: L('linea', sym('lion.linea', 50, 62, 74, ['#e9c46a']), sym('crown.linea', 57, 14, 24, ['#e9c46a'], { turn: 8 })) },
  ] },
  { title: 'L’ancora con le onde', logos: [
    { note: 'Geometrico', logo: L('geometrico', sym('anchor.geometrico', 50, 44, 78, ['#f4f7fa', '#ff6b57', '#ff6b57']), sym('waves.geometrico', 50, 78, 84, ['#2f9bf0', '#1b5fc4'], { outline: { width: 2, colour: 'hole' } })) },
    { note: 'Araldico', logo: L('araldico', shp('scudoFrancese', 50, 52, 96, ['#a4232f', '#f3e6c4']), sym('anchor.araldico', 50, 45, 56, ['#f3e6c4', '#e2b85c']), orn('onde', 50, 79, 52, ['#f3e6c4'], { outline: { width: 1.2, colour: '#a4232f' } })) },
    { note: 'Incisione', logo: L('incisione', shp('moneta', 50, 50, 98, ['#efe3c8', '#20303c']), sym('anchor.incisione', 50, 43, 64, ['#efe3c8', '#20303c']), sym('waves.incisione', 50, 69, 68, ['#efe3c8', '#20303c'])) },
    { note: 'Insegna d’epoca', logo: L('vintage', shp('rondella', 50, 50, 100, ['#f4e6c8', '#17506b', '#d8452e']), sym('anchor.vintage', 50, 46, 44, ['#f4e6c8', '#d9b88a']), sym('waves.vintage', 50, 64, 38, ['#f4e6c8', '#8fd0dc'], { outline: { width: 1.2, colour: '#d8452e' } }), txt('PESCHERIA', 'egizio', 50, 13.8, 8, '#f4e6c8', { arc: 36.2, spacing: 14 }), txt('DEL MOLO', 'egizio', 50, 86.2, 8, '#f4e6c8', { arc: -36.2, spacing: 14 })) },
    { note: 'Linea', logo: L('linea', sym('anchor.linea', 50, 50, 88, ['#8fd3ff'])) },
    { note: 'Sfumato', logo: L('sfumato', sym('waves.sfumato', 50, 50, 94, ['#1b3f8f', '#0a86c9', '#37d6c5', '#e9fff7']), sym('anchor.geometrico', 58, 56, 40, ['#ffffff'], { turn: 18 })) },
  ] },
  { title: 'Altri modi di comporre: uno tiene l’altro, uno incornicia l’altro, motivo ripetuto, lettera e oggetto', logos: [
    { note: 'Animali di sostegno', logo: L('araldico', sym('lion.araldico', 21, 46, 46, ['#cfd8e2', '#c8402f'], { mirror: true }), sym('lion.araldico', 79, 46, 46, ['#cfd8e2', '#c8402f']), sym('tree.incisione', 50, 40, 50, ['#cfe6c8', '#1d3a2a'], { outline: { width: 1.6, colour: 'hole' } }), orn('cartiglio', 50, 78, 92, ['#7b1a2a', '#e9c169']), txt('BOSCOREALTO', 'romano', 50, 81.7, 6, '#f7ecd0', { arc: -162, spacing: 10 })) },
    { note: 'La ruota fa da cornice', logo: L('vintage', shp('corona', 50, 50, 100, ['#f2dfb8', '#1f5a4c', '#e8a13b']), sym('mountain.vintage', 50, 49, 46, ['#fff4d8', '#d9a066', '#d8452e', '#1f5a4c']), txt('FUNIVIE', 'egizio', 50, 14.8, 8, '#f2dfb8', { arc: 35.2, spacing: 18 }), txt('MONTERULA', 'egizio', 50, 85.2, 8, '#f2dfb8', { arc: -35.2, spacing: 12 })) },
    { note: 'Il corriere con la tazza', logo: L('mascotte', sym('rocket.mascotte', 40, 46, 80, ['#eef4ff', '#ff4f3d', '#ffffff', '#1a1f4a'], { turn: -12, outline: { width: 2, colour: '#ffd23f' } }), sym('cup.mascotte', 73, 68, 50, ['#2fbf9b', '#7a3d1e', '#fff6e6', '#1a1f4a'], { turn: 8, outline: { width: 2, colour: '#ffd23f' } })) },
    { note: 'Motivo ripetuto', logo: L('geometrico', ...[0, 60, 120, 180, 240, 300].map((turn) => { const a = (turn * Math.PI) / 180; return sym('wheat.geometrico', 50 + Math.sin(a) * 28, 50 - Math.cos(a) * 28, 38, turn % 120 === 0 ? ['#f4b942', '#e07a2f', '#fff0c2'] : ['#58c08a', '#2f8f6b', '#e6ffd9'], { turn }); }), shp('disco', 50, 50, 11, ['#fff0c2'])) },
    { note: 'Lettera e oggetto', logo: L('intaglio', txt('M', 'massiccio', 50, 58, 74, '#d9483b'), sym('bird.intaglio', 56, 42, 62, ['#f6ead2', '#e8a628'], { outline: { width: 1.6, colour: 'hole' } })) },
    { note: 'Cornice e pianta', logo: L('deco', shp('ottagono', 50, 50, 98, ['#e6c884']), sym('wheat.deco', 50, 38, 58, ['#e6c884', '#8fae6a']), sym('drop.deco', 50, 74, 26, ['#e6c884', '#4a7fe0'], { outline: { width: 2, colour: 'hole' } })) },
  ] },
];

/** The same logo, one colour at a time. */
function recoloured(base: LayeredLogo, changes: [note: string, element: number, part: number, colour: string][]): { note: string; logo: LayeredLogo }[] {
  return [{ note: 'Com’era', logo: base }, ...changes.map(([note, element, part, colour]) => ({
    note, logo: { ...base, elements: base.elements.map((e, i) => (i === element ? { ...e, colours: e.colours.map((c, k) => (k === part ? colour : c)) } : e)) },
  }))];
}
COMBINATIONS.push(
  { title: 'Lo stesso logo, un colore alla volta', logos: recoloured(COMBINATIONS[0]!.logos[0]!.logo, [
    ['Solo la criniera davanti', 0, 0, '#3fb6a8'], ['Solo la criniera dietro', 0, 1, '#7a3fd0'], ['Solo il muso', 0, 2, '#ffffff'], ['Solo fronte e naso', 0, 3, '#12355b'], ['Solo la corona', 1, 0, '#ff5d8f'],
  ]) },
  { title: 'E anche qui: campo, bordo, leone, corona', logos: recoloured(COMBINATIONS[0]!.logos[1]!.logo, [
    ['Solo il campo', 0, 0, '#7a1626'], ['Solo il bordo', 0, 1, '#f3f5f7'], ['Solo il leone', 1, 0, '#ffffff'], ['Solo artigli e lingua', 1, 1, '#ff4d3d'], ['Solo il metallo della corona', 2, 0, '#d5dde6'],
  ]) },
);
