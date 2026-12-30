import * as THREE from 'three';
import { makeRng } from './textures.js';

// 14 curated public-domain museum masterworks (Art Institute of Chicago Open Access)
export const MUSEUM_CATALOG = [
  {
    file: './art/art_01.jpg',
    width: 768,
    height: 636,
    title: 'Shipwreck',
    artist: 'After Eugène Isabey, 19th century',
    note: 'Salt rime clings to the lower gilded molding; the third keeper swore he watched this very hull break across Blackreef.',
  },
  {
    file: './art/art_02.jpg',
    width: 768,
    height: 497,
    title: 'Barks Fleeing Before the Storm',
    artist: 'Jules Dupré, 1870–75',
    note: 'Painted in brooding chiaroscuro as dark northern squalls swallow the battered masts.',
  },
  {
    file: './art/art_03.jpg',
    width: 768,
    height: 579,
    title: 'In the Sea',
    artist: 'Arnold Böcklin, 1883',
    note: 'Found rolled tightly inside a wax-sealed brass tube at dead low tide—something ancient turns beneath the swell.',
  },
  {
    file: './art/art_04.jpg',
    width: 705,
    height: 768,
    title: 'Old Man with a Gold Chain',
    artist: 'Rembrandt van Rijn, 1631',
    note: 'Hung near the lower landing by Keeper Alistair; his shadowed eyes seem to follow every swing of your lantern.',
  },
  {
    file: './art/art_05.jpg',
    width: 768,
    height: 593,
    title: 'Fishing Boats in Heavy Surf',
    artist: 'J.M.W. Turner, 1837–38',
    note: 'Violent impasto brushwork captures silver spray exploding over hidden coastal reefs.',
  },
  {
    file: './art/art_06.jpg',
    width: 768,
    height: 539,
    title: 'The Gulf of Salerno by Moonlight',
    artist: 'Joseph Wright of Derby, 1783–85',
    note: 'Cold silver moonlight cuts across black sea-caves and jagged promontory crags.',
  },
  {
    file: './art/art_07.jpg',
    width: 768,
    height: 507,
    title: 'Nocturne: Blue and Gold',
    artist: 'James McNeill Whistler, 1872',
    note: 'A haunting midnight harbor where distant amber beacon lights bleed into indigo mist.',
  },
  {
    file: './art/art_08.jpg',
    width: 768,
    height: 353,
    title: 'The Eruption of Vesuvius',
    artist: 'Pierre-Jacques Volaire, 1771',
    note: 'Molten crimson reflections burn across black nocturnal water—the carved gold frame feels faintly warm.',
  },
  {
    file: './art/art_09.jpg',
    width: 520,
    height: 768,
    title: 'The Girl by the Window',
    artist: 'Edvard Munch, 1893',
    note: 'A solitary silhouette peers out into blue-black storm light from a tall tower casement.',
  },
  {
    file: './art/art_10.jpg',
    width: 661,
    height: 768,
    title: "Interior of St. Mark's, Venice",
    artist: 'David Dalhoff Neal, 1869',
    note: 'Vaulted arches drown in gilded gloom; fishermen whisper that bronze bells still toll beneath Blackreef.',
  },
  {
    file: './art/art_11.jpg',
    width: 768,
    height: 529,
    title: 'Tempest at Sea',
    artist: 'Heinrich Jansen, c. 1650',
    note: 'Towering dark Baroque waves heave a frail timber vessel straight toward the coastal crags.',
  },
  {
    file: './art/art_12.jpg',
    width: 768,
    height: 456,
    title: 'Rocks at the Lighthouse, Biarritz',
    artist: 'Joaquín Sorolla y Bastida, 1906',
    note: 'Foaming Atlantic surf hammers the dark rock promontory beneath a solitary sea beacon.',
  },
  {
    file: './art/art_13.jpg',
    width: 640,
    height: 768,
    title: 'Moonrise',
    artist: 'George Inness, 1891',
    note: 'A ghostly moon lifts through bruised storm clouds over desolate dark waters.',
  },
  {
    file: './art/art_14.jpg',
    width: 768,
    height: 509,
    title: 'The Storm',
    artist: 'George Inness, 1876',
    note: 'Electric storm-light breaks across a blackened horizon moments before the gale strikes.',
  },
];

export async function loadMuseumPaintings(maxAniso = 8) {
  const loader = new THREE.TextureLoader();
  const loaded = await Promise.all(
    MUSEUM_CATALOG.map(
      (entry) =>
        new Promise((resolve, reject) => {
          loader.load(
            entry.file,
            (texture) => {
              texture.colorSpace = THREE.SRGBColorSpace;
              texture.anisotropy = maxAniso;
              texture.needsUpdate = true;
              resolve({ ...entry, texture });
            },
            undefined,
            reject
          );
        })
    )
  );
  return loaded;
}

export function shuffleMuseumPaintings(paintingsList, seed) {
  const r = makeRng(seed ^ 0x51a7b3);
  const arr = paintingsList.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
