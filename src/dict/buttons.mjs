// 자판기 버튼. 일본어 답에 이 낱말이 그 가게 이야기 안에 나오면 그 버튼에 식권이 들어간다.
// 미리 정해 둔 것은 낱말과 우리말 이름뿐이고, 어느 가게가 어느 버튼에 들어가는지는 답 원문이 정한다.
// re 는 그 음식을 파는 집이라고 볼 낱말, soft 는 재료나 분위기 말이라 re 에 걸린 것이 하나도 없을 때만 본다("鮮魚"는 이탈리안 식당 설명에도 나온다). name 은 가게 이름에서만 찾는 낱말.
// shop: 그 버튼에 든 가게를 부르는 말(없으면 "○○ 집"). paper: 버튼 종이색 묶음. 식당은 men 면, niku 고기, umi 바다, meshi 밥, sake 술, yo 서양. 카페는 cha 마실 것, yo 단것, meshi 밥과 빵, yu 자리. 목욕은 모두 yu

import { brandOf } from './brands.mjs';
import { DISHES } from './dishes.mjs';

export const PANELS = [
  { leaf: 'places-dining', id: 'meshi', ko: '밥', ja: '食事', unit: '집', ask: 'でおすすめのレストランは？' },
  { leaf: 'places-cafes', id: 'cha', ko: '카페', ja: '喫茶', unit: '집', ask: 'でおすすめのカフェは？' },
  { leaf: 'places-bathhouses', id: 'yu', ko: '목욕', ja: '入浴', unit: '곳', ask: 'でおすすめのサウナ・温浴施設は？' },
];

const D = 'places-dining', C = 'places-cafes', B = 'places-bathhouses';

export const BUTTONS = [
  // ── 밥 ──────────────────────────────────────────────
  { id: 'ramen', leaf: D, paper: 'men', ko: '라멘', ja: 'ラーメン', gloss: '돼지뼈·간장·된장 국물 면, 츠케멘', re: /ラーメン|らーめん|らあめん|らぁめん|拉麺|中華(?:そば|蕎麦)|支那そば|つけ麺|つけめん|担々麺|担担麺|坦々麺|豚骨|とんこつ|油そば|まぜそば|家系/, name: /麺屋|麺処|ら[ぁあー]?麺|noodle|ramen/i },
  { id: 'champon', leaf: D, paper: 'men', ko: '짬뽕', ja: 'ちゃんぽん', gloss: '나가사키식 해물 면, 사라우동', re: /ちゃんぽん|チャンポン|皿うどん/ },
  { id: 'udon', leaf: D, paper: 'men', ko: '우동', ja: 'うどん', gloss: '굵은 밀가루 면', re: /うどん|饂飩|きしめん|ほうとう/, name: /udon/i },
  { id: 'soba', leaf: D, paper: 'men', ko: '소바', ja: 'そば', gloss: '메밀국수', re: /(?<!中華)蕎麦|(?<!中華|焼き?|油|まぜ|支那|沖縄|ソーキ|の)そば(屋|処|店|切り|打ち|前|粉|がき|湯)|(手打ち|十割|二八|ざる|もり|天ざる|わんこ|へぎ|出雲|信州|戸隠|越前|おろし|鴨|かけ|日本|お|瓦)そば|せいろ|(?:^|[、・／/「（(\sは])そば(?=[、・／/」）)]|や|が(?:名物|人気|自慢|楽し|味わ)|を(?:提供|味わ|楽し|食べ))/ },
  { id: 'sushi', leaf: D, paper: 'umi', ko: '스시', ja: '寿司', gloss: '초밥, 회전초밥', re: /寿司|鮨|(?<![でま])すし(?![くて])|(?<![ァ-ヴー])スシ(?![ァ-ヴー])|鮓/, name: /寿し|sushi/i },
  { id: 'kaisen', leaf: D, paper: 'umi', ko: '해산물·회', ja: '海鮮', gloss: '사시미, 해산물 덮밥, 굴, 게, 복어', re: /海鮮|刺身|お造り|活魚|牡蠣|かき小屋|(?<!渡り)蟹(?!クリーム|コロッケ|の?トマト)|カニ料理|ふぐ|(?<!三)河豚|てっちり|雲丹(?!の?(?:クリーム)?パスタ|（うに）)|ごまさば|活イカ|イカの活|のどぐろ|白えび|藁焼き/, soft: /魚介|海の幸|鮮魚|魚料理|いくら(?!でも|か|で)|まぐろ|マグロ|鮪|しらす|かつお|鰹/, name: /魚(?!町|沼|津|住|の棚|べい)|海の幸|漁|oyster/i },
  { id: 'unagi', leaf: D, paper: 'umi', ko: '장어', ja: 'うなぎ', gloss: '장어구이 덮밥, 히츠마부시', re: /うなぎ|鰻(?!谷)|(?<!牛|鶏の|贅沢な)ひつまぶし(?!の鶏|風|スタイル|のよう)|穴子|あなご|うな重|うな丼|うな富士/ },
  { id: 'tempura', leaf: D, paper: 'umi', ko: '텐푸라', ja: '天ぷら', gloss: '튀김, 튀김 덮밥(텐동)', re: /天ぷら|天麩羅|てんぷら|天婦羅|天丼|かき揚げ/, name: /tempura/i },
  { id: 'yakiniku', leaf: D, paper: 'niku', ko: '야키니쿠', ja: '焼肉', gloss: '고기 구이, 호르몬(곱창)', re: /焼肉|焼き肉|ホルモン|カルビ/, name: /yakiniku/i },
  { id: 'gyutan', leaf: D, paper: 'niku', ko: '규탄', ja: '牛タン', gloss: '소 혀 구이', re: /牛タン|牛たん/ },
  { id: 'steak', leaf: D, paper: 'niku', ko: '스테이크·함바그', ja: 'ステーキ', gloss: '철판 구이, 고베규', re: /ステーキ|ハンバーグ|鉄板焼(?!そば)|ローストビーフ|神戸牛|神戸ビーフ/, name: /steak|teppan|鉄板/i },
  { id: 'yakitori', leaf: D, paper: 'niku', ko: '야키토리', ja: '焼き鳥', gloss: '닭꼬치, 닭 요리, 테바사키', re: /焼き鳥|焼鳥|やきとり|串焼|鶏料理|鳥料理|地鶏|手羽先|とり皮|鶏皮|チキン南蛮|とり天/, name: /yakitori/i },
  { id: 'tonkatsu', leaf: D, paper: 'niku', ko: '돈카츠', ja: 'とんかつ', gloss: '돈카츠, 규카츠, 미소카츠', re: /とんかつ|トンカツ|豚カツ|カツ丼|かつ丼|牛かつ|牛カツ|味噌カツ|みそかつ|カツレツ|ヒレカツ|ロースカツ/ },
  { id: 'kushikatsu', leaf: D, paper: 'niku', ko: '쿠시카츠', ja: '串カツ', gloss: '꼬치 튀김', re: /串カツ|串かつ|串揚げ/ },
  { id: 'jingisukan', leaf: D, paper: 'niku', ko: '징기스칸', ja: 'ジンギスカン', gloss: '양고기 철판 구이', re: /ジンギスカン|ラム肉|羊肉/ },
  { id: 'motsunabe', leaf: D, paper: 'niku', ko: '모츠나베', ja: 'もつ鍋', gloss: '곱창 전골', re: /もつ鍋|モツ鍋/ },
  { id: 'mizutaki', leaf: D, paper: 'niku', ko: '미즈타키', ja: '水炊き', gloss: '닭 육수 전골', re: /水炊き/ },
  { id: 'nabe', leaf: D, paper: 'niku', ko: '전골·오뎅', ja: '鍋・おでん', gloss: '샤부샤부, 스키야키, 창코나베, 오뎅', re: /しゃぶしゃぶ|すき焼|すきやき|ちゃんこ|鍋料理|おでん|湯豆腐/ },
  { id: 'okonomiyaki', leaf: D, paper: 'meshi', ko: '오코노미야키', ja: 'お好み焼き', gloss: '철판 부침, 몬자야키, 야키소바', re: /お好み焼|もんじゃ|焼きそば|広島焼/ },
  { id: 'takoyaki', leaf: D, paper: 'meshi', ko: '타코야키', ja: 'たこ焼き', gloss: '문어 풀빵', re: /たこ焼|タコ焼/ },
  { id: 'akashiyaki', leaf: D, paper: 'meshi', ko: '아카시야키', ja: '明石焼き', gloss: '달걀 반죽에 문어를 넣고 국물에 찍어 먹는 풀빵', re: /明石焼|玉子焼き?(?:\s?本家|専門店)/ },
  { id: 'gyoza', leaf: D, paper: 'meshi', ko: '교자', ja: '餃子', gloss: '군만두', re: /餃子|ギョーザ|ぎょうざ/, name: /gyo[uz]/i },
  { id: 'chuka', leaf: D, paper: 'meshi', ko: '중화요리', ja: '中華', gloss: '마파두부, 딤섬, 볶음밥', re: /中華料理|中国料理|北京料理|小籠包|麻婆|点心|飲茶|炒飯|チャーハン|台湾料理|四川|広東|上海料理|北京ダック|町中華|中華(?!そば|蕎麦)/, name: /飯店|菜館|酒家|chinese/i },
  { id: 'curry', leaf: D, paper: 'meshi', ko: '카레', ja: 'カレー', gloss: '카레라이스, 수프 카레', re: /カレー/, name: /curry|spice/i },
  { id: 'yoshoku', leaf: D, paper: 'yo', ko: '경양식', ja: '洋食', gloss: '오므라이스, 하야시라이스, 나폴리탄', re: /洋食|オムライス|ハヤシライス|ビーフシチュー|ナポリタン|グラタン|ドリア|エビフライ|コロッケ|トルコライス/ },
  { id: 'teishoku', leaf: D, paper: 'meshi', ko: '정식·덮밥', ja: '定食・丼', gloss: '밥과 국이 딸린 한 상, 오반자이, 솥밥', re: /(?<!インドの)定食|(?<!イタリア|イタリアン|欧風|洋風|洋食|ワイン|フレンチ|スペイン|アジアン|エスニック|韓国|中華|大衆|餃子|焼肉|ホルモン)食堂|大衆食堂|親子丼|牛丼|海鮮丼|おばんざい|丼|御膳|釜飯|釜めし|おにぎり|お茶漬け|鯛めし|鶏飯/ },
  { id: 'washoku', leaf: D, paper: 'meshi', ko: '일식', ja: '和食・会席', gloss: '두루 내는 일식집, 가이세키, 갓포, 료테이, 교토 요리', re: /和食|会席|懐石|割烹|料亭|日本料理|(?<![北南東])京料理|精進料理|卓袱|しっぽく/ },
  { id: 'izakaya', shop: '이자카야', leaf: D, paper: 'sake', ko: '이자카야', ja: '居酒屋', gloss: '술과 안주, 로바타, 야타이(포장마차)', re: /居酒屋|酒場|炉端|ろばた|炉ばた|立ち飲み|屋台(?!の(?:よう|雰囲気)|風|感)|ビアホール|(?<!ティ|ニ|カー|バイ)バル(?![サコセバトブーカナド])/, soft: /日本酒|焼酎|地酒|クラフトビール/, name: /(?<!中国)酒(?!家|楼)|呑/ },
  { id: 'kyodo', leaf: D, paper: 'meshi', ko: '향토 요리', ja: '郷土料理', gloss: '그 고장에서만 먹는 음식', re: /郷土料理|ご当地|名物料理|郷土の味|馬刺|きりたんぽ|せんべい汁|味噌煮込|台湾ラーメン|あんかけスパ|明太|治部煮|ずんだ|芋煮|(?:盛岡|別府)冷麺|じゃじゃ麺|柿の葉|湯葉|鱧|太平燕|佐世保バーガー|富山ブラック/ },
  { id: 'okinawa', leaf: D, paper: 'meshi', ko: '오키나와 요리', ja: '沖縄料理', gloss: '오키나와 소바, 고야 참푸루, 타코라이스', re: /沖縄そば|沖縄料理|ゴーヤ|タコライス|ソーキ|琉球料理|あぐー|アグー/ },
  { id: 'italian', shop: '이탈리안 식당', leaf: D, paper: 'yo', ko: '이탈리안', ja: 'イタリアン', gloss: '파스타, 피자', re: /イタリアン|イタリア(?:料理|食堂|家庭料理)|パスタ|ピザ|ピッツァ|ピッツェ|トラットリア|リストランテ|オステリア|スパゲッ/, name: /italian|trattoria|ristorante|osteria|pizz|cucina|pasta/i },
  { id: 'french', shop: '프렌치 식당', leaf: D, paper: 'yo', ko: '프렌치', ja: 'フレンチ', gloss: '프랑스 요리, 비스트로', re: /フレンチ(?!トースト|フライ|プレス|ドレ|ブル)|フランス(?:料理|郷土料理|家庭料理)|(?<!アジアン)ビストロ|ワイン食堂|ガストロノミー/, name: /bistro|brasserie|french/i },
  { id: 'kakkoku', leaf: D, paper: 'yo', ko: '다른 나라 요리', ja: '各国料理', gloss: '태국, 인도, 스페인, 멕시코, 한국 요리', re: /韓国料理|タイ料理|インド料理|南インド|ビリヤニ|アジア料理|アジアン料理|アジアンビストロ|ベトナム料理|ベトナムカフェ|メキシコ|メキシカン|スペイン(?:料理|バル)|パエリ[アヤ]|エスニック|ネパール|トルコ料理|ロシア料理|ハワイアン|(?<!「)アメリカン|ハンバーガー/ },
  { id: 'hotel', shop: '호텔 식당·뷔페', leaf: D, paper: 'yo', ko: '호텔·뷔페', ja: 'ビュッフェ', gloss: '호텔 식당, 뷔페, 전망 레스토랑', re: /ビュッフェ|ブッフェ|バイキング|ホテル(?!のよう|ライク|出身|クオリティ)|スカイレストラン|展望レストラン/, name: /hotel|buffet/i },
  { id: 'cafe', shop: '카페 겸 식당', leaf: D, paper: 'cha', ko: '카페·디저트', ja: 'カフェ', gloss: '카페에서 먹는 밥과 디저트', re: /カフェ|喫茶|パンケーキ|パフェ|ベーカリー/, soft: /スイーツ/, name: /cafe|café|coffee/i },
  { id: 'gai', shop: '식당가·시장', leaf: D, paper: 'yu', ko: '식당가·시장', ja: 'レストラン街・市場', gloss: '여러 집이 한 건물이나 골목에 모인 곳. 일행끼리 입맛이 다를 때', re: /(?!)/ },
  { id: 'sonota', shop: '식당', leaf: D, paper: 'meshi', ko: '그 밖의 집', ja: 'その他', gloss: '위 버튼의 낱말이 답에 없는 집', re: null },

  // ── 찻집 ────────────────────────────────────────────
  { id: 'kissa', shop: '킷사텐', leaf: C, paper: 'cha', ko: '킷사텐', ja: '喫茶店', gloss: '옛날식 다방, 레트로', re: /(?<!(?:カフェ|ショップ|スイーツ|軽食|ダイニング|バー|パン|ベーカリー)\s?[・、/／]\s?)喫茶(?!(?:店|室)?\s?[・、/／]\s?(?:カフェ|軽食|スイーツ|コーヒー))/, soft: /レトロ|昭和/ },
  { id: 'coffee', shop: '스페셜티 커피 집', leaf: C, paper: 'cha', ko: '스페셜티 커피', ja: '自家焙煎', gloss: '직접 볶는 집, 핸드드립', re: /スペシャ(?:ル|リ)ティ|自家焙煎|焙煎|ロースター|ハンドドリップ|ラテアート|コーヒースタンド|サイフォン|ネルドリップ/, soft: /エスプレッソ/ },
  { id: 'morning', shop: '모닝 세트가 있는 카페', leaf: C, paper: 'meshi', ko: '모닝 세트', ja: 'モーニング', gloss: '아침에 커피와 함께 나오는 토스트 세트', re: /モーニング|朝食|朝ごはん|早朝/ },
  { id: 'pancake', shop: '팬케이크 카페', leaf: C, paper: 'yo', ko: '팬케이크', ja: 'パンケーキ', gloss: '핫케이크, 와플', re: /パンケーキ|ホットケーキ|ワッフル/ },
  { id: 'parfait', shop: '파르페·케이크 카페', leaf: C, paper: 'yo', ko: '파르페·케이크', ja: 'パフェ・ケーキ', gloss: '타르트, 푸딩, 빙수, 젤라토', re: /パフェ|(?<!パン|ホット)ケーキ|タルト|(?<!和)スイーツ|プリン|シュークリーム|ドーナツ|モンブラン|ミルフィーユ|カヌレ|クレープ|パティスリー|洋菓子|ジェラート|ソフトクリーム|アイスクリーム|かき氷/ },
  { id: 'matcha', shop: '말차·일본 디저트 카페', leaf: C, paper: 'cha', ko: '말차·일본 디저트', ja: '抹茶・甘味', gloss: '화과자, 안미쓰, 와라비모치, 일본 차', re: /抹茶|和カフェ|和スイーツ|甘味|和菓子|あんみつ|ぜんざい|わらび餅|団子|日本茶|ほうじ茶|茶寮/, soft: /茶房/ },
  { id: 'bakery', shop: '빵과 샌드위치가 있는 카페', leaf: C, paper: 'meshi', ko: '빵·샌드위치', ja: 'パン・サンド', gloss: '빵집 카페, 토스트, 프렌치토스트, 크루아상', re: /ベーカリー|パン屋|ブーランジェリー|サンドイッチ|サンドウィッチ|クロワッサン|トースト/ },
  { id: 'cafemeshi', shop: '밥 되는 카페', leaf: C, paper: 'meshi', ko: '카페 밥', ja: 'カフェごはん', gloss: '점심 플레이트, 카레, 파스타', re: /ランチ|プレート|カレー|パスタ|オムライス|ごはん|定食|ハンバーグ|バーガー|ロコモコ|タコライス|丼/ },
  { id: 'kominka', shop: '옛집을 고친 카페', leaf: C, paper: 'yu', ko: '옛집 카페', ja: '古民家カフェ', gloss: '오래된 민가, 상가, 창고, 양옥을 고쳐 쓰는 곳', re: /古民家|町家|町屋|長屋|土蔵|蔵造り(?!の(?:町|街)並み)|蔵を(?:改|リノベ|活用|再生)|洋館(?!の中にいるよう|の図書館)|武家屋敷(?!跡|が並|通り)|築(?:約)?(?:\d{2,3}|[一二三四五六七八九十百]+)年/ },
  { id: 'tea', shop: '홍차를 내는 카페', leaf: C, paper: 'cha', ko: '홍차·스콘', ja: '紅茶', gloss: '밀크티, 스콘, 애프터눈 티', re: /紅茶|アフタヌーンティー|スコーン|(?<!パー)ティー(?:ルーム|サロン|ハウス)/ },
  { id: 'dengen', shop: '콘센트·와이파이가 있는 카페', leaf: C, paper: 'yu', ko: '콘센트·와이파이', ja: '電源・Wi-Fi', gloss: '노트북 펴고 앉기 좋다고 한 곳', re: /電源|Wi-?Fi|(?<!手)作業|ワーク(?!ス(?!ペース)|ショップ)|勉強|コンセント|パソコン|PC作業/i },
  { id: 'yoru', shop: '밤 카페', leaf: C, paper: 'yu', ko: '밤 카페', ja: '夜カフェ', gloss: '늦게까지 여는 곳, 술도 파는 곳', re: /夜カフェ|深夜|24時|お酒|カクテル|ワイン(?!グラス|レッド|カラー)|(?<![ァ-ヴー])バー(?![ァ-ヴー])|カフェバー|cafe\s?bar|カフェ＆バー/i },
  { id: 'terrace', shop: '전망·테라스 카페', leaf: C, paper: 'yu', ko: '전망·테라스', ja: 'テラス・眺め', gloss: '바다, 강, 정원이 보이는 자리', re: /(?<!カフェ)テラス(?!店)|(?<!空間を|店内を|映像を|様子を)眺め|景色|夜景|オーシャンビュー|海が見え|海を望|庭園|リバーサイド|屋上|絶景/ },
  { id: 'hon', shop: '책·고양이·그림 카페', leaf: C, paper: 'yu', ko: '책·고양이·그림', ja: 'ブック・猫', gloss: '북카페, 동물 카페, 갤러리 카페', re: /ブックカフェ|本屋|書店|猫カフェ|ドッグカフェ|保護猫|ギャラリー|(?<!ラテ)アート(?!な|の?よう|ホテル|スト)/ },
  { id: 'chain', shop: '체인 카페', leaf: C, paper: 'yu', ko: '체인 카페', ja: 'チェーン', gloss: '스타벅스, 코메다, 도토루 같은 곳', re: /スターバックス|スタバ|コメダ|星乃珈琲|ドトール|タリーズ|上島珈琲|サンマルク|ブルーボトル|エクセルシオール|プロント|ルノアール/ },
  { id: 'sonota-c', shop: '카페', leaf: C, paper: 'meshi', ko: '그 밖의 집', ja: 'その他', gloss: '위 버튼의 낱말이 답에 없는 집', re: null },

  // ── 목욕 ────────────────────────────────────────────
  { id: 'onsen', shop: '천연 온천', leaf: B, paper: 'yu', ko: '천연 온천', ja: '天然温泉', gloss: '땅에서 솟는 온천수, 가케나가시(흘려보내기)', re: /天然温泉|源泉|(?<!水の?|水を)(?:かけ流し|掛け流し)|(?<!人工)温泉/ },
  { id: 'sento', shop: '동네 목욕탕', leaf: B, paper: 'yu', ko: '동네 목욕탕', ja: '銭湯', gloss: '센토, 공중목욕탕', re: /(?<!スーパー)銭湯|公衆浴場/ },
  { id: 'sauna', shop: '사우나', leaf: B, paper: 'yu', ko: '사우나', ja: 'サウナ', gloss: '로우류, 냉탕, 바깥 바람 쐬기', re: /サウナ|ロウリュ|アウフグース|ととの|水風呂|外気浴/ },
  { id: 'super', shop: '대형 목욕 시설', leaf: B, paper: 'yu', ko: '대형 목욕 시설', ja: 'スーパー銭湯', gloss: '슈퍼센토, 건강랜드, 암반욕, 만화방', re: /スーパー銭湯|健康ランド|(?<![ァ-ヴー])スパ(?![ァ-ヴー])|スパリゾート|岩盤浴|リラクゼーション|漫画|マンガ|コミック/, soft: /温浴施設/, name: /(?<![a-z])spa(?![a-z])/i },
  { id: 'roten', shop: '노천탕이 있는 곳', leaf: B, paper: 'yu', ko: '노천탕', ja: '露天風呂', gloss: '바깥에 있는 탕', re: /露天/ },
  { id: 'kashikiri', shop: '개인실·가족탕이 있는 곳', leaf: B, paper: 'yu', ko: '개인실·가족탕', ja: '個室・貸切', gloss: '혼자나 일행끼리만 쓰는 탕과 사우나', re: /個室|貸切|家族風呂|プライベート/ },
  { id: 'shinya', shop: '심야·24시간 목욕 시설', leaf: B, paper: 'yu', ko: '심야·24시간', ja: '深夜・24時間', gloss: '밤새 여는 곳, 캡슐 호텔이 딸린 곳', re: /24時間|深夜|オールナイト|朝まで|カプセル/ },
  { id: 'higaeri', shop: '당일 입욕이 되는 곳', leaf: B, paper: 'yu', ko: '당일 입욕', ja: '日帰り', gloss: '묵지 않고 탕만 쓸 수 있다고 한 곳', re: /日帰り|立ち寄り湯|外来入浴|宿泊者以外/ },
  { id: 'sonota-b', shop: '사우나·목욕탕', leaf: B, paper: 'meshi', ko: '그 밖의 곳', ja: 'その他', gloss: '위 버튼의 낱말이 답에 없는 곳', re: null },
];

/** 찾기 칸에서 이렇게 쳐도 그 버튼이 나오게 하는 말 */
export const ALSO = {
  ramen: '라면 츠케멘 돈코츠 시오라멘', champon: '나가사키짬뽕 사라우동', udon: '가락국수 사누키', soba: '메밀 메밀국수', sushi: '초밥 회전초밥 스시야 오마카세', kaisen: '회 사시미 해산물 카이센동 굴 게 복어', unagi: '우나기 히츠마부시 장어덮밥', tempura: '덴푸라 튀김 텐동 덴뿌라',
  yakiniku: '고기 소고기 와규 호르몬 곱창 불고기', gyutan: '우설 소혀 규탕', steak: '스테이크 함바그 함박 고베규 철판', yakitori: '닭꼬치 야끼토리 테바사키 닭날개', tonkatsu: '돈까스 돈가스 규카츠 카츠동 미소카츠', kushikatsu: '꼬치튀김 쿠시아게', jingisukan: '양고기 칭기즈칸', motsunabe: '곱창전골 모쓰나베', mizutaki: '닭백숙 닭전골', nabe: '샤브샤브 샤부샤부 스키야키 전골 오뎅 창코나베',
  okonomiyaki: '오코노미야끼 몬자 몬쟈 야키소바 히로시마야키', takoyaki: '타코야끼 문어빵', gyoza: '만두 군만두 교쟈', chuka: '중국집 중식 딤섬 마파두부', curry: '커리 수프카레 스프카레', yoshoku: '오므라이스 하야시라이스 나폴리탄 양식', teishoku: '정식 덮밥 규동 백반 오야코동', washoku: '일식코스 가이세키 오마카세 갓포', izakaya: '술집 선술집 포장마차 야타이 이자까야', kyodo: '향토 명물',
  okinawa: '고야참푸루 타코라이스', italian: '파스타 피자 이태리 이탈리아', french: '프랑스 비스트로', kakkoku: '한식 태국 인도 베트남 멕시코 할랄', hotel: '뷔페 전망 조식', cafe: '디저트 브런치', gai: '시장 푸드코트 식당가',
  kissa: '다방 레트로 깃사텐', coffee: '핸드드립 원두 로스터리', morning: '아침 조식 토스트', pancake: '와플 핫케이크', parfait: '디저트 케이크 푸딩 빙수 파르페', matcha: '녹차 화과자 당고 안미츠', bakery: '빵 빵집 샌드위치 토스트 프렌치토스트', kominka: '고민가 고택 한옥 옛날집', tea: '밀크티 애프터눈티 티룸 스콘', cafemeshi: '브런치 점심 오므라이스', dengen: '노트북 작업 콘센트 와이파이', yoru: '밤 심야 늦게', terrace: '전망 바다 테라스 뷰', hon: '북카페 고양이 갤러리', chain: '스타벅스 코메다 도토루 블루보틀',
  onsen: '온천 천연온천', sento: '센토 대중탕 목욕탕', sauna: '사우나 로우류 냉탕', super: '대욕장 찜질방 건강랜드 암반욕 슈퍼센토', roten: '노천온천 로텐부로', kashikiri: '가족탕 전세탕 프라이빗 개인사우나', shinya: '캡슐호텔 24시간 심야', higaeri: '당일온천 당일치기온천 히가에리',
};

/** 번호로 찾는 표. 한 동네에 몰린 음식은 그 동네 자판기에서 버튼이 되므로 음식 이름도 함께 담는다 */
export const BUTTON = Object.fromEntries([...BUTTONS, ...DISHES].map((b) => [b.id, b]));
/** 그 버튼에 든 가게를 부르는 말: "미즈타키 집", "킷사텐", "천연 온천" */
export const shopNoun = (b) => b.shop || `${b.ko} 집`;
/** 버튼을 고르는 낱말 가운데 정규식 기호가 없는 것만 (화면에 규칙을 보일 때 쓴다) */
export const wordsOf = (b, max = 8) => (b.re ? b.re.source.split('|').filter((w) => /^[^\\()[\]?+*{}.^$]+$/.test(w)).slice(0, max) : []);
export const WHAT = { 'places-dining': '식당', 'places-cafes': '카페', 'places-bathhouses': '사우나·목욕탕' }; // 목욕 질문은 サウナ・温浴施設 를 묻는다. 온천만 묻는 말이 아니다
export const OTHER = { 'places-dining': 'sonota', 'places-cafes': 'sonota-c', 'places-bathhouses': 'sonota-b' };

/**
 * 가게 이름과 그 가게를 말한 대목들에서 버튼을 고른다. said 는 [{ own, common }].
 * 이름에 낱말이 있으면 3점, 대목에 있으면 대목마다 1점. 점수가 높은 버튼 셋까지. 널리 알려진 체인은 이름만으로 안다(brands.mjs).
 * 여러 가게를 한 줄에 적은 대목은 이 가게 몫(own)에서 먼저 찾고, 거기 단서가 없을 때만 모두에게 걸리는 말(common), 그다음 묶음 제목(sect, "### 寿司・海鮮")을 본다.
 * 점수가 같으면 답에 먼저 적힌 말이 앞이다: "ナポリピッツァのほか、生牡蠣も" 는 이탈리안이 먼저다.
 */
/** 묶음 제목이 가리키는 버튼 하나. "### 焼肉・ホルモン" 은 야키니쿠지만 "### ランチ・ラーメン" 이나 "### 寿司・海鮮" 으로는 그 집이 어느 쪽인지 모른다 */
export function sectKind(mine, sect = '') {
  const parts = (sect.split('\n').pop() || '').replace(/^[#\s\d.．、)）*•・-]+/, '').replace(/[（(【][^）)】]*[）)】]/g, '').replace(/(?:の)?(?:おすすめ|人気|名店|専門店|お店|店|系)+(?:\d+選)?/g, '').split(/[・、／/&＆+＋|｜]|(?<=.)と(?=.)/).filter((x) => x.trim());
  const hit = parts.map((x) => mine.filter((b) => b.re.test(x)));
  return parts.length && hit.every((h) => h.length === 1 && h[0] === hit[0][0]) ? hit[0][0] : null;
}

/** 카페 밥, 호텔처럼 넓은 버튼은 점수가 같을 때 좁은 버튼 뒤로 민다 */
const BROAD = new Set(['cafe', 'hotel', 'teishoku', 'washoku', 'izakaya', 'cafemeshi', 'onsen', 'higaeri']);
/** 주인이 전에 하던 음식: "フレンチ、イタリアン、和食の経験を持つ店主" 가 하는 라멘집은 프렌치가 아니다 */
const CAREER = /(?:[ァ-ヴー一-龥]+[、・])*[ァ-ヴー一-龥]+の経験を持つ/g;
/** 글에서 가게 이름이 놓인 자리 [처음, 끝]. raw 는 띄어쓰기를 없앤 이름일 수 있다 */
const nameIn = (text, raw) => { if (!raw) return [-1, -1]; const i = text.indexOf(raw); if (i >= 0) return [i, i + raw.length]; const m = new RegExp([...raw].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'), 'i').exec(text); return m ? [m.index, m.index + m[0].length] : [-1, -1]; };
/** 이름을 줄줄이 댄 글에서 앞 가게의 괄호 속 말: "「○○」（イタリアン）、天厨菜館（北京料理）" 의 イタリアン */
const theirs = (b, text, raw) => { const [n] = nameIn(text, raw); return n > 0 && /[)）][、,・と\s「『]*$/.test(text.slice(0, n)) && !b.re.test(text.slice(n)); };

/** 괄호 안에 여러 집을 늘어놓은 자리인가: "ホテルのレストラン各店（鉄板焼 桜、スーツァン・レストラン陳 など）". 뒤에 오는 설명은 그 집들 모두의 이야기다 */
const inList = (text, raw) => { const [n, to] = nameIn(text, raw); if (n < 0) return false; const open = Math.max(text.lastIndexOf('（', n), text.lastIndexOf('(', n)); if (open < 0 || /[）)]/.test(text.slice(open, n))) return false; const rest = text.slice(to).split(/[）)]/)[0]; return rest.length < 60 && /、|など/.test(text.slice(open, n) + rest); };
/** "寿司なら、炭焼 うな富士（うなぎ）も" 처럼 머리말이 이름과 다른 음식을 말하면 머리말을 버린다. 이름이 말하는 음식을 믿는다 */
const notMine = (text, raw, bold, mine) => { if (!bold.length) return text; const [n] = nameIn(text, raw), m = n > 0 && /^[\s・*-]*([^、。\n]{1,14})(?:なら|では|は)[、,\s「『]*$/.exec(text.slice(0, n)); if (!m) return text; const said = mine.filter((b) => b.re.test(m[1])).map((b) => b.id); return said.length && !said.some((id) => bold.includes(id)) ? text.slice(n) : text; };

export function buttonsFor(leaf, name, said) {
  const mine = BUTTONS.filter((b) => b.leaf === leaf && b.re), known = leaf === 'places-dining' && brandOf(name);
  const point = new Map(), sure = new Set(), first = new Map(); // sure: 약한 낱말 말고 굳은 낱말에 걸린 버튼, first: 그 말이 처음 나온 자리
  // 이 가게 이름 앞에 적힌 말은 앞 가게 이야기일 수 있어 뒤로 민다. "駅近でうどん：もり家" 처럼 쌍점으로 끝나는 머리말은 이 집 이야기다
  const seen = (b, text, raw) => { const [n, to] = nameIn(text, raw), after = n >= 0 && !/[:：]\s*[「『]?$/.test(text.slice(0, n)), tail = after ? text.slice(to).search(b.re) : text.search(b.re), at = tail >= 0 ? tail : 1000 + text.search(b.re); if (at !== 999) first.set(b.id, Math.min(first.get(b.id) ?? 1e9, at)); };
  const add = (id, n, firm = true) => { point.set(id, (point.get(id) || 0) + n); if (firm) sure.add(id); };
  if (known) add(known, 3);
  // '○○食堂'은 밥집 말고도 흔히 쓰는 이름이라 정식 버튼의 근거로는 약하게 본다. 이름을 뺀 글에서 다시 찾는다
  const canteen = (b) => b.id === 'teishoku' && /食堂/.test(name) && !b.re.test(name.replace(/食堂/g, ''));
  for (const b of mine) if (b.re.test(name)) { add(b.id, canteen(b) ? 1 : 3); if (!canteen(b)) first.set(b.id, name.search(b.re) - 1000); } else if (b.name?.test(name)) { add(b.id, 1); first.set(b.id, -500); } // 이름에 적힌 음식이 여럿이면 적힌 순서대로(鮨とラーメン)
  const bold = mine.filter((b) => !BROAD.has(b.id) && b.re.test(name)).map((b) => b.id); // 이름이 음식을 말하는 집(鉄板焼 桜)
  for (const s of said) for (const text0 of [s.own, s.common]) {
    const text = notMine((text0 || '').replace(CAREER, ''), s.as, bold, mine), group = s.shared > 1 || inList(text, s.as);
    const has = (b) => b.re.test(canteen(b) ? text.replaceAll(name, '').replaceAll(s.as || name, '') : text) && !theirs(b, text, s.as) && !(group && bold.length && !bold.includes(b.id) && !BROAD.has(b.id));
    const firm = mine.filter(has), hit = firm.length ? firm : mine.filter((b) => b.soft?.test(text || ''));
    for (const b of hit) { add(b.id, firm.length ? 1 : 0.5, !!firm.length); seen(b, text, s.as); }
    if (hit.length) break; // 이 가게 몫에 단서가 있으면 함께 걸리는 말은 보지 않는다
  }
  if (!point.size) for (const s of said) { const b = sectKind(mine, s.sect); if (b) add(b.id, 0.5); }
  if (sure.size) for (const id of [...point.keys()]) if (!sure.has(id)) point.delete(id);
  if (!point.size) return [OTHER[leaf]];
  const weigh = ([id, n]) => n - (BROAD.has(id) ? 0.5 : 0) + (id === 'sento' ? 0.5 : 0); // 동네 목욕탕은 시설의 종류라 사우나, 노천탕 같은 딸린 것보다 앞에 둔다
  return [...point].sort((a, b) => weigh(b) - weigh(a) || (first.get(a[0]) ?? 1e9) - (first.get(b[0]) ?? 1e9)).slice(0, 3).map((x) => x[0]);
}
