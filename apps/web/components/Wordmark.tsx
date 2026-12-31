/**
 * Streaming services' own wordmarks in one colour (public/wordmarks, mostly from the public-domain files on Wikimedia
 * Commons; those of smaller services, such as Sun NXT and hoichoi, from their own sites or
 * their TMDB artwork. BookMyShow: file by BMSvincent, CC BY-SA 4.0).
 * The logos belong to their owners; they are used only to say which service is meant. [name pattern, file, width, height,
 * colour of its app icon, height on the page in px]. The page heights are set by eye so the lettering looks equally big:
 * stacked or thin logos are taller, wide or heavy ones are shorter.
 */
const MARKS: [RegExp, string, number, number, string, number][] = [
  [/^netflix$/i, 'netflix', 310, 84, '#e50914', 27],
  [/^((amazon )?prime|amazon) video$/i, 'prime-video', 286, 90, '#0779ff', 32],
  [/^((jio|disney\+ )?hotstar|jiocinema)$/i, 'jiohotstar', 315, 83, '#1b1a7f', 32],
  [/^sony ?liv$/i, 'sonyliv', 179, 145, '#4a1a9e', 40],
  [/^zee5$/i, 'zee5', 179, 145, '#7a2bd0', 34],
  [/^apple tv\+?$/i, 'apple-tv', 236, 110, '#3a3a40', 31],
  [/^youtube$/i, 'youtube', 341, 76, '#ff0000', 25],
  [/^(amazon )?mx player$/i, 'mx-player', 325, 79, '#2f7fe6', 29],
  [/^aha$/i, 'aha', 221, 117, '#f46c33', 32],
  [/^discovery ?\+$/i, 'discovery-plus', 371, 69, '#2175d9', 26],
  [/^crunchyroll$/i, 'crunchyroll', 401, 64, '#ff5e00', 25],
  [/^mubi$/i, 'mubi', 293, 88, '#001489', 28],
  [/^tata play$/i, 'tata-play', 472, 55, '#e3007f', 18],
  [/^manoramamax$/i, 'manorama-max', 560, 46, '#2f1f66', 17],
  [/^plex$/i, 'plex', 237, 109, '#ebaf00', 29],
  [/^tubi( tv)?$/i, 'tubi', 298, 87, '#7408ff', 26],
  [/^curiosity ?stream$/i, 'curiosity-stream', 277, 95, '#f5b335', 31],
  [/^sun ?nxt$/i, 'sun-nxt', 203, 128, '#d81b46', 40],
  [/^epic ?on$/i, 'epic-on', 366, 71, '#7a22c9', 23],
  [/^shemaroo ?me$/i, 'shemaroome', 288, 91, '#e8501f', 33],
  [/^chaupal$/i, 'chaupal', 338, 76, '#e91b4a', 24],
  [/^disney ?(\+|plus)$/i, 'disney-plus', 217, 119, '#0b3a6f', 42],
  [/^(hbo )?max$/i, 'hbo-max', 235, 110, '#2b2bd6', 34],
  [/^hulu$/i, 'hulu', 282, 93, '#1ce783', 29],
  [/^paramount ?(\+|plus)$/i, 'paramount-plus', 204, 127, '#0064ff', 42],
  [/^mgm ?(\+|plus)$/i, 'mgm-plus', 248, 104, '#8a6a1f', 33],
  [/^britbox$/i, 'britbox', 325, 79, '#0e3a5c', 26],
  [/^acorn ?tv$/i, 'acorn-tv', 376, 69, '#1f7a5c', 24],
  [/^vimeo$/i, 'vimeo', 303, 86, '#17a8dd', 29],
  [/^now( tv)?$/i, 'now', 290, 90, '#00696e', 28],
  [/^canal ?\+$/i, 'canal-plus', 379, 69, '#3a3a40', 23],
  [/^bet ?(\+|plus)$/i, 'bet-plus', 288, 91, '#a5108f', 28],
  [/^broadwayhd$/i, 'broadwayhd', 261, 100, '#12806f', 32],
  [/^magellan ?tv$/i, 'magellantv', 228, 115, '#14606b', 38],
  [/^stingray$/i, 'stingray', 306, 86, '#0f7fc4', 28],
  [/^animax$/i, 'animax', 277, 95, '#0079c8', 30],
  [/^youtube premium$/i, 'youtube-premium', 363, 72, '#ff0000', 24],
  [/^lionsgate ?\+$/i, 'lionsgate-plus', 456, 57, '#00636f', 18],
  [/^facebook watch$/i, 'facebook-watch', 453, 57, '#1877f2', 20],
  [/^iflix$/i, 'iflix', 232, 112, '#e8161f', 34],
  [/^voot$/i, 'voot', 269, 97, '#6a0fd6', 31],
  [/^xbox live$/i, 'xbox-live', 397, 66, '#107c10', 21],
  [/^justwatch( tv beta)?$/i, 'justwatch', 409, 63, '#e0b11b', 20],
  [/^nick(elodeon)?( app)?$/i, 'nickelodeon', 183, 143, '#f56600', 46],
  [/^youku$/i, 'youku', 366, 71, '#ff0a6c', 23],
  [/^mewatch$/i, 'mewatch', 286, 90, '#d600d0', 30],
  [/^naver tv$/i, 'naver-tv', 423, 61, '#03a94d', 19],
  [/^dailywire( ?\+)?$/i, 'dailywire', 395, 65, '#3a3a40', 21],
  [/^hoichoi$/i, 'hoichoi', 328, 80, '#c8102e', 26],
  [/^bbc iplayer$/i, 'bbc-iplayer', 319, 81, '#e0337f', 26],
  [/^bbc player$/i, 'bbc-player', 435, 59, '#e0337f', 19],
  [/^gagaoolala$/i, 'gagaoolala', 370, 71, '#4a5fa8', 25],
  [/^ruutu$/i, 'ruutu', 250, 105, '#00837f', 36],
  [/^tv ?2 play$/i, 'tv2-play', 162, 161, '#f4281e', 42],
  [/^tencent (video|qq)$/i, 'tencent-video', 345, 76, '#0a7cff', 25],
  [/^vivaone$/i, 'vivaone', 198, 132, '#0596b8', 40],
  [/^wow presents plus$/i, 'wow-presents-plus', 216, 120, '#e06a00', 42],
  [/^lionsgate play$/i, 'lionsgate-play', 309, 84, '#0f5f63', 26],
  [/^hungama( play)?$/i, 'hungama', 312, 83, '#6a2fc4', 26],
  [/^bookmyshow$/i, 'bookmyshow', 305, 85, '#d8232f', 26],
  [/^eros ?now( select)?$/i, 'eros-now', 423, 61, '#0b7fc0', 19],
  [/^docubay$/i, 'docubay', 159, 164, '#c4161c', 44],
  [/^shorts ?tv$/i, 'shortstv', 411, 63, '#c8102e', 20],
  [/^kable ?one$/i, 'kableone', 439, 59, '#c4161c', 18],
  [/^namma ?flix$/i, 'nammaflix', 386, 68, '#c8102e', 21],
  [/^goldmines play$/i, 'goldmines-play', 225, 115, '#a8690a', 36],
  [/^jojo$/i, 'jojo', 281, 93, '#e8631a', 29],
  [/^ultra ?playbox$/i, 'ultraplaybox', 181, 144, '#0149c2', 44],
  [/^jallosh$/i, 'jallosh', 385, 68, '#7a2a8c', 21],
  [/^vrott$/i, 'vrott', 224, 117, '#5a2fc0', 36],
  [/^tiger ?tv$/i, 'tiger-tv', 349, 74, '#c4681a', 23],
  [/^ap international south cinema$/i, 'ap-international', 195, 133, '#3a3a40', 41],
  [/^nfdc$/i, 'nfdc', 218, 120, '#3a3a40', 37],
  [/^vi movies and tv$/i, 'vi-movies', 282, 92, '#e8202f', 29],
  [/^anime times$/i, 'anime-times', 146, 179, '#1f6fb8', 44],
  [/^asia premium$/i, 'asia-premium', 255, 102, '#3a3a40', 32],
  [/^amc ?(\+|plus)$/i, 'amc-plus', 224, 116, '#1a7a70', 36],
  [/^sony pictures$/i, 'sony-pictures', 128, 200, '#3a3a40', 44],
  [/^bbc kids$/i, 'bbc-kids', 194, 133, '#0a8f1f', 41],
  [/^cn rewind$/i, 'cn-rewind', 201, 130, '#3a3a40', 40],
  [/^channel k$/i, 'channel-k', 360, 72, '#b8202f', 22],
  [/^i ?wonder$/i, 'iwonder', 360, 72, '#1f3a6a', 22],
  [/^indieflix shorts$/i, 'indieflix-shorts', 335, 77, '#0f7a72', 24],
  [/^movie ?sphere ?\+?$/i, 'movie-sphere', 293, 89, '#b8208c', 28],
  [/^movie ?saints$/i, 'moviesaints', 439, 59, '#1a5f8c', 18],
  [/^(docalliance|da) ?films$/i, 'docalliance', 161, 161, '#3a3a40', 44],
  [/^cultpix$/i, 'cultpix', 343, 75, '#c8202f', 23],
  [/^takflix$/i, 'takflix', 150, 174, '#1d115e', 44],
  [/^docsville$/i, 'docsville', 350, 74, '#e8780a', 23],
  [/^filmzie$/i, 'filmzie', 448, 59, '#b88a0a', 18],
  [/^dekkoo$/i, 'dekkoo', 323, 81, '#c8303a', 25],
  [/^true story$/i, 'true-story', 475, 55, '#8a7a0a', 17],
  [/^eventive$/i, 'eventive', 360, 72, '#0a7fd0', 22],
  [/^shahid( vip)?$/i, 'shahid', 313, 83, '#0a9f7a', 26],
  [/^jolt( film)?$/i, 'jolt', 292, 88, '#424242', 27],
  [/^found ?tv$/i, 'found-tv', 282, 92, '#a8161c', 29],
  [/^stupid co$/i, 'stupid', 265, 99, '#c4489c', 31],
  [/^bloodstream$/i, 'bloodstream', 151, 173, '#b8161c', 44],
  [/^movieme$/i, 'movieme', 172, 150, '#4a4a7a', 44],
  [/^caixaforum ?\+$/i, 'caixaforum', 405, 65, '#180053', 20],
  [/^artiflix$/i, 'artiflix', 195, 134, '#3a3a40', 42],
  [/^artify$/i, 'artify', 171, 153, '#d87f00', 44],
  [/^brew$/i, 'brew', 295, 88, '#db4a2c', 27],
  [/^pijama films$/i, 'pijama-films', 265, 98, '#a8860a', 30],
];

/** Black or white in real life too (some on a dark coloured icon), so there is no colour to show. */
const PLAIN = [
  'apple-tv',
  'mubi',
  'hbo-max',
  'canal-plus',
  'broadwayhd',
  'naver-tv',
  'dailywire',
  'lionsgate-play',
  'kableone',
  'ap-international',
  'nfdc',
  'asia-premium',
  'sony-pictures',
  'cn-rewind',
  'docalliance',
  'artiflix',
  'ultraplaybox',
  'jallosh',
  'vrott',
  'channel-k',
  'iwonder',
  'moviesaints',
  'takflix',
  'jolt',
  'found-tv',
  'bloodstream',
  'movieme',
  'caixaforum',
];

/** Logos in a single colour: the one in MARKS is enough, without a colour file. */
const ONE_COLOUR = [
  'goldmines-play',
  'jojo',
  'tiger-tv',
  'vi-movies',
  'anime-times',
  'amc-plus',
  'bbc-kids',
  'indieflix-shorts',
  'movie-sphere',
  'cultpix',
  'docsville',
  'filmzie',
  'dekkoo',
  'true-story',
  'eventive',
  'shahid',
  'stupid',
  'artify',
  'brew',
  'pijama-films',
];

const find = (name: string) => MARKS.find(([re]) => re.test(name.trim()));

/** Same for two names of one service, such as "Prime Video" and "Amazon Prime Video". */
export const logoFile = (name: string) => find(name)?.[1];

/** The service's own colour, for the services that have a wordmark here. */
export const brandOf = (name: string) => find(name)?.[4];

/**
 * The logo in the text colour around it, at the size that matches the others. With `art`, the official colours are laid
 * over it (public/wordmarks/color) and show while the `.mark` or `.service-tile` around it is hovered. Parts that are black or white in the
 * real logo are left out of that layer, so they keep the text colour and stay readable on any background.
 */
export function Wordmark({ name, art = false }: { name: string; art?: boolean }) {
  const mark = find(name);
  if (!mark) return <span className="text-lg leading-tight font-extrabold tracking-tight">{name}</span>;
  const [, file, w, h, brand, size] = mark;
  const mask = `url(/wordmarks/${file}.webp) center / 100% 100% no-repeat`;
  return (
    <span
      role="img"
      aria-label={name}
      className="relative block max-w-full shrink-0 bg-current"
      style={{ width: Math.round((size * w) / h), aspectRatio: `${w} / ${h}`, mask, WebkitMask: mask }}
    >
      {art && !PLAIN.includes(file) && (
        <span
          className="mark-art"
          style={
            {
              '--art': ONE_COLOUR.includes(file) ? `linear-gradient(${brand}, ${brand})` : `url(/wordmarks/color/${file}.webp)`,
            } as React.CSSProperties
          }
        />
      )}
    </span>
  );
}

/** Best known in India first. */
const LOOP = [
  'Netflix',
  'Prime Video',
  'JioHotstar',
  'SonyLIV',
  'ZEE5',
  'Apple TV',
  'YouTube',
  'MX Player',
  'aha',
  'Discovery+',
  'Crunchyroll',
  'MUBI',
  'Sun NXT',
  'Hoichoi',
  'Lionsgate Play',
  'Hungama Play',
  'ShemarooMe',
  'Tata Play',
  'ManoramaMAX',
  'EPIC ON',
  'Chaupal',
  'Eros Now',
  'BookMyShow',
  'NammaFlix',
  'KableOne',
  'DocuBay',
  'ShortsTV',
  'Plex',
  'Tubi',
  'Curiosity Stream',
  'BBC Player',
  'GagaOOLala',
  'Tencent Video',
  'Disney+',
  'HBO Max',
  'Hulu',
  'Paramount+',
  'MGM+',
  'BritBox',
  'Acorn TV',
  'Canal+',
  'BroadwayHD',
  'MagellanTV',
  'Stingray',
  'Animax',
  'Vimeo',
];

/** Endless strip of wordmarks in the footer. The list is there twice and moves by half its width, so the loop has no seam. */
export function WordmarkLoop() {
  return (
    <div className="overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_8%,#000_92%,transparent)]">
      <ul className="animate-marquee flex w-max items-center">
        {[...LOOP, ...LOOP].map((name, i) => (
          <li key={i} aria-hidden={i >= LOOP.length} className="px-6 sm:px-8">
            <span className="mark block py-3 hover:text-black">
              <Wordmark name={name} art />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
