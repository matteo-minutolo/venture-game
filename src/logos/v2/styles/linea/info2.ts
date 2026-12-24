/** Names and parts of the second group of subjects. */
import type { Subject } from './info';

const about = ([id, names]: [string, string]): [string, Subject] => {
  const [name, ...parts] = names.split('|') as [string, ...string[]];
  return [id, { name, parts, inks: ['#8fd3ff'] }];
};

export const LINEA_2: Record<string, Subject> = Object.fromEntries(([
  ['network', 'Rete|Nodi in alto|Nodo a destra|Nodi in basso'], ['orbit', 'Orbita|Orbite|Nucleo'], ['toggles', 'Interruttore|Cursore|Guida'],
  ['barsRising', 'Grafico|Prima colonna|Seconda colonna|Terza colonna'], ['trend', 'Andamento|Linea|Freccia'], ['molecule', 'Molecola|Primo atomo|Nucleo|Altri atomi'],
  ['flask', 'Beuta|Liquido|Vetro'], ['tube', 'Provetta|Liquido|Vetro'], ['pulse', 'Battito|Primo battito|Cuore'], ['capsule', 'Capsula|Giuntura|Metà in basso|Metà in alto'],
  ['tooth', 'Dente|Lato destro|Lato sinistro'], ['pylon', 'Traliccio|Montanti|Tralicci|Bracci'], ['film', 'Pellicola|Fori|Bobina e coda'],
  ['soundwave', 'Onda sonora|Inizio|Centro|Fine'], ['globe', 'Globo|Paralleli e meridiani|Bordo'], ['speech', 'Fumetto|Parole|Fumetto'], ['plug', 'Spina elettrica|Filo|Spina'],
  ['route', 'Percorso|Strada|Arrivo'], ['phone', 'Telefono|Filo|Cornetta'], ['headphones', 'Cuffia|Padiglioni|Archetto|Filo'], ['camera', 'Macchina fotografica|Obiettivo|Corpo'],
  ['coins', 'Moneta|Prima e terza moneta|Seconda e quarta moneta'], ['syringe', 'Siringa|Cilindro|Stantuffo e ago|Livello'],
  ['laurel', 'Alloro|Rami|Nodo'], ['gradCap', 'Tocco|Tavola|Nappa|Calotta'], ['hourglass', 'Clessidra|Base e lato|Bulbo in alto|Sabbia'], ['candle', 'Candela|Piatto|Cera|Fiamma'],
  ['perfume', 'Profumo|Flacone|Tappo|Pompetta'], ['hanger', 'Gruccia|Gancio|Spalle'], ['dress', 'Abito|Corpetto|Gonna|Fascia'], ['bow', 'Papillon|Ali|Nodo'],
  ['heel', 'Tacco|Scarpa|Tacco|Cinturino'], ['handbag', 'Borsa|Borsa|Manico|Patta'], ['button', 'Bottone|Fori e filo|Bordo'], ['hat', 'Cappello|Cupola|Nastro|Tesa'],
  ['tshirt', 'Maglietta|Maglietta'], ['glasses', 'Occhiale|Lenti|Ponte|Stanghette'], ['comb', 'Pettine|Dorso|Denti'], ['rainUmbrella', 'Ombrello|Cupola|Manico'],
  ['arches', 'Arco|Archi in alto|Archi in basso|Piano'], ['stairs', 'Scala|Gradini|Corrimano'], ['roof', 'Tetto|Falde|Camino|Fumo'], ['armchair', 'Poltrona|Schienale|Braccioli e base'],
  ['lamp', 'Lampada|Paralume|Filo e base|Braccio'], ['clock', 'Orologio|Cassa|Lancette|Anello e catena'], ['gift', 'Regalo|Coperchio|Nastro|Scatola'], ['puzzle', 'Puzzle|Tessera'],
  ['keyhole', 'Serratura|Toppa|Bordo'],
  ['pig', 'Maiale|Dorso e zampe|Muso|Coda'], ['duck', 'Papera|Corpo|Becco|Ala'], ['turtle', 'Tartaruga|Testa e zampe|Guscio'], ['dolphin', 'Delfino|Pinna e ventre|Testa|Coda'],
  ['comet', 'Cometa|Stella|Scia'], ['river', 'Fiume|Rive|Monti|Orizzonte'], ['palette', 'Tavolozza|Foro|Colori|Tavolozza'], ['envelope', 'Busta|Busta|Lembo e sigillo'],
  ['pin', 'Segnaposto|Punta|Centro e testa'], ['paperPlane', 'Aereo di carta|Ala|Volo|Piega'], ['clapper', 'Ciak|Tavola|Asta|Scritta'], ['guitar', 'Chitarra|Cassa|Manico|Corde'],
  ['piano', 'Pianoforte|Mobile|Tasti'], ['basketball', 'Pallone da basket|Pallone|Cuciture|Cuciture ai lati'], ['bubbles', 'Bolla|Bolla grande|Bolle medie|Bolle piccole'],
  ['stroller', 'Carrozzina|Culla e ruote|Manico|Cappotta'], ['person', 'Persona|Testa|Spalle'],
] as [string, string][]).map(about));
