/** Foto segnaposto (Unsplash) per le sezioni editoriali, finché non ci sono quelle della struttura. */
const u = (id: string, w = 1800) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=75`;

export const PHOTOS = {
  hero: u("1499002238440-d264edd596ec", 2400),
  vineyard: u("1464638681273-0962e9b53566"),
  vineyardRows: u("1560493676-04071c5f467b"),
  wineView: u("1506377247377-2a5b3b417ebb"),
  wellness: u("1600334129128-685c5582fd35"),
  bike: u("1485965120184-e220f721d03e"),
  bikeLight: u("1571068316344-75bc76f77890"),
  yoga: u("1544367567-0f2fcb009e0b"),
  training: u("1517836357463-d25dfeac3438"),
  herbs: u("1596040033229-a9821ebd058d"),
  oil: u("1608571423902-eed4a5ad8108"),
  honey: u("1471943311424-646960669fbc"),
} as const;
