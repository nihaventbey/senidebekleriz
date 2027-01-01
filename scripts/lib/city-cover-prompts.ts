import { turkeyCities, type TurkeyCity } from "../../data/turkey-cities";

const STYLE_CORE =
  "Warm editorial architectural travel collage illustration in refined fine-art magazine cover style, rich painterly gouache and ink-wash texture with subtle tactile cotton paper grain, seamless organic blending of iconic cultural landmarks and landscape silhouettes with flowing painterly transitions, full-bleed edge-to-edge 16:9 widescreen composition.";

const STRICT_NEGATIVES =
  "STRICT NEGATIVES: NO text, NO typography, NO letters, NO numbers, NO signage, NO captions, NO watermarks, NO logos, NO frames, NO white borders, NO margins, NO split-screen hard white grid lines, NO comic bubbles, NO modern tourists posing for selfies.";

const REGION_PALETTES: Record<string, string> = {
  Marmara:
    "Twilight indigo sea mist, warm golden-amber lantern glow, slate blue rooftops, terracotta domes, sunlit ivory limestone.",
  Ege:
    "Sun-drenched Aegean cobalt blue, bleached limestone white, muted terracotta tiles, olive-sage green, warm late-afternoon honey light.",
  Akdeniz:
    "Luminous turquoise Mediterranean coast, sunlit ochre cliffstone, warm coral bougainvillea, deep pine shadow, golden-hour glow.",
  "İç Anadolu":
    "Warm Anatolian steppe ochre, dusty apricot sunset sky, pale travertine stone, deep cedar brown, quiet museum-amber light.",
  "Karadeniz":
    "Deep emerald misty highlands, slate-teal Black Sea horizon, warm walnut timber mansions, soft pearly cloudlight, copper twilight accents.",
  "Doğu Anadolu":
    "Crisp alpine amber dusk, weathered basalt and rose-tuff stone, cool snow-peak blue shadows, burnished copper and warm twilight gold.",
  "Güneydoğu Anadolu":
    "Golden Mesopotamian honey sandstone, deep twilight plum sky, warm apricot sunset horizon, antique bronze and desert sienna tones.",
};

const CITY_LANDMARKS: Record<string, { scene: string; palette?: string }> = {
  adana: {
    scene:
      "Roman Taşköprü sixteen-arch stone bridge spanning the shimmering Seyhan River, graceful Sabancı Central Mosque minarets reflected in calm water, warm palm-lined riverfront boulevard, distant Taurus mountain peaks.",
  },
  adiyaman: {
    scene:
      "Colossal weathered stone heads and seated deities of Mount Nemrut silhouetted against a dramatic amber sunrise sky, terraced ancient Commagene summit stones, sweeping golden valley clouds far below.",
  },
  afyonkarahisar: {
    scene:
      "Dramatic volcanic rock fortress of Afyonkarahisar Castle soaring above historic Ottoman timber-and-stone houses, ancient Phrygian rock-cut facade carvings in warm canyon cliffs, golden mist rolling over thermal plains.",
  },
  agri: {
    scene:
      "Majestic snow-capped silhouette of Mount Ararat rising behind the ornate red-and-cream carved sandstone arches and dome of Ishak Pasha Palace, sweeping highland steppe glowing in rose-gold dusk.",
  },
  amasya: {
    scene:
      "Row of graceful Ottoman Yalıboyu timber mansions overhanging the emerald Yeşilırmak River, illuminated ancient Pontic rock-cut royal tombs carved high into dramatic sheer limestone cliffs, stone arched bridge.",
  },
  ankara: {
    scene:
      "Monumental travertine colonnades of Anıtkabir, terracotta rooftops and timber-framed houses of historic Ankara Kale citadel on the ridge, golden Anatolian Hittite sun-disc motif faintly echoed in warm twilight clouds, classical stone arches of early Republican Ulus.",
    palette:
      "Warm Anatolian sandstone ochre, burnt terracotta, deep slate twilight blue, soft golden-hour sunlight.",
  },
  antalya: {
    scene:
      "Sunlit historic Kaleiçi harbor with red-tiled Ottoman roofs and fluted Yivli Minare tower, ancient Roman marble arches of Hadrian's Gate, cascading travertine waterfall plunging into turquoise Mediterranean cliffside waters.",
  },
  artvin: {
    scene:
      "Dramatic emerald-green Kaçkar mountain peaks shrouded in drifting silver mist, steep stone bridge crossing the wild turquoise Çoruh River gorge, traditional wooden Black Sea mountain houses nestled in lush terraced forests.",
  },
  aydin: {
    scene:
      "Sunlit classical marble library colonnade and grand amphitheater of ancient Aegean ruins, winding Büyük Menderes olive-grove valley, warm fig orchards and distant silver coastal ridges under honeyed golden light.",
  },
  balikesir: {
    scene:
      "Golden cobbled lanes and stone Greek-Ottoman neo-classical houses of Cunda Island, coastal bay dotted with calm wooden sailboats, pine-clad peaks of Mount Ida (Kazdağları) glowing behind sunlit ancient stone windmills.",
  },
  bilecik: {
    scene:
      "Tranquil Ottoman stone dome and shaded courtyard of Sheikh Edebali tomb complex overlooking green river hills, winding historic valley path in Söğüt, delicate early-morning mist rising between cypress silhouettes.",
  },
  bingol: {
    scene:
      "Highland glacial lakes gleaming turquoise among dramatic volcanic mountain peaks, floating green moss island on calm mountain water, serene golden sunrise stretching across misty Eastern Anatolian plateaus.",
  },
  bitlis: {
    scene:
      "Ancient Seljuk Ahlat carved red-tuff tombstones standing sentinel before the deep sapphire expanse of Lake Van, volcanic crater rim of Mount Nemrut in misty twilight, terraced stone medieval castle houses along a gorge.",
  },
  bolu: {
    scene:
      "Mirror-still emerald lakes of Yedigöller reflecting blazing autumn beech and pine foliage, serene lakeside wooden pier, misty forested mountain ridges of Abant glowing in soft golden morning light.",
  },
  burdur: {
    scene:
      "Luminous pale mineral shorelines and vivid turquoise water of Lake Salda, softly framed alongside the classical Antonine Nymphaeum stone colonnade and terraced theater of ancient Sagalassos perched high in misty mountain peaks.",
  },
  bursa: {
    scene:
      "Turquoise tiled arches and graceful silhouette of Green Tomb (Yeşil Türbe), grand multi-domed stone arches of Ulu Cami, snow-dusted slopes of Mount Uludağ towering behind historic timber Ottoman village houses of Cumalıkızık.",
  },
  canakkale: {
    scene:
      "Ancient limestone bastions and terraced walls of Troy overlooking golden wheat hills, serene sapphire Dardanelles strait at sunset, historic coastal watchtower and sunlit island hills of Bozcaada with old stone windmills.",
  },
  cankiri: {
    scene:
      "Ancient weathered rock-cut tombs etched into amber hillside cliffs, sweeping evergreen pine forests of Mount Ilgaz dusted with alpine mist, serene historic stone courtyard and Seljuk minaret beneath warm Central Anatolian sky.",
  },
  corum: {
    scene:
      "Monumental carved Hittite Lion Gate stones of ancient Hattusa rising from golden Anatolian steppe grass, weathered bronze-age sanctuary reliefs in soft rock cliffs, warm ochre horizon stretching toward distant highlands.",
  },
  denizli: {
    scene:
      "Cascading white travertine limestone thermal terraces of Pamukkale filled with luminous sky-blue pools, classical Roman colonnaded street and stone amphitheater of Hierapolis perched gracefully above the misty sunlit valley.",
  },
  diyarbakir: {
    scene:
      "Monumental dark basalt city walls and sculpted medieval towers sweeping above lush emerald Hevsel Gardens, multi-arched Ten-Eyed Stone Bridge crossing the sunlit Tigris River, warm dusk light over historic courtyard mosques.",
  },
  edirne: {
    scene:
      "Soaring slender minarets and grand central dome of Selimiye Mosque glowing in warm sunset amber, elegant multi-arched Ottoman Meriç stone bridge reflecting in calm golden river waters, historic brick caravanserai courtyard.",
  },
  elazig: {
    scene:
      "Dramatic limestone cliff fortress of Harput Castle overlooking sweeping golden plains and shimmering Keban reservoir waters, leaning historic brick minaret, warm sunset light across terraced stone hilltop lanes.",
  },
  erzincan: {
    scene:
      "Turquoise cascade of Girlevik Waterfall plunging through mossy canyon cliffs, rugged snow-streaked Munzur mountain peaks rising behind winding Euphrates valley terraces, warm golden-hour canyon shadow.",
  },
  erzurum: {
    scene:
      "Iconic twin fluted turquoise-tiled minarets and richly carved stone portal of Çifte Minareli Medrese, snow-crowned Palandöken alpine ridge behind dark stone Seljuk domes, crisp rose-gold mountain twilight.",
  },
  eskisehir: {
    scene:
      "Curving historic pastel timber-and-bay-window Ottoman houses of Odunpazarı winding uphill, tranquil stone bridges spanning the glowing Porsuk River canal at dusk, graceful carved white meerschaum-inspired modern cultural museum curves.",
  },
  gaziantep: {
    scene:
      "Illuminated ancient stone citadel crowning a hill above warm honey-limestone courtyards, shimmering antique turquoise-and-gold Roman mosaic floor motifs echoing classical Zeugma arches, arched historic copper-market bazaar lanes.",
  },
  giresun: {
    scene:
      "Lush emerald green island emerging from misty sapphire Black Sea waves, terraced hazelnut orchards climbing dramatic steep coastal cliffs, weathered hilltop stone fortress overlooking calm sunset waters.",
  },
  gumushane: {
    scene:
      "Stone terraced historic Greek mansions of Santa clinging to misty alpine slopes, dramatic limestone stalactite cavern entrance illuminated softly, pine-clad Eastern Black Sea highland valleys under golden clouds.",
  },
  hakkari: {
    scene:
      "Towering jagged glacial peaks and icy blue valleys of Cilo-Sat mountains rising steeply above emerald alpine meadows, ancient stone mountain bridge spanning a rushing clear canyon river in crisp twilight light.",
  },
  hatay: {
    scene:
      "Ancient stone facade of St. Pierre rock church carved into sunlit Mount Staurin cliffs, luminous geometric ancient mosaic archway tones blended with warm Antioch terracotta courtyard houses and cypress hills at dusk.",
  },
  isparta: {
    scene:
      "Sweeping rolling violet lavender fields and soft blush rose terraces sloping gracefully down toward the mirror-calm sapphire waters of Lake Eğirdir with its slender rocky island peninsula and misty mountain ridge.",
  },
  istanbul: {
    scene:
      "Iconic silhouette of Hagia Sophia grand dome and slender minarets across the shimmering twilight Bosphorus, slender arched Galata Tower crowning steep warm terracotta hills, historic ferry gliding past crimson-gold waterfront mansions.",
    palette:
      "Twilight indigo and slate-blue Bosphorus waters, warm golden lantern amber, dusty rose sunset sky, terracotta domes, sunlit ivory limestone.",
  },
  izmir: {
    scene:
      "Ornate arched stone Clock Tower rising gracefully over sunlit palm-lined Kordon promenade, shimmering turquoise Aegean bay with gentle ferries, ancient terracotta-roofed Kadifekale hillside overlooking distant classical marble columns.",
    palette:
      "Sun-drenched Aegean cerulean and sapphire sea, warm ivory limestone, coral-terracotta tiles, muted olive sage, honeyed late-afternoon glow.",
  },
  kars: {
    scene:
      "Monumental rose-tuff medieval stone churches and ruined arches of ancient Ani standing over a windswept golden canyon, snow-dusted basalt Baltic-style neoclassical facades glowing softly below Kars Castle hill.",
  },
  kastamonu: {
    scene:
      "Steep timber-balconied Ottoman mansions framed against forested hills beneath dramatic hilltop stone castle, delicate emerald mountain canyon mist of Valla Gorge, historic stone arched bridge glowing in morning light.",
  },
  kayseri: {
    scene:
      "Snow-crowned volcanic cone of Mount Erciyes towering majestically above warm carved basalt Seljuk domes and conical kümbet tombs, sunlit stone courtyard portal of historic Hunat Hatun complex, golden plateau light.",
  },
  kirklareli: {
    scene:
      "Misty flooded primeval floodplain forest of İğneada Longoz reflected in glass-calm water, pale golden limestone arches of Dupnisa canyon cave entrance, serene emerald rolling hills of Strandja mountains at sunrise.",
  },
  kirsehir: {
    scene:
      "Turquoise-tiled historic Seljuk dome and carved stone astronomical portal of Cacabey Medrese, quiet Anatolian sunlit courtyard surrounded by golden wheat hills and slender cypress trees under soft amber skies.",
  },
  kocaeli: {
    scene:
      "Tranquil mirror-like Lake Sapanca reflecting misty green forested hills of Kartepe, graceful coastal Ottoman wooden museum mansion overhanging calm blue gulf waters, golden twilight glow across pine-clad ridges.",
  },
  konya: {
    scene:
      "Iconic fluted turquoise-tiled conical dome of Mevlana Museum soaring above warm brick arcades and shaded rose courtyard, sweeping golden Anatolian plains, delicate swirling painterly light lines echoing classical Seljuk geometric stone carvings.",
  },
  kutahya: {
    scene:
      "Ornate cobalt-blue and turquoise İznik-Kütahya ceramic tile arches seamlessly framing historic wooden Ottoman mansions, towering Corinthian marble columns of ancient Aizanoi temple rising over a serene stone-bridged river.",
  },
  malatya: {
    scene:
      "Ancient sun-baked mudbrick palace walls and monumental courtyard ridges of Arslantepe Höyük silhouetted against golden apricot orchards, dramatic Euphrates canyon cliffs and warm amber twilight hills.",
  },
  manisa: {
    scene:
      "Monumental marble Ionic columns of the Temple of Artemis at ancient Sardis bathed in golden-hour glow, soaring cliffside slopes of Mount Spil rising behind historic twin-domed Ottoman stone mosque.",
  },
  kahramanmaras: {
    scene:
      "Dramatic stone walls of historic Kahramanmaraş Castle overlooking warm copper-artisan bazaar rooftops, turquoise mountain reservoir lake framed by dramatic green Taurus ridges in luminous Mediterranean dusk.",
  },
  mardin: {
    scene:
      "Cascading golden honey-limestone hillside houses and carved ornate arched terraces stacked steeply down a cliff, fluted domes and stone towers of Zinciriye Medrese glowing against an endless vast dusk-lit Mesopotamian plain.",
    palette:
      "Warm honey sandstone, burnished apricot gold, deep twilight plum-violet sky, antique bronze and sienna shadows.",
  },
  mugla: {
    scene:
      "Whitewashed coastal stone houses cascading toward turquoise Aegean-Mediterranean coves, ancient Lycian rock-cut temple tombs carved into soaring sheer cliffs above calm emerald waters, graceful coastal castle silhouette at dusk.",
  },
  mus: {
    scene:
      "Graceful ancient stone multi-arched Murat Bridge crossing a shimmering sunlit valley river, sweeping highland plains framed by gentle purple mountain silhouettes and delicate wild crimson tulip tones in foreground meadow.",
  },
  nevsehir: {
    scene:
      "Surreal honey-pink volcanic fairy chimneys and sculpted rock-cut canyon dwellings of Cappadocia, sweeping twilight-to-dawn sky softly dotted with distant warm glowing hot-air balloons drifting calmly above deep ochre valleys.",
  },
  nigde: {
    scene:
      "Jagged dramatic snow-dusted alpine peaks of Aladağlar glowing pink in twilight, weathered golden-stone Seljuk tomb arches and historic citadel ridge overlooking quiet terraced orchard valleys.",
  },
  ordu: {
    scene:
      "Sweeping coastal headland of Yason Burnu with its serene stone coastal church perched above deep sapphire Black Sea waves, endless rolling emerald terraced hills descending gracefully from misty Boztepe heights.",
  },
  rize: {
    scene:
      "Dramatic medieval stone fortress of Zilkale perched boldly atop a sheer mossy cliff in the misty Fırtına Valley, lush terraced emerald tea plantations curving over steep cloud-draped mountain ridges, arched stone river bridge.",
  },
  sakarya: {
    scene:
      "Tranquil emerald waters of Lake Sapanca and winding sunlit Sakarya River framed by lush misty chestnut and pine forests, historic carved stone Justinianus multi-arch bridge glowing softly in amber morning light.",
  },
  samsun: {
    scene:
      "Sweeping deep-blue Black Sea shoreline horizon, graceful historic pier extending into calm golden dawn water, lush pine-draped coastal ridges and dramatic limestone river canyon vistas in balanced painterly harmony.",
  },
  siirt: {
    scene:
      "Sweeping dramatic limestone canyon walls of Botan Valley soaring above a glowing emerald-green winding river, warm honey-stone minaret tower and ancient hilltop stone terraces bathed in quiet golden dusk.",
  },
  sinop: {
    scene:
      "Slender emerald headland curving out into luminous cerulean Black Sea waters, rugged weathered medieval stone bastion walls hugging the cliffside harbor, distant pale coastal lighthouse silhouette under golden-silver northern sky.",
  },
  sivas: {
    scene:
      "Masterfully carved golden sandstone astronomical portal and sculpted Seljuk reliefs of Divriği Great Mosque blending with twin slender brick minarets of Gök Medrese, calm highland plateau light and cool slate-blue twilight sky.",
  },
  tekirdag: {
    scene:
      "Sunlit terraced coastal hillside vineyards sloping gracefully toward the shimmering blue Sea of Marmara, serene wooden coastal houses and distant gentle rolling hills glowing in warm golden afternoon light.",
  },
  tokat: {
    scene:
      "Dramatic hilltop stone fortress of Tokat Castle crowning steep rocky cliffs above terracotta-roofed timber Ottoman mansions, delicate multi-arched stone bridge and warm botanical garden courtyard tones.",
  },
  trabzon: {
    scene:
      "Iconic white-walled Sümela Monastery clinging miraculously to a vertical mist-draped granite cliff above deep emerald pine forest, elegant pale coastal stone villa dome and serene twilight Black Sea bay silhouette.",
  },
  tunceli: {
    scene:
      "Crystal-clear turquoise mountain river rushing through dramatic granite canyon cliffs of Munzur Valley, rugged alpine peaks dusted with silver snow, lush wildflower mountain meadows under crisp glowing twilight.",
  },
  sanliurfa: {
    scene:
      "Ancient carved T-shaped limestone megalithic pillars of Göbeklitepe glowing softly at golden sunrise, serene turquoise reflecting pool of Balıklıgöl framed by warm stone arcades, iconic beehive adobe domes of Harran in desert haze.",
  },
  usak: {
    scene:
      "Sweeping dramatic tiered ochre rock canyon walls of Ulubey Canyon carved deep into golden Anatolian plateau, graceful curved stone bridge, warm antique crimson-and-ochre woven geometric rug textures echoed subtly in the canyon strata.",
  },
  van: {
    scene:
      "Ornate amber-tuff carved reliefs and conical dome of Akdamar Island Church emerging from luminous deep-cobalt Lake Van waters, towering snow-dusted volcanic peaks and rugged cliffside walls of ancient Urartian Van Castle at dusk.",
  },
  yozgat: {
    scene:
      "Ancient towering pine silhouettes of Çamlık highland park glowing in golden late-afternoon light, graceful cream-stone classical clock tower and serene Anatolian steppe ridge beneath warm amber sky.",
  },
  zonguldak: {
    scene:
      "Dramatic mossy limestone cliffs of the Western Black Sea plunging into emerald-teal sea waves, glowing ancient coastal sea-cave arches, historic stone viaduct framing lush forest canopy under crisp pearly twilight.",
  },
  aksaray: {
    scene:
      "Deep emerald rock-cut gorge of Ihlara Valley lined with towering volcanic canyon walls and ancient cave-church arches, graceful winding silver stream beneath slender snow-capped Mount Hasan volcano in golden dawn.",
  },
  bayburt: {
    scene:
      "Sweeping medieval stone bastion walls of Bayburt Castle crowning a rugged ridge above the curving Çoruh River, crisp alpine blue shadows across Eastern highland plateaus and historic stone mansion courtyard.",
  },
  karaman: {
    scene:
      "Warm honey-stone arches and ornate geometric carved portal of medieval Karaman madrasah, sweeping golden Taurus highland ridge and sunlit courtyard plane trees under quiet rose-gold Central Anatolian dusk.",
  },
  kirikkale: {
    scene:
      "Wide winding silver curve of the Kızılırmak River gliding gently through sun-washed golden Anatolian steppe hills, graceful arched historic stone river bridge and warm twilight sky.",
  },
  batman: {
    scene:
      "Ancient carved golden limestone cliff arches and medieval citadel bridge pillars of Hasankeyf rising majestically above luminous twilight Tigris river waters, sweeping Mesopotamian mesa ridges in amber-violet dusk.",
  },
  sirnak: {
    scene:
      "Majestic dramatic terraced ridges of Mount Cudi and rugged sunlit alpine peaks soaring above misty emerald highland valleys, ancient carved stone mountain bridge bathed in crisp golden dawn.",
  },
  bartin: {
    scene:
      "Picturesque twin crescent bays and pastel wooden waterfront houses of Amasra hugging a lush green rocky headland, ancient Roman stone bridge crossing to a cypress-crowned island castle over glowing sapphire Black Sea.",
  },
  ardahan: {
    scene:
      "Mirror-still sapphire waters of Lake Çıldır reflecting snow-capped highland horizons, weathered basalt medieval castle overlooking wild green alpine plateaus, serene crisp rose-gold northern twilight.",
  },
  igdir: {
    scene:
      "Soaring monumental snow-crowned cone of Mount Ararat dominating the horizon above lush sunlit apricot orchards and tranquil winding Aras steppe river meadows glowing in golden dusk.",
  },
  yalova: {
    scene:
      "Delicate coastal white timber pavilion nestled among ancient overarching green plane trees beside calm sapphire Sea of Marmara, serene mist-softened thermal forest hills glowing in morning sunlight.",
  },
  karabuk: {
    scene:
      "Iconic hillside sea of preserved white-and-dark-timber Safranbolu Ottoman mansions with red-tiled pitched roofs cascading into a misty stone canyon valley, warm golden lantern light along cobbled courtyard streets.",
  },
  kilis: {
    scene:
      "Ancient pale honey-limestone Ottoman mosque domes and arched courtyard caravanserai framed by sweeping terraced olive groves bathed in warm southern Mediterranean-Mesopotamian golden-hour light.",
  },
  osmaniye: {
    scene:
      "Ancient sculpted basalt Hittite gate reliefs of Karatepe-Aslantaş emerging peacefully among lush emerald pine forest hillsides above a shimmering turquoise reservoir lake and distant Amanos peaks.",
  },
  duzce: {
    scene:
      "Graceful cascading woodland waterfall of Güzeldere tumbling through deep emerald beech forest ravines, calm misty Black Sea coastal curve of Akçakoca with weathered stone castle silhouette at twilight.",
  },
};

export type CityCoverPrompt = {
  city: TurkeyCity;
  plateStr: string;
  prompt: string;
};

export function buildCityCoverPrompt(city: TurkeyCity): CityCoverPrompt {
  const plateStr = String(city.plate).padStart(2, "0");
  const entry = CITY_LANDMARKS[city.slug];
  const palette =
    entry?.palette ||
    REGION_PALETTES[city.region] ||
    REGION_PALETTES["İç Anadolu"];

  const scene =
    entry?.scene ||
    `Iconic historic architecture, heritage stone landmarks, regional landscapes, and atmospheric natural silhouettes representing ${city.name}, ${city.region} region of Turkey.`;

  const prompt = [
    `${STYLE_CORE}`,
    `Subject: Cultural & architectural portrait of ${city.name}, Turkey.`,
    `Key landmarks seamlessly blended in one continuous atmospheric composition: ${scene}`,
    `Color palette & lighting: ${palette}`,
    `Composition notes: Leave the bottom-left and bottom-right corners calm and slightly darker with soft painterly sky, water, or shadow washes (no busy focal objects right on the bottom corners). Keep upper center sky open and serene.`,
    STRICT_NEGATIVES,
  ].join("\n");

  return { city, plateStr, prompt };
}

export function getAllCityCoverPrompts(): CityCoverPrompt[] {
  return turkeyCities.map(buildCityCoverPrompt);
}
