import type { PlaceKey } from './videos';

/* ------------------------------------------------------------------ */
/* Guides                                                              */
/* ------------------------------------------------------------------ */

export type GuideId = 'minji' | 'park' | 'kim' | 'jun' | 'oh';
export type Gesture = 'bow' | 'wave' | 'heart' | 'point' | 'none';

export interface Persona {
  id: GuideId;
  name: string;
  nativeName: string;
  role: string;
  intro: { ko: string; rom: string; en: string };
  colors: { top: string; trim: string; bottom: string; hair: string; skin: string };
  hair: 'bob' | 'short' | 'bun' | 'cap' | 'diver';
}

export const GUIDES: Record<GuideId, Persona> = {
  minji: {
    id: 'minji',
    name: 'Minji',
    nativeName: '민지',
    role: 'University student & local guide',
    intro: { ko: '안녕하세요! 저는 민지예요. 오늘 같이 걸어요!', rom: 'Annyeonghaseyo! Jeoneun Minji-yeyo. Oneul gachi georeoyo!', en: 'Hi! I’m Minji. Let’s walk together today!' },
    colors: { top: '#8fd1bf', trim: '#e5533d', bottom: '#2b3a55', hair: '#1c1c22', skin: '#f1c9a5' },
    hair: 'bob',
  },
  park: {
    id: 'park',
    name: 'Mr. Park',
    nativeName: '박 선생님',
    role: 'Palace historian',
    intro: { ko: '반갑습니다. 저는 박 선생님입니다. 서울의 역사를 알려 드릴게요.', rom: 'Bangapseumnida. Jeoneun Bak seonsaengnimimnida. Seoul-ui yeoksareul allyeo deurilgeyo.', en: 'Pleased to meet you. I’m Mr. Park — I’ll tell you Seoul’s history.' },
    colors: { top: '#3d4a6b', trim: '#f0c05a', bottom: '#2a2a2a', hair: '#3a3a3a', skin: '#e8bd98' },
    hair: 'short',
  },
  kim: {
    id: 'kim',
    name: 'Auntie Kim',
    nativeName: '김 이모',
    role: 'Tteokbokki vendor & food expert',
    intro: { ko: '어서 오세요! 배고프죠? 이모가 맛집 다 알려 줄게요!', rom: 'Eoseo oseyo! Baegopeujyo? Imoga matjip da allyeo julgeyo!', en: 'Welcome! Hungry? Auntie will show you all the best food spots!' },
    colors: { top: '#e5533d', trim: '#ffffff', bottom: '#4a3b2a', hair: '#2a2220', skin: '#eec39e' },
    hair: 'bun',
  },
  jun: {
    id: 'jun',
    name: 'Jun',
    nativeName: '준',
    role: 'Hongdae street musician',
    intro: { ko: '안녕하세요! 저는 홍대에서 버스킹하는 준이에요. 노래 들으러 왔어요?', rom: 'Annyeonghaseyo! Jeoneun Hongdae-eseo beoseukinghaneun Jun-ieyo. Norae deureureo wasseoyo?', en: 'Hi! I’m Jun, I busk in Hongdae. Came to hear some music?' },
    colors: { top: '#1f2937', trim: '#f0c05a', bottom: '#3b5bdb', hair: '#2a2a2a', skin: '#e9be96' },
    hair: 'cap',
  },
  oh: {
    id: 'oh',
    name: 'Grandma Oh',
    nativeName: '오 할망',
    role: 'Jeju haenyeo (woman diver)',
    intro: { ko: '혼저 옵서예! 제주에 잘 오셨어요.', rom: 'Honjeo opseoye! Jeju-e jal osyeosseoyo.', en: 'Welcome! (“Honjeo opseoye” is Jeju dialect.) Glad you came to Jeju.' },
    colors: { top: '#111827', trim: '#ff7a2f', bottom: '#111827', hair: '#6b6b6b', skin: '#d9a77f' },
    hair: 'diver',
  },
};

/* ------------------------------------------------------------------ */
/* Narration                                                           */
/* ------------------------------------------------------------------ */

export interface Line {
  en: string;
  ko?: string;
  rom?: string;
}

/** Facts gathered from Visit Korea, the Korea Heritage Service, Seoul & Busan city sites and Wikipedia. */
export const NARRATION: Record<PlaceKey, Line[]> = {
  seoul: [
    { en: 'Seoul has been Korea’s capital since 1394, when the Joseon dynasty moved here and called it Hanyang.', ko: '서울에 오신 걸 환영해요!', rom: 'Seoul-e osin geol hwanyeonghaeyo!' },
    { en: 'Look around — 600-year-old palaces sit right next to glass towers. That mix is very Seoul.' },
    { en: 'Tip: the subway is the easiest way around, and stations have free, clean restrooms.' },
  ],
  gyeongbokgung: [
    { en: 'This is Gyeongbokgung, the main palace of the Joseon dynasty, built in 1395.', ko: '여기는 경복궁이에요.', rom: 'Yeogineun Gyeongbokgung-ieyo.' },
    { en: 'Geunjeongjeon, the throne hall, is where kings were crowned and foreign envoys were received.' },
    { en: 'Most of the palace was torn down under Japanese rule; restoration began around 1990 and is still going.' },
    { en: 'If you wear hanbok, entry to the palaces is free!', ko: '한복 입으면 무료예요!', rom: 'Hanbok ibeumyeon muryoyeyo!' },
  ],
  gwanghwamun: [
    { en: 'Gwanghwamun Square: King Sejong sits here in gold — he created Hangul, the Korean alphabet, in 1446.', ko: '세종대왕 동상이에요.', rom: 'Sejong-daewang dongsang-ieyo.' },
    { en: 'Further south, Admiral Yi Sun-sin has stood since 1968. The fountain honours his 23 battles with 12 ships.' },
  ],
  deoksugung: [
    { en: 'Deoksugung Palace, beside City Hall. The royal guard changing ceremony happens at Daehanmun gate.', ko: '덕수궁이에요.', rom: 'Deoksugung-ieyo.' },
    { en: 'The stone wall road outside is one of Seoul’s prettiest walks — especially in autumn.' },
    { en: 'Legend says couples who walk the stone wall road will break up. I walk it anyway!', ko: '괜찮아요, 걱정 마세요!', rom: 'Gwaenchanayo, geokjeong maseyo!' },
  ],
  myeongdong: [
    { en: 'Myeongdong! K-beauty shops and neon everywhere.', ko: '명동이에요! 사람 진짜 많죠?', rom: 'Myeongdong-ieyo! Saram jinjja manjyo?' },
    { en: 'From late afternoon the food carts roll out: tteokbokki, hotteok, egg bread, candied fruit.', ko: '떡볶이 먹어 봐요!', rom: 'Tteokbokki meogeo bwayo!' },
  ],
  namsan: [
    { en: 'N Seoul Tower started as a broadcast tower in 1969 and opened to visitors in 1980.', ko: '남산타워예요.', rom: 'Namsan tawo-yeyo.' },
    { en: 'The tower is about 236 m tall on a 243 m summit — nearly 480 m above sea level.' },
  ],
  seoullo: [
    { en: 'Seoullo 7017 was built in 1970 as the Seoul Station overpass.', ko: '서울로예요.', rom: 'Seoullo-yeyo.' },
    { en: 'It was going to be demolished, but in 2017 it reopened as a garden walkway for people.' },
  ],
  busan: [
    { en: 'Welcome to Busan, Korea’s second-largest city and its biggest port.', ko: '부산에 오신 걸 환영해요!', rom: 'Busan-e osin geol hwanyeonghaeyo!' },
    { en: 'Busan was the first Korean local government to launch its own 360° VR video series, back in 2016.' },
    { en: 'Gwangandaegyo, the double-deck bridge, lights up beautifully at night.' },
  ],
  haeundae: [
    { en: 'Haeundae Beach is about 1.5 km of sand and draws over 10 million visitors each season.', ko: '해운대 바다 정말 예쁘죠?', rom: 'Haeundae bada jeongmal yeppeujyo?' },
    { en: 'The Haeundae Sand Festival takes over the beach with a new theme every year.' },
  ],
  'busan-sea': [
    { en: 'We’re under the sea off Taejongdae, at the southern tip of Busan.', ko: '바닷속이에요!', rom: 'Badassogieyo!' },
    { en: 'Taejongdae’s cliffs and lighthouse are among Busan’s most famous views above the water too.' },
  ],
  jeju: [
    { en: 'Jeju is a volcanic island; Seongsan Ilchulbong, “Sunrise Peak”, is part of a UNESCO World Natural Heritage site.', ko: '제주도예요.', rom: 'Jejudo-yeyo.' },
    { en: 'Jeju is part of all four UNESCO designations: World Heritage, Biosphere Reserve, Global Geopark and Ramsar wetlands.' },
  ],
  bukchon: [
    { en: 'Bukchon Hanok Village sits between Gyeongbokgung and Changdeokgung — Seoul’s traditional heart for over 600 years.', ko: '북촌 한옥마을이에요.', rom: 'Bukchon hanok-maeul-ieyo.' },
    { en: 'People still live here. In the residential “red zones” visitors are asked to come between 10 a.m. and 5 p.m., and to keep quiet.', ko: '조용히 해 주세요.', rom: 'Joyonghi hae juseyo.' },
  ],
  hanriver: [
    { en: 'The Han River parks are Seoul’s backyard: cycling, picnics and instant ramyeon cooked at riverside convenience stores.', ko: '한강에서 라면 먹어요!', rom: 'Hangang-eseo ramyeon meogeoyo!' },
  ],
  banpo: [
    { en: 'Banpo Bridge’s Moonlight Rainbow Fountain holds the Guinness World Record as the longest bridge fountain: 1,140 m.', ko: '무지개 분수예요!', rom: 'Mujigae bunsu-yeyo!' },
    { en: 'The fountain runs from April to October, with water and light shows set to music in the evenings.' },
  ],
  hongdae: [
    { en: 'Hongdae is named after Hongik University — its art students turned the area into Seoul’s indie, youth-culture hub.', ko: '홍대예요! 버스킹 보러 가요.', rom: 'Hongdae-yeyo! Beoseuking boreo gayo.' },
    { en: 'Street busking is Hongdae’s trademark — weekend afternoons into evening have the most performers.' },
  ],
  gamcheon: [
    { en: 'Gamcheon Culture Village grew in the 1950s when around 800 families, many Korean War refugees and Taegeukdo followers, settled the hillside.', ko: '감천문화마을이에요.', rom: 'Gamcheon munhwa-maeul-ieyo.' },
    { en: 'Its pastel terraced houses earned it nicknames like “Korea’s Santorini” and “the Machu Picchu of Busan”.' },
  ],
  olle: [
    { en: 'The Jeju Olle Trail is about 437 km of connected walking routes, mostly along the coast — inspired by the Camino de Santiago.', ko: '올레길 걸어요!', rom: 'Ollegil georeoyo!' },
  ],
  haenyeo: [
    { en: 'Jeju’s haenyeo are women free-divers; their culture was inscribed by UNESCO as Intangible Cultural Heritage in 2016.', ko: '해녀예요.', rom: 'Haenyeo-yeyo.' },
    { en: 'Haenyeo dive without oxygen tanks, holding their breath for about a minute each dive, and whistle as they surface.' },
  ],
};

/* ------------------------------------------------------------------ */
/* Conversation                                                        */
/* ------------------------------------------------------------------ */

export type Lang = 'en' | 'hi' | 'es' | 'fr' | 'ja' | 'ko';
export const LANGS: { id: Lang; label: string; speech: string }[] = [
  { id: 'en', label: 'English', speech: 'en-US' },
  { id: 'hi', label: 'हिन्दी', speech: 'hi-IN' },
  { id: 'es', label: 'Español', speech: 'es-ES' },
  { id: 'fr', label: 'Français', speech: 'fr-FR' },
  { id: 'ja', label: '日本語', speech: 'ja-JP' },
  { id: 'ko', label: '한국어', speech: 'ko-KR' },
];

export interface Reply {
  korean: string;
  romanization: string;
  translation: string;
  culture: string;
  gesture: Gesture;
  source: 'ai' | 'offline';
}

type Intent = { keys: RegExp; ko: string; rom: string; en: string; hi: string; culture: string; gesture: Gesture };

const INTENTS: Intent[] = [
  { keys: /\b(hello|hi|hey|namaste|namaskar|hola|bonjour|konnichiwa)\b|안녕|नमस्ते|こんにちは/i, ko: '안녕하세요! 만나서 반가워요.', rom: 'Annyeonghaseyo! Mannaseo bangawoyo.', en: 'Hello! Nice to meet you.', hi: 'नमस्ते! आपसे मिलकर खुशी हुई।', culture: 'The “-요 (-yo)” ending is polite speech (존댓말, jondaetmal) — the safe choice with anyone you don’t know. A small bow goes with it.', gesture: 'bow' },
  { keys: /\b(thank|thanks|dhanyavad|shukriya|gracias|merci|arigato)\b|감사|고마|धन्यवाद|शुक्रिया|ありがとう/i, ko: '천만에요! 언제든지요.', rom: 'Cheonmaneyo! Eonjedeunjiyo.', en: 'You’re welcome! Anytime.', hi: 'कोई बात नहीं! कभी भी।', culture: 'To say thanks: 감사합니다 (gamsahamnida) is formal, 고마워요 (gomawoyo) is warm and polite, 고마워 (gomawo) is casual banmal for close friends.', gesture: 'bow' },
  { keys: /\b(food|eat|hungry|khana|bhookh|comida|hambre|manger|faim|restaurant|snack)\b|배고|음식|खाना|भूख/i, ko: '배고프세요? 떡볶이랑 호떡 꼭 드셔 보세요!', rom: 'Baegopeuseyo? Tteokbokki-rang hotteok kkok deusyeo boseyo!', en: 'Hungry? You must try tteokbokki and hotteok!', hi: 'भूख लगी है? टोक्बोक्की और होट्टेओक ज़रूर खाइए!', culture: 'Tteokbokki is chewy rice cake in sweet-spicy gochujang sauce; hotteok is a pancake filled with brown sugar and nuts. Street food is eaten standing at the cart.', gesture: 'point' },
  { keys: /\b(price|how much|cost|kitna|kitne|cuánto|combien)\b|얼마|कितना|いくら/i, ko: '“이거 얼마예요?” 라고 물어보세요.', rom: '“Igeo eolmayeyo?” rago mureoboseyo.', en: 'Ask: “How much is this?” — Igeo eolmayeyo?', hi: 'पूछिए: “इसकी कीमत क्या है?” — इगो ओल्मायेयो?', culture: 'Prices in shops are fixed; at traditional markets a friendly “좀 깎아 주세요 (jom kkakka juseyo) — a little discount, please?” sometimes works.', gesture: 'point' },
  { keys: /\b(delicious|tasty|yummy|swadisht|rico|délicieux)\b|맛있|स्वादिष्ट|おいしい/i, ko: '맛있어요! 진짜 맛있죠?', rom: 'Masisseoyo! Jinjja masitjyo?', en: 'Delicious! Really tasty, right?', hi: 'स्वादिष्ट! सच में बहुत टेस्टी है न?', culture: 'Saying 잘 먹겠습니다 (jal meokgetseumnida) before eating and 잘 먹었습니다 (jal meogeotseumnida) after is a lovely way to thank whoever served you.', gesture: 'heart' },
  { keys: /\b(beautiful|pretty|view|nice|sundar|hermoso|beau|belle)\b|예쁘|아름|सुंदर|きれい/i, ko: '정말 아름답죠? 사진 찍기 딱 좋아요.', rom: 'Jeongmal areumdapjyo? Sajin jjikgi ttak joayo.', en: 'Beautiful, isn’t it? Perfect for photos.', hi: 'बहुत सुंदर है न? फ़ोटो के लिए एकदम सही।', culture: 'Koreans love a good photo spot — many places even have marked “photo zones” (포토존).', gesture: 'wave' },
  { keys: /\b(love|heart|saranghae|pyaar|amor|amour)\b|사랑|하트|प्यार|愛/i, ko: '사랑해요! 손가락 하트 받으세요!', rom: 'Saranghaeyo! Songarak hateu badeuseyo!', en: 'Love you! Here’s a finger heart!', hi: 'प्यार! यह लीजिए फ़िंगर हार्ट!', culture: 'The finger heart (손가락 하트) — crossing thumb and index finger — became famous through K-pop idols and is everywhere in photos.', gesture: 'heart' },
  { keys: /\b(photo|picture|selfie|tasveer|foto)\b|사진|फ़ोटो|फोटो|写真/i, ko: '사진 찍어 드릴까요? 하나, 둘, 셋, 김치!', rom: 'Sajin jjigeo deurilkkayo? Hana, dul, set, kimchi!', en: 'Shall I take a photo for you? One, two, three — kimchi!', hi: 'आपकी फ़ोटो खींच दूँ? एक, दो, तीन — किमची!', culture: 'Koreans say “김치 (kimchi)” instead of “cheese”. A V-sign or finger heart is the classic pose.', gesture: 'heart' },
  { keys: /\b(toilet|bathroom|restroom|washroom|baño|toilettes)\b|화장실|शौचालय|トイレ/i, ko: '화장실은 저쪽에 있어요.', rom: 'Hwajangsireun jeojjoge isseoyo.', en: 'The restroom is over there.', hi: 'शौचालय उस तरफ़ है।', culture: 'Every subway station has free, clean public restrooms — the easiest option anywhere in Seoul.', gesture: 'point' },
  { keys: /\b(help|lost|where is|kahan|ayuda|aide|perdu)\b|도와|어디|मदद|कहाँ|どこ/i, ko: '도와 드릴까요? 지도 앱을 같이 봐요.', rom: 'Dowa deurilkkayo? Jido aebeul gachi bwayo.', en: 'Can I help you? Let’s look at a map app together.', hi: 'मैं मदद करूँ? चलिए साथ में मैप ऐप देखते हैं।', culture: 'Google Maps walking directions are limited in Korea — locals use Naver Map or KakaoMap.', gesture: 'point' },
  { keys: /\b(bye|goodbye|see you|alvida|adiós|adios|au revoir|sayonara)\b|안녕히|잘 가|अलविदा|さようなら/i, ko: '안녕히 가세요! 또 만나요.', rom: 'Annyeonghi gaseyo! Tto mannayo.', en: 'Goodbye! See you again.', hi: 'अलविदा! फिर मिलेंगे।', culture: 'Korean has two goodbyes: 안녕히 가세요 (go in peace) to someone leaving, 안녕히 계세요 (stay in peace) when you are the one leaving.', gesture: 'wave' },
  { keys: /\b(who are you|your name|naam|nombre|nom)\b|이름|누구|नाम|名前/i, ko: '저는 여러분의 서울 가이드예요!', rom: 'Jeoneun yeoreobun-ui Seoul gaideuyeyo!', en: 'I’m your Seoul guide!', hi: 'मैं आपकी सियोल गाइड हूँ!', culture: 'When introducing yourself, say your name + “-예요/이에요 (-yeyo/-ieyo)”, e.g. 저는 프리얀슈예요.', gesture: 'bow' },
  { keys: /\b(sorry|excuse me|maaf|perdón|pardon)\b|죄송|미안|माफ़|すみません/i, ko: '괜찮아요! 저기요, 하고 부르시면 돼요.', rom: 'Gwaenchanayo! Jeogiyo, hago bureusimyeon dwaeyo.', en: 'No problem! Say “jeogiyo” to get someone’s attention.', hi: 'कोई बात नहीं! किसी का ध्यान खींचने के लिए “जोगियो” कहिए।', culture: '저기요 (jeogiyo) = “excuse me” to call a waiter or stranger; 죄송합니다 (joesonghamnida) is a sincere “I’m sorry”.', gesture: 'bow' },
];

const PLACE_REPLY: Record<PlaceKey, { ko: string; rom: string; en: string; hi: string }> = {
  seoul: { ko: '여기는 서울이에요. 600년 넘은 수도예요.', rom: 'Yeogineun Seoul-ieyo. Yukbaengnyeon neomeun sudoyeyo.', en: 'This is Seoul — a capital for over 600 years.', hi: 'यह सियोल है — 600 साल से ज़्यादा पुरानी राजधानी।' },
  gyeongbokgung: { ko: '여기는 경복궁이에요. 1395년에 지은 조선의 정궁이에요.', rom: 'Yeogineun Gyeongbokgung-ieyo. Cheonsambaekgusibo-nyeone jieun Joseon-ui jeonggung-ieyo.', en: 'This is Gyeongbokgung, Joseon’s main palace, built in 1395.', hi: 'यह ग्योंगबोकगुंग है, 1395 में बना जोसोन का मुख्य महल।' },
  gwanghwamun: { ko: '광화문광장이에요. 세종대왕과 이순신 장군 동상이 있어요.', rom: 'Gwanghwamun-gwangjang-ieyo. Sejong-daewang-gwa I Sun-sin janggun dongsang-i isseoyo.', en: 'Gwanghwamun Square — with statues of King Sejong and Admiral Yi Sun-sin.', hi: 'ग्वांगह्वामुन स्क्वेयर — राजा सेजोंग और एडमिरल यी सुन-सिन की मूर्तियों के साथ।' },
  deoksugung: { ko: '덕수궁이에요. 돌담길이 정말 예뻐요.', rom: 'Deoksugung-ieyo. Doldamgiri jeongmal yeppeoyo.', en: 'Deoksugung Palace — its stone wall road is really pretty.', hi: 'देओक्सुगुंग महल — इसकी पत्थर की दीवार वाली सड़क बहुत सुंदर है।' },
  myeongdong: { ko: '명동이에요. 쇼핑이랑 길거리 음식으로 유명해요.', rom: 'Myeongdong-ieyo. Syoping-irang gilgeori eumsigeuro yumyeonghaeyo.', en: 'Myeongdong — famous for shopping and street food.', hi: 'म्योंगदोंग — शॉपिंग और स्ट्रीट फ़ूड के लिए मशहूर।' },
  namsan: { ko: '남산서울타워예요. 서울 전망이 최고예요.', rom: 'Namsan Seoul tawo-yeyo. Seoul jeonmang-i choegoyeyo.', en: 'N Seoul Tower on Namsan — the best view of Seoul.', hi: 'नामसान पर एन सियोल टावर — सियोल का सबसे अच्छा नज़ारा।' },
  seoullo: { ko: '서울로7017이에요. 옛날 고가도로가 공원이 됐어요.', rom: 'Seoullo chilgonilchil-ieyo. Yennal gogadoroga gongwoni dwaesseoyo.', en: 'Seoullo 7017 — an old overpass turned into a park.', hi: 'सियोल्लो 7017 — एक पुराना फ़्लाईओवर जो पार्क बन गया।' },
  busan: { ko: '부산이에요. 바다랑 해산물이 최고예요!', rom: 'Busan-ieyo. Badarang haesanmuri choegoyeyo!', en: 'This is Busan — the sea and seafood are the best!', hi: 'यह बुसान है — समुद्र और सीफ़ूड सबसे बढ़िया!' },
  haeundae: { ko: '해운대 해수욕장이에요. 한국에서 제일 유명한 해변이에요.', rom: 'Haeundae haesuyokjang-ieyo. Hanguk-eseo jeil yumyeonghan haebyeonieyo.', en: 'Haeundae Beach — Korea’s most famous beach.', hi: 'हेउंदे बीच — कोरिया का सबसे मशहूर समुद्र तट।' },
  'busan-sea': { ko: '태종대 바닷속이에요!', rom: 'Taejongdae badassogieyo!', en: 'We’re under the sea at Taejongdae!', hi: 'हम तैजोंगदे के समुद्र के अंदर हैं!' },
  jeju: { ko: '제주도예요. 화산섬이에요.', rom: 'Jejudo-yeyo. Hwasanseomieyo.', en: 'This is Jeju — a volcanic island.', hi: 'यह जेजु है — एक ज्वालामुखी द्वीप।' },
  bukchon: { ko: '북촌 한옥마을이에요. 사람들이 실제로 사는 동네예요.', rom: 'Bukchon hanok-maeul-ieyo. Saramdeuri siljero saneun dongne-yeyo.', en: 'Bukchon Hanok Village — people really live here.', hi: 'बुकचोन हानोक गाँव — यहाँ सच में लोग रहते हैं।' },
  hanriver: { ko: '한강공원이에요. 여기서 라면 먹는 게 국룰이에요!', rom: 'Hangang-gongwon-ieyo. Yeogiseo ramyeon meongneun ge gukruri-eyo!', en: 'Han River Park — eating ramyeon here is a national rule!', hi: 'हान नदी पार्क — यहाँ रामयॉन खाना तो नियम है!' },
  banpo: { ko: '반포대교예요. 세계에서 제일 긴 다리 분수가 있어요.', rom: 'Banpo-daegyo-yeyo. Segye-eseo jeil gin dari bunsuga isseoyo.', en: 'Banpo Bridge — home of the world’s longest bridge fountain.', hi: 'बानपो ब्रिज — दुनिया का सबसे लंबा ब्रिज फ़व्वारा।' },
  hongdae: { ko: '홍대예요. 젊음과 음악의 거리예요.', rom: 'Hongdae-yeyo. Jeolmeumgwa eumak-ui georiyeyo.', en: 'Hongdae — the street of youth and music.', hi: 'होंगदे — युवाओं और संगीत की गली।' },
  gamcheon: { ko: '감천문화마을이에요. 알록달록한 집들 예쁘죠?', rom: 'Gamcheon munhwa-maeul-ieyo. Allokdallokhan jipdeul yeppeujyo?', en: 'Gamcheon Culture Village — aren’t the colourful houses pretty?', hi: 'गामचोन कल्चर विलेज — रंग-बिरंगे घर सुंदर हैं न?' },
  olle: { ko: '제주 올레길이에요. 바닷가를 따라 걸어요.', rom: 'Jeju ollegil-ieyo. Badatgareul ttara georeoyo.', en: 'The Jeju Olle Trail — we walk along the sea.', hi: 'जेजु ओल्ले ट्रेल — हम समुद्र के किनारे चलते हैं।' },
  haenyeo: { ko: '저는 해녀예요. 바다가 우리 밭이에요.', rom: 'Jeoneun haenyeo-yeyo. Badaga uri bachi-eyo.', en: 'I’m a haenyeo. The sea is our field.', hi: 'मैं हेन्यो हूँ। समुद्र ही हमारा खेत है।' },
};

const WHAT_IS = /\b(what is|what's|where are we|this place|tell me about|history|kya hai|ye kya|qué es|c'est quoi)\b|여기|뭐예요|यह क्या|कहाँ हैं|ここは/i;

/** Rule-based guide: works offline and without any API key. */
export function offlineReply(text: string, place: PlaceKey, lang: Lang): Reply {
  const t = text.toLowerCase();
  const tr = (en: string, hi: string) => (lang === 'hi' ? hi : en);
  if (WHAT_IS.test(t)) {
    const p = PLACE_REPLY[place];
    const fact = NARRATION[place][1] ?? NARRATION[place][0];
    return { korean: p.ko, romanization: p.rom, translation: tr(p.en, p.hi), culture: fact.en, gesture: 'point', source: 'offline' };
  }
  // specific topics first; the greeting only if nothing else matched ("namaste, what should I eat?" is about food)
  const hit = INTENTS.slice(1).find((i) => i.keys.test(t)) ?? (INTENTS[0].keys.test(t) ? INTENTS[0] : undefined);
  if (hit) return { korean: hit.ko, romanization: hit.rom, translation: tr(hit.en, hit.hi), culture: hit.culture, gesture: hit.gesture, source: 'offline' };
  return {
    korean: '좋은 질문이에요! 이 근처를 같이 더 둘러봐요.',
    romanization: 'Joeun jilmunieyo! I geuncheoreul gachi deo dulleobwayo.',
    translation: tr('Good question! Let’s explore around here some more.', 'अच्छा सवाल! चलिए आसपास और घूमते हैं।'),
    culture: `Offline guide mode understands greetings, food, prices, photos, directions, “what is this place?” and more. Add a Gemini key in Guide settings for free-form conversation. Meanwhile: ${NARRATION[place][0].en}`,
    gesture: 'none',
    source: 'offline',
  };
}

/** Models to try in order; Google retires older ones for new keys, so we fall through to newer aliases. */
const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-flash-latest'];
let goodModel: string | null = null;

/** Calls Gemini generateContent, remembering the first model this key is allowed to use. */
export async function gemini(key: string, body: unknown): Promise<string> {
  const models = goodModel ? [goodModel] : GEMINI_MODELS;
  let last = 'Gemini unavailable';
  for (const m of models) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (res.status === 404 || res.status === 400) {
      last = `Gemini ${res.status}`;
      continue;
    }
    if (!res.ok) throw new Error(`Gemini ${res.status}`);
    goodModel = m;
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  }
  throw new Error(last);
}

/** Gemini-powered reply. Falls back to the offline guide on any failure. */
export async function aiReply(text: string, place: PlaceKey, lang: Lang, persona: Persona, key: string): Promise<Reply> {
  const langName = LANGS.find((l) => l.id === lang)?.label ?? 'English';
  const system = `You are ${persona.name} (${persona.nativeName}), ${persona.role}, walking beside a visitor through ${place} in South Korea on a 360° video tour.
The visitor writes in any language. Always answer in natural South Korean (Hangul) using polite 존댓말 (-요 endings), 1–2 short sentences, friendly and specific to the place.
Return ONLY JSON: {"korean": string, "romanization": string (Revised Romanization), "translation": string (translation of your Korean into ${langName}), "culture": string (1–2 sentences in ${langName} on cultural meaning, politeness level such as jondaetmal vs banmal, local customs or etiquette), "gesture": one of "bow","wave","heart","point","none"}`;
  const raw = await gemini(key, {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
  });
  const r = JSON.parse(raw) as Partial<Reply>;
  if (!r.korean) throw new Error('empty');
  return {
    korean: r.korean,
    romanization: r.romanization ?? '',
    translation: r.translation ?? '',
    culture: r.culture ?? '',
    gesture: (['bow', 'wave', 'heart', 'point', 'none'] as Gesture[]).includes(r.gesture as Gesture) ? (r.gesture as Gesture) : 'none',
    source: 'ai',
  };
}

/* ------------------------------------------------------------------ */
/* Voice                                                               */
/* ------------------------------------------------------------------ */

function voiceFor(lang: string) {
  const vs = window.speechSynthesis?.getVoices() ?? [];
  return vs.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ?? vs.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
}

export function hasKoreanVoice() {
  return !!voiceFor('ko-KR');
}

/** Speak a sequence of [text, BCP-47 language] parts. Resolves when finished or cancelled. */
export function speak(parts: [string, string][], onStart?: () => void): Promise<void> {
  const synth = window.speechSynthesis;
  if (!synth) return Promise.resolve();
  synth.cancel();
  return new Promise((resolve) => {
    const list = parts.filter(([t]) => t.trim());
    if (!list.length) return resolve();
    list.forEach(([text, lang], i) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang;
      const v = voiceFor(lang);
      if (v) u.voice = v;
      u.rate = lang.startsWith('ko') ? 0.92 : 1;
      if (i === 0) u.onstart = () => onStart?.();
      if (i === list.length - 1) {
        u.onend = () => resolve();
        u.onerror = () => resolve();
      }
      synth.speak(u);
    });
  });
}

export function stopSpeaking() {
  window.speechSynthesis?.cancel();
}

type Rec = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null };

export function speechRecognitionAvailable() {
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

/** One-shot voice input in the chosen language. */
export function listen(lang: string): { promise: Promise<string>; stop: () => void } {
  const w = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Ctor) return { promise: Promise.reject(new Error('Voice input isn’t supported in this browser')), stop: () => {} };
  const rec = new Ctor();
  rec.lang = lang;
  rec.interimResults = false;
  rec.continuous = false;
  const promise = new Promise<string>((resolve, reject) => {
    let got = '';
    rec.onresult = (e) => {
      got = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join(' ');
    };
    rec.onerror = () => reject(new Error('Didn’t catch that — try again or type instead'));
    rec.onend = () => (got ? resolve(got) : reject(new Error('Didn’t catch that — try again or type instead')));
    try {
      rec.start();
    } catch {
      reject(new Error('Microphone not available'));
    }
  });
  return { promise, stop: () => rec.stop() };
}
