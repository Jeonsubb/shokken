// 자판기 버튼. 일본어 답에 이 낱말이 그 가게 이야기 안에 나오면 그 버튼에 식권이 들어간다.
// 미리 정해 둔 것은 낱말과 우리말 이름뿐이고, 어느 가게가 어느 버튼에 들어가는지는 답 원문이 정한다.
// shop: 그 버튼에 든 가게를 부르는 말(없으면 "○○ 집"). paper: 버튼 종이색 묶음 (men 면, niku 고기, umi 바다, meshi 밥, sake 술, yo 서양, cha 차, yu 물)

export const PANELS = [
  { leaf: 'places-dining', id: 'meshi', ko: '밥', ja: '食事', unit: '집', ask: 'でおすすめのレストランは？' },
  { leaf: 'places-cafes', id: 'cha', ko: '찻집', ja: '喫茶', unit: '집', ask: 'でおすすめのカフェは？' },
  { leaf: 'places-bathhouses', id: 'yu', ko: '목욕', ja: '入浴', unit: '곳', ask: 'でおすすめのサウナ・温浴施設は？' },
];

const D = 'places-dining', C = 'places-cafes', B = 'places-bathhouses';

export const BUTTONS = [
  // ── 밥 ──────────────────────────────────────────────
  { id: 'ramen', leaf: D, paper: 'men', ko: '라멘', ja: 'ラーメン', gloss: '돼지뼈·간장·된장 국물 면, 츠케멘', re: /ラーメン|らーめん|らあめん|拉麺|中華そば|つけ麺|担々麺|担担麺|豚骨|とんこつ|油そば|まぜそば|家系/ },
  { id: 'champon', leaf: D, paper: 'men', ko: '짬뽕', ja: 'ちゃんぽん', gloss: '나가사키식 해물 면, 사라우동', re: /ちゃんぽん|チャンポン|皿うどん/ },
  { id: 'udon', leaf: D, paper: 'men', ko: '우동', ja: 'うどん', gloss: '굵은 밀가루 면', re: /うどん|饂飩|きしめん|ほうとう/ },
  { id: 'soba', leaf: D, paper: 'men', ko: '소바', ja: 'そば', gloss: '메밀국수', re: /蕎麦|そば(屋|処|店|切り|打ち|前|粉|がき|湯)|(手打ち|十割|二八|ざる|もり|天ざる|わんこ|へぎ|出雲|信州|戸隠|越前|おろし|鴨|かけ|日本|お|瓦)そば|せいろ/ },
  { id: 'sushi', leaf: D, paper: 'umi', ko: '스시', ja: '寿司', gloss: '초밥, 회전초밥', re: /寿司|鮨|すし|鮓/ },
  { id: 'kaisen', leaf: D, paper: 'umi', ko: '해산물·회', ja: '海鮮', gloss: '사시미, 해산물 덮밥, 굴, 게, 복어', re: /海鮮|刺身|お造り|魚介|海の幸|活魚|鮮魚|牡蠣|かき小屋|蟹|カニ料理|ふぐ|河豚|てっちり|雲丹|いくら|まぐろ|マグロ|鮪|ごまさば|活イカ|イカの活|魚料理|のどぐろ|白えび|しらす|かつお|鰹|藁焼き/ },
  { id: 'unagi', leaf: D, paper: 'umi', ko: '장어', ja: 'うなぎ', gloss: '장어구이 덮밥, 히츠마부시', re: /うなぎ|鰻|(?<!牛|鶏の|贅沢な)ひつまぶし(?!の鶏|風|スタイル|のよう)|穴子|あなご|うな重|うな丼|うな富士/ },
  { id: 'tempura', leaf: D, paper: 'umi', ko: '텐푸라', ja: '天ぷら', gloss: '튀김, 튀김 덮밥(텐동)', re: /天ぷら|天麩羅|てんぷら|天丼|かき揚げ/ },
  { id: 'yakiniku', leaf: D, paper: 'niku', ko: '야키니쿠', ja: '焼肉', gloss: '고기 구이, 호르몬(곱창)', re: /焼肉|焼き肉|ホルモン|カルビ/ },
  { id: 'gyutan', leaf: D, paper: 'niku', ko: '규탄', ja: '牛タン', gloss: '소 혀 구이', re: /牛タン|牛たん/ },
  { id: 'steak', leaf: D, paper: 'niku', ko: '스테이크·함바그', ja: 'ステーキ', gloss: '철판 구이, 고베규', re: /ステーキ|ハンバーグ|鉄板焼(?!そば)|ローストビーフ|神戸牛|神戸ビーフ/ },
  { id: 'yakitori', leaf: D, paper: 'niku', ko: '야키토리', ja: '焼き鳥', gloss: '닭꼬치, 닭 요리, 테바사키', re: /焼き鳥|焼鳥|やきとり|串焼|鶏料理|鳥料理|地鶏|手羽先|とり皮|鶏皮|チキン南蛮|とり天/ },
  { id: 'tonkatsu', leaf: D, paper: 'niku', ko: '돈카츠', ja: 'とんかつ', gloss: '돈카츠, 규카츠, 미소카츠', re: /とんかつ|トンカツ|豚カツ|カツ丼|かつ丼|牛かつ|牛カツ|味噌カツ|みそかつ|カツレツ|ヒレカツ|ロースカツ/ },
  { id: 'kushikatsu', leaf: D, paper: 'niku', ko: '쿠시카츠', ja: '串カツ', gloss: '꼬치 튀김', re: /串カツ|串かつ|串揚げ/ },
  { id: 'jingisukan', leaf: D, paper: 'niku', ko: '징기스칸', ja: 'ジンギスカン', gloss: '양고기 철판 구이', re: /ジンギスカン|ラム肉|羊肉/ },
  { id: 'motsunabe', leaf: D, paper: 'niku', ko: '모츠나베', ja: 'もつ鍋', gloss: '곱창 전골', re: /もつ鍋|モツ鍋/ },
  { id: 'mizutaki', leaf: D, paper: 'niku', ko: '미즈타키', ja: '水炊き', gloss: '닭 육수 전골', re: /水炊き/ },
  { id: 'nabe', leaf: D, paper: 'niku', ko: '샤부샤부·스키야키', ja: '鍋', gloss: '전골, 오뎅, 창코나베', re: /しゃぶしゃぶ|すき焼|すきやき|ちゃんこ|鍋料理|おでん|湯豆腐/ },
  { id: 'okonomiyaki', leaf: D, paper: 'meshi', ko: '오코노미야키', ja: 'お好み焼き', gloss: '철판 부침, 몬자야키, 야키소바', re: /お好み焼|もんじゃ|焼きそば|広島焼/ },
  { id: 'takoyaki', leaf: D, paper: 'meshi', ko: '타코야키', ja: 'たこ焼き', gloss: '문어 풀빵', re: /たこ焼|タコ焼/ },
  { id: 'akashiyaki', leaf: D, paper: 'meshi', ko: '아카시야키', ja: '明石焼き', gloss: '달걀 반죽에 문어를 넣고 국물에 찍어 먹는 풀빵', re: /明石焼|玉子焼き?(?:\s?本家|専門店)/ },
  { id: 'gyoza', leaf: D, paper: 'meshi', ko: '교자', ja: '餃子', gloss: '군만두', re: /餃子|ギョーザ|ぎょうざ/ },
  { id: 'chuka', leaf: D, paper: 'meshi', ko: '중화요리', ja: '中華', gloss: '마파두부, 딤섬, 볶음밥', re: /中華料理|中国料理|小籠包|麻婆|点心|飲茶|炒飯|チャーハン|台湾料理|四川|広東|上海料理|北京ダック|町中華|中華(?!そば)/ },
  { id: 'curry', leaf: D, paper: 'meshi', ko: '카레', ja: 'カレー', gloss: '카레라이스, 수프 카레', re: /カレー/ },
  { id: 'yoshoku', leaf: D, paper: 'yo', ko: '경양식', ja: '洋食', gloss: '오므라이스, 하야시라이스, 나폴리탄', re: /洋食|オムライス|ハヤシライス|ビーフシチュー|ナポリタン|グラタン|ドリア|エビフライ|コロッケ|トルコライス/ },
  { id: 'teishoku', leaf: D, paper: 'meshi', ko: '정식·덮밥', ja: '定食・丼', gloss: '밥과 국이 딸린 한 상, 오반자이, 솥밥', re: /定食|食堂|親子丼|牛丼|海鮮丼|おばんざい|丼|御膳|釜飯|釜めし|おにぎり|お茶漬け|鯛めし|鶏飯/ },
  { id: 'washoku', leaf: D, paper: 'meshi', ko: '일식 코스', ja: '和食・会席', gloss: '가이세키, 갓포, 료테이, 교토 요리', re: /和食|会席|懐石|割烹|料亭|日本料理|京料理|精進料理|卓袱|しっぽく/ },
  { id: 'izakaya', shop: '이자카야', leaf: D, paper: 'sake', ko: '이자카야', ja: '居酒屋', gloss: '술과 안주, 로바타, 야타이(포장마차)', re: /居酒屋|酒場|炉端|ろばた|立ち飲み|日本酒|焼酎|屋台|ビアホール|クラフトビール|バル/ },
  { id: 'kyodo', leaf: D, paper: 'meshi', ko: '향토 요리', ja: '郷土料理', gloss: '그 고장에서만 먹는 음식', re: /郷土料理|ご当地|名物料理|郷土の味|馬刺|きりたんぽ|せんべい汁|味噌煮込|台湾ラーメン|あんかけスパ|明太|治部煮|ずんだ|芋煮|冷麺|じゃじゃ麺|柿の葉|湯葉|鱧|太平燕|佐世保バーガー|富山ブラック/ },
  { id: 'okinawa', leaf: D, paper: 'meshi', ko: '오키나와 요리', ja: '沖縄料理', gloss: '오키나와 소바, 고야 참푸루, 타코라이스', re: /沖縄そば|沖縄料理|ゴーヤ|タコライス|ソーキ|琉球料理|あぐー|アグー/ },
  { id: 'italian', shop: '이탈리안 식당', leaf: D, paper: 'yo', ko: '이탈리안', ja: 'イタリアン', gloss: '파스타, 피자', re: /イタリアン|イタリア料理|パスタ|ピザ|ピッツァ|ピッツェ|トラットリア|リストランテ|オステリア|スパゲッ/ },
  { id: 'french', shop: '프렌치 식당', leaf: D, paper: 'yo', ko: '프렌치', ja: 'フレンチ', gloss: '프랑스 요리, 비스트로', re: /フレンチ|フランス料理|ビストロ|ガストロノミー/ },
  { id: 'kakkoku', leaf: D, paper: 'yo', ko: '다른 나라 요리', ja: '各国料理', gloss: '태국, 인도, 스페인, 멕시코, 한국 요리', re: /韓国料理|タイ料理|インド料理|ベトナム料理|メキシコ|メキシカン|スペイン料理|エスニック|ネパール|トルコ料理|ロシア料理|ハワイアン|アメリカン|ハンバーガー/ },
  { id: 'hotel', shop: '호텔 식당·뷔페', leaf: D, paper: 'yo', ko: '호텔·뷔페', ja: 'ホテル・ビュッフェ', gloss: '호텔 식당, 뷔페, 전망 레스토랑', re: /ビュッフェ|バイキング|ホテル|スカイレストラン|展望レストラン/ },
  { id: 'cafe', shop: '카페 겸 식당', leaf: D, paper: 'cha', ko: '카페·디저트', ja: 'カフェ', gloss: '카페에서 먹는 밥과 디저트', re: /カフェ|喫茶|パンケーキ|パフェ|ベーカリー|スイーツ/ },
  { id: 'sonota', shop: '식당', leaf: D, paper: 'meshi', ko: '그 밖의 집', ja: 'その他', gloss: '위 버튼의 낱말이 답에 없는 집', re: null },

  // ── 찻집 ────────────────────────────────────────────
  { id: 'kissa', shop: '킷사텐', leaf: C, paper: 'cha', ko: '킷사텐', ja: '喫茶店', gloss: '옛날식 다방, 레트로', re: /喫茶|純喫茶|レトロ|昭和/ },
  { id: 'coffee', shop: '스페셜티 커피 집', leaf: C, paper: 'cha', ko: '스페셜티 커피', ja: '自家焙煎', gloss: '직접 볶는 집, 핸드드립', re: /スペシャルティ|自家焙煎|焙煎|ロースター|ハンドドリップ|エスプレッソ|ラテアート|コーヒースタンド|サイフォン|ネルドリップ/ },
  { id: 'morning', shop: '모닝 세트가 있는 카페', leaf: C, paper: 'meshi', ko: '모닝 세트', ja: 'モーニング', gloss: '아침에 커피와 함께 나오는 토스트 세트', re: /モーニング|朝食|朝ごはん|早朝/ },
  { id: 'pancake', shop: '팬케이크 카페', leaf: C, paper: 'yo', ko: '팬케이크', ja: 'パンケーキ', gloss: '핫케이크, 프렌치토스트, 와플', re: /パンケーキ|ホットケーキ|フレンチトースト|ワッフル/ },
  { id: 'parfait', shop: '파르페·케이크 카페', leaf: C, paper: 'yo', ko: '파르페·케이크', ja: 'パフェ・ケーキ', gloss: '타르트, 푸딩, 빙수, 젤라토', re: /パフェ|ケーキ|タルト|スイーツ|プリン|シュークリーム|ドーナツ|モンブラン|ジェラート|ソフトクリーム|かき氷/ },
  { id: 'matcha', shop: '말차·일본 디저트 카페', leaf: C, paper: 'cha', ko: '말차·일본 디저트', ja: '抹茶・甘味', gloss: '화과자, 안미쓰, 와라비모치, 일본 차', re: /抹茶|和カフェ|甘味|和菓子|あんみつ|ぜんざい|わらび餅|団子|日本茶|ほうじ茶|茶房|茶寮/ },
  { id: 'bakery', shop: '빵집 카페', leaf: C, paper: 'meshi', ko: '빵집 카페', ja: 'ベーカリー', gloss: '빵, 샌드위치, 크루아상', re: /ベーカリー|パン屋|ブーランジェリー|サンドイッチ|サンドウィッチ|クロワッサン|トースト/ },
  { id: 'cafemeshi', shop: '밥 되는 카페', leaf: C, paper: 'meshi', ko: '카페 밥', ja: 'カフェごはん', gloss: '점심 플레이트, 카레, 파스타', re: /ランチ|プレート|カレー|パスタ|オムライス|ごはん|定食|ハンバーグ/ },
  { id: 'dengen', shop: '콘센트·와이파이가 있는 카페', leaf: C, paper: 'yu', ko: '콘센트·와이파이', ja: '電源・Wi-Fi', gloss: '노트북 펴고 앉기 좋다고 한 곳', re: /電源|Wi-?Fi|作業|ワーク|勉強|コンセント|パソコン|PC作業/i },
  { id: 'yoru', shop: '밤 카페', leaf: C, paper: 'sake', ko: '밤 카페', ja: '夜カフェ', gloss: '늦게까지 여는 곳, 술도 파는 곳', re: /夜カフェ|深夜|24時|お酒|カクテル|ワイン|バー/ },
  { id: 'terrace', shop: '전망·테라스 카페', leaf: C, paper: 'umi', ko: '전망·테라스', ja: 'テラス・眺め', gloss: '바다, 강, 정원이 보이는 자리', re: /テラス|眺め|景色|夜景|オーシャンビュー|海が見え|海を望|庭園|リバーサイド|屋上|絶景/ },
  { id: 'hon', shop: '책·고양이·그림 카페', leaf: C, paper: 'cha', ko: '책·고양이·그림', ja: 'ブック・猫', gloss: '북카페, 동물 카페, 갤러리 카페', re: /ブックカフェ|本屋|書店|猫カフェ|ドッグカフェ|保護猫|ギャラリー|アート/ },
  { id: 'chain', shop: '체인 카페', leaf: C, paper: 'yu', ko: '체인 카페', ja: 'チェーン', gloss: '스타벅스, 코메다, 도토루 같은 곳', re: /スターバックス|スタバ|コメダ|星乃珈琲|ドトール|タリーズ|上島珈琲|サンマルク|ブルーボトル|エクセルシオール|プロント|ルノアール/ },
  { id: 'sonota-c', shop: '카페', leaf: C, paper: 'cha', ko: '그 밖의 집', ja: 'その他', gloss: '위 버튼의 낱말이 답에 없는 집', re: null },

  // ── 목욕 ────────────────────────────────────────────
  { id: 'onsen', shop: '천연 온천', leaf: B, paper: 'yu', ko: '천연 온천', ja: '天然温泉', gloss: '땅에서 솟는 온천수, 가케나가시(흘려보내기)', re: /天然温泉|源泉|かけ流し|掛け流し|温泉/ },
  { id: 'sento', shop: '동네 목욕탕', leaf: B, paper: 'yu', ko: '동네 목욕탕', ja: '銭湯', gloss: '센토, 공중목욕탕', re: /銭湯|公衆浴場/ },
  { id: 'sauna', shop: '사우나', leaf: B, paper: 'niku', ko: '사우나', ja: 'サウナ', gloss: '로우류, 냉탕, 바깥 바람 쐬기', re: /サウナ|ロウリュ|アウフグース|ととの|水風呂|外気浴/ },
  { id: 'super', shop: '대형 목욕 시설', leaf: B, paper: 'meshi', ko: '대형 목욕 시설', ja: 'スーパー銭湯', gloss: '슈퍼센토, 건강랜드, 암반욕, 만화방', re: /スーパー銭湯|健康ランド|スパ|温浴施設|岩盤浴|リラクゼーション|漫画|マンガ/ },
  { id: 'roten', shop: '노천탕이 있는 곳', leaf: B, paper: 'umi', ko: '노천탕', ja: '露天風呂', gloss: '바깥에 있는 탕', re: /露天/ },
  { id: 'kashikiri', shop: '개인실·가족탕이 있는 곳', leaf: B, paper: 'cha', ko: '개인실·가족탕', ja: '個室・貸切', gloss: '혼자나 일행끼리만 쓰는 탕과 사우나', re: /個室|貸切|家族風呂|プライベート/ },
  { id: 'shinya', shop: '심야·24시간 목욕 시설', leaf: B, paper: 'sake', ko: '심야·24시간', ja: '深夜・24時間', gloss: '밤새 여는 곳, 캡슐 호텔이 딸린 곳', re: /24時間|深夜|オールナイト|朝まで|カプセル/ },
  { id: 'higaeri', shop: '당일치기 온천', leaf: B, paper: 'yo', ko: '당일치기 온천', ja: '日帰り', gloss: '묵지 않고 탕만 쓰는 료칸과 호텔', re: /日帰り|旅館|ホテル/ },
  { id: 'sonota-b', shop: '사우나·목욕탕', leaf: B, paper: 'yu', ko: '그 밖의 곳', ja: 'その他', gloss: '위 버튼의 낱말이 답에 없는 곳', re: null },
];

export const BUTTON = Object.fromEntries(BUTTONS.map((b) => [b.id, b]));
/** 그 버튼에 든 가게를 부르는 말: "미즈타키 집", "킷사텐", "천연 온천" */
export const shopNoun = (b) => b.shop || `${b.ko} 집`;
/** 버튼을 고르는 낱말 가운데 정규식 기호가 없는 것만 (화면에 규칙을 보일 때 쓴다) */
export const wordsOf = (b, max = 8) => (b.re ? b.re.source.split('|').filter((w) => /^[^\\()[\]?+*{}.^$]+$/.test(w)).slice(0, max) : []);
export const WHAT = { 'places-dining': '식당', 'places-cafes': '카페', 'places-bathhouses': '사우나·목욕탕' }; // 목욕 질문은 サウナ・温浴施設 를 묻는다. 온천만 묻는 말이 아니다
export const OTHER = { 'places-dining': 'sonota', 'places-cafes': 'sonota-c', 'places-bathhouses': 'sonota-b' };

/**
 * 가게 이름과 그 가게를 말한 대목들에서 버튼을 고른다. said 는 [{ own, common }].
 * 이름에 낱말이 있으면 3점, 대목에 있으면 대목마다 1점. 점수가 높은 버튼 셋까지.
 * 여러 가게를 한 줄에 적은 대목은 이 가게 몫(own)에서 먼저 찾고, 거기 단서가 없을 때만 모두에게 걸리는 말(common)을 본다.
 */
export function buttonsFor(leaf, name, said) {
  const mine = BUTTONS.filter((b) => b.leaf === leaf && b.re);
  const point = new Map();
  const add = (id, n) => point.set(id, (point.get(id) || 0) + n);
  for (const b of mine) if (b.re.test(name)) add(b.id, 3);
  for (const s of said) {
    const own = mine.filter((b) => b.re.test(s.own || ''));
    for (const b of own.length ? own : mine.filter((k) => k.re.test(s.common || ''))) add(b.id, 1);
  }
  if (!point.size) return [OTHER[leaf]];
  // 카페 밥, 호텔처럼 넓은 버튼은 점수가 같을 때 좁은 버튼 뒤로 민다
  const broad = new Set(['cafe', 'hotel', 'teishoku', 'washoku', 'izakaya', 'cafemeshi', 'onsen', 'higaeri']);
  return [...point].sort((a, b) => (b[1] - (broad.has(b[0]) ? 0.5 : 0)) - (a[1] - (broad.has(a[0]) ? 0.5 : 0))).slice(0, 3).map((x) => x[0]);
}
