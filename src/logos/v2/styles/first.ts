/** Names, parts and first colours of the drawings each style began with; the later ones carry their own. */
export const FIRST: Record<string, string> = {
  'lion.geometrico': 'Leone|Criniera davanti|Criniera dietro|Muso|Fronte e naso;f2a03d d9572b ffd98a 5a1f2b',
  'bird.geometrico': 'Uccello|Testa e dorso|Petto|Becco e coda|Occhio;ff6b57 2f6fed ffc845 10202b',
  'mountain.geometrico': 'Montagna|Monte davanti|Monte dietro|Neve|Sole;1fa88f 0f6f78 eafff6 ffcf5c',
  'mark.geometrico': 'Anelli intrecciati|Primo anello|Secondo anello;8b7bff 4be0c2',
  'wheat.geometrico': 'Spiga|Chicchi a sinistra|Chicchi a destra|Punta;f4b942 e07a2f fff0c2',
  'drop.geometrico': 'Goccia|Lato in luce|Lato in ombra|Quarto in basso|Nucleo;5cc8ff 1f7fe0 9be3ff 123a6b',
  'anchor.geometrico': 'Ancora|Fusto e ceppo|Anello e marra|Marra a destra;f4f7fa ff6b57 ff8f6b',
  'crown.geometrico': 'Corona|Punte|Fascia e perle;ffd84d fff3c4',
  'waves.geometrico': 'Onde|Onde in alto|Onde in basso;2f9bf0 1b5fc4',
  'gear.geometrico': 'Ingranaggio|Denti in luce|Denti in ombra|Disco|Metà del disco;ffb347 e86a3a fff0d0 3c4a63',
  'rocket.geometrico': 'Razzo|Lato in luce|Lato in ombra|Ali e fiamma|Oblò;f4f7fa b9cbe4 ff6b57 ffc845',
  'bird.linea': 'Uccello|Uccello;8fd3ff', 'mountain.linea': 'Montagna|Montagna;f5efe2', 'cup.linea': 'Tazza|Tazza;ffb48a', 'lion.linea': 'Leone|Leone;e9c46a',
  'tree.linea': 'Albero|Albero;a7e0b0', 'anchor.linea': 'Ancora|Ancora;8fd3ff', 'crown.linea': 'Corona|Corona;e9c46a',
  'lion.araldico': 'Leone rampante|Leone|Artigli e lingua;e9c169 f7ecd0', 'bird.araldico': 'Aquila ad ali aperte|Piume|Becco;e8edf2 e0a63a', 'key.araldico': 'Chiave|Chiave;f3dfa2',
  'anchor.araldico': 'Ancora|Ancora|Corda;f3e6c4 e2b85c', 'wheat.araldico': 'Covone|Spighe|Nastro;e3b04b d9523c',
  'tree.incisione': 'Albero|Carta|Inchiostro;f1e7d0 1d2a22', 'mountain.incisione': 'Montagna|Carta|Inchiostro;e6ebe4 1b3040', 'anchor.incisione': 'Ancora|Carta|Inchiostro;efe3c8 20303c',
  'lion.incisione': 'Leone|Carta|Inchiostro;f0dcb0 2a1a10', 'wheat.incisione': 'Pane e spighe|Carta|Inchiostro;f3dfb6 4a2712', 'waves.incisione': 'Onde|Carta|Inchiostro;e6ebe4 20303c',
  'crown.incisione': 'Corona|Carta|Inchiostro;f0dcb0 2a1a10', 'gear.incisione': 'Ingranaggio|Carta|Inchiostro;e4e7ea 1f2a36',
  'lion.mascotte': 'Leone|Pelo|Criniera|Muso e denti|Contorno;ffb629 e2541f fff4dc 2b120c', 'bird.mascotte': 'Testa d’aquila||Becco|Piume|Contorno;1c4fa0 ffb81c f4f8ff 101c3a',
  'rocket.mascotte': 'Razzo|Fusoliera|Punta e ali|Occhi e fiamma|Contorno;eef4ff ff4f3d ffffff 1a1f4a', 'drop.mascotte': 'Goccia|Goccia|Scarpe e lingua|Guanti e occhi|Contorno;35b6f2 ff6b4a ffffff 0d2b52',
  'cup.mascotte': 'Tazza|Tazza|Caffè e scarpe|Vapore, guanti e occhi|Contorno;2fbf9b 7a3d1e fff6e6 23160f', 'crown.mascotte': 'Corona|Oro|Gemme||Contorno;ffd84d 35b6f2 fff4dc 2b120c',
  'drop.sfumato': 'Goccia|Luce|Colore|Ombra|Riflesso;6fe3ff 1668e8 3a1fb8 ffffff', 'bird.sfumato': 'Colibrì|Testa e ali|Corpo e coda|Punte delle ali|Occhio;ff4f8b 8a2be2 ffb35c ffffff',
  'mark.sfumato': 'Girandola|Petali dispari|Petali pari|Ombra;ff7a3d e8306e 6a1fd0', 'mountain.sfumato': 'Montagna|Cielo in alto|Orizzonte|Monti|Sole;4b2f8f ff9e6d 5b2a7a fff1c4',
  'waves.sfumato': 'Onda|Cielo|Acqua|Cresta|Schiuma;1b3f8f 0a86c9 37d6c5 e9fff7',
  'house.negativo': 'Casa e chiave|Casa;ffd23f', 'mountain.negativo': 'Montagna e rondine|Montagna;f4f7fa', 'cup.negativo': 'Tazza e monti|Tazza;ff7a59', 'drop.negativo': 'Goccia e foglia|Goccia;39d98a',
  'lion.negativo': 'Leone nel sole|Leone;e8edf2', 'tree.negativo': 'Albero|Chioma;39d98a', 'rocket.negativo': 'Razzo nella luna|Luna;ffd23f',
  'mountain.scritta': 'Montagna|Monte|Neve;2fb5a8 ffffff;A;1.12', 'gear.scritta': 'Ingranaggio|Ruota|Dado;ff8a1f eef2f5;O;1.08', 'bird.scritta': 'Uccello|Ali e coda|Testa;5cc2ff ffffff;V;1.1',
  'cup.scritta': 'Tazza|Tazza|Caffè e vapore;ffe9d2 e0713a;U;1', 'rocket.scritta': 'Razzo|Fusoliera|Fiamma e oblò;ffffff ff4d5e;I;0.66', 'tree.scritta': 'Albero|Tronco|Chioma;f1e2c8 4fbf6a;T;1',
  'house.isometrico': 'Casa|Muri|Tetto|Porta e finestre|Prato;fff3e0 ff6b4a 2b3a67 58c08a', 'gear.isometrico': 'Ingranaggi|Ruota grande|Ruota piccola|Perno;4d8dff ffc53d ff6b57',
  'mountain.isometrico': 'Montagna|Prato e abeti|Roccia|Neve|Acqua e tronchi;6fc276 8b86a8 ffffff 2f8fd0', 'tree.isometrico': 'Albero|Chioma|Chioma chiara|Terra e tronco|Frutti;4fc36a 7fdc6a a8683a ff5d5d',
  'mark.isometrico': 'Blocco|Blocco|Barra;8c6bff 2ee6c8',
};

/** The colour people see in their minds when they hear the subject; the accent where a style leaves one free. */
export const NATURAL: Record<string, string> = Object.fromEntries((
  'airplane:3f8fe0 anchor:2f7fc4 apple:e0403a balance:3f7fd1 bear:b4602e bee:f0b52a beer:f0a326 bicycle:e4553c bird:e8a628 bolt:ffc52e book:3f7fb5 bridge:d9523c bull:c9402f butterfly:e2689a car:e2492f '
  + 'castle:8b7fb8 cat:e58a3a cheese:f0b93a chefHat:e4553c chilli:e23a2c cloud:5fb0ec cow:d98a6a crown:e6b93a cup:c9772b deer:b9763a dog:d9823b drop:3aa0e8 eagle:d9a23a elephant:7f9fc4 eye:2f9f8c '
  + 'factory:d9603c fish:3aa3c4 flame:f0602a fox:ee7a2c gear:e58a2c gem:4fc0e8 grapes:9058c0 hammer:e2602f heart:e5405a horse:b9693a house:d9483b iceCream:f08aa5 key:e0b040 laptop:4f7fe0 leaf:4fae5c '
  + 'lemon:f2cc2e lighthouse:e0483c lion:e2922b loaf:c98a45 mark:6f7bff moon:8fa4e8 mountain:3f9f8c octopus:d9507a olive:8fae4a owl:a8743a penguin:3f6fb0 pizza:e4552f planet:d97a4a robot:3fb5bf '
  + 'rocket:ee5540 rooster:d9402f rose:dd4a68 sailboat:2f8fc0 star:f2b92e sun:f2a62a sunflower:f0b428 tools:d8653b towers:4f86d9 tree:4fa35b truck:e4683a waves:2f8fd0 whale:3f86c9 wheat:d9a03a '
  + 'wine:b0304f wolf:7f93ab wrench:5f8fc0 acorn:b0743a balloon:e4557a basket:c98a45 bed:5f86c9 bell:e0b040 belltower:c9704a bigWave:2f8fd0 bow:c2407a bus:e8b030 button:d9507a cactus:4fa35b candle:f0a326 coins:e0ac34 columns:5f86b5 '
  + 'comb:3fa39a comet:f2a62a compass:d9483b dividers:3f7fd1 dress:c2407a glasses:3f8f9f gradCap:3f5fb5 handbag:b9503a hands:e58a5a hanger:9f5fb5 hat:a8503a heel:d23a5a hills:5fae5c hourglass:d9a03a jewel:4fc0d8 laurel:5a9f5a lotus:e07aa5 '
  + 'mask:d9483b medal:3f6fc9 openHand:e0905a padlock:3f86c9 palm:3f9f6a people:4f86d9 perfume:c26ac2 person:4f9fc9 petals:e06a8f pine:2f8f5a rain:4fa0e0 rainUmbrella:d9483b river:3f9fd0 road:e0a030 shamrock:3fa050 shieldCheck:3f7fc9 ship:3f7fb5 '
  + 'snowflake:6fc0e8 sprout:5fb04a storefront:d9603c suitcase:b9703a swallow:3f6fb0 tent:d97a3a train:c9483a trophy:e0b040 tulip:dd4a6a vault:5f7f9f volcano:e0552f'
).split(' ').map((pair) => { const [id, hex] = pair.split(':'); return [id!, `#${hex}`]; }));
