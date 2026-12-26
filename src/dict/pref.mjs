// 도도부현. slug 의 둘째 마디(jp-fukuoka-hakata 의 fukuoka)로 찾는다. area 는 고르기 화면의 묶음.
export const PREF = {
  hokkaido: ['北海道', '홋카이도', 'north'], aomori: ['青森県', '아오모리', 'north'], iwate: ['岩手県', '이와테', 'north'], miyagi: ['宮城県', '미야기', 'north'], akita: ['秋田県', '아키타', 'north'], yamagata: ['山形県', '야마가타', 'north'], fukushima: ['福島県', '후쿠시마', 'north'],
  ibaraki: ['茨城県', '이바라키', 'kanto'], tochigi: ['栃木県', '도치기', 'kanto'], gunma: ['群馬県', '군마', 'kanto'], saitama: ['埼玉県', '사이타마', 'kanto'], chiba: ['千葉県', '지바', 'kanto'], tokyo: ['東京都', '도쿄', 'tokyo'], kanagawa: ['神奈川県', '가나가와', 'kanto'],
  niigata: ['新潟県', '니가타', 'chubu'], toyama: ['富山県', '도야마', 'chubu'], ishikawa: ['石川県', '이시카와', 'chubu'], fukui: ['福井県', '후쿠이', 'chubu'], yamanashi: ['山梨県', '야마나시', 'chubu'], nagano: ['長野県', '나가노', 'chubu'], gifu: ['岐阜県', '기후', 'chubu'], shizuoka: ['静岡県', '시즈오카', 'chubu'], aichi: ['愛知県', '아이치', 'chubu'], mie: ['三重県', '미에', 'chubu'],
  shiga: ['滋賀県', '시가', 'kansai'], kyoto: ['京都府', '교토', 'kansai'], osaka: ['大阪府', '오사카', 'kansai'], hyogo: ['兵庫県', '효고', 'kansai'], nara: ['奈良県', '나라', 'kansai'], wakayama: ['和歌山県', '와카야마', 'kansai'],
  tottori: ['鳥取県', '돗토리', 'west'], shimane: ['島根県', '시마네', 'west'], okayama: ['岡山県', '오카야마', 'west'], hiroshima: ['広島県', '히로시마', 'west'], yamaguchi: ['山口県', '야마구치', 'west'], tokushima: ['徳島県', '도쿠시마', 'west'], kagawa: ['香川県', '가가와', 'west'], ehime: ['愛媛県', '에히메', 'west'], kochi: ['高知県', '고치', 'west'],
  fukuoka: ['福岡県', '후쿠오카', 'kyushu'], saga: ['佐賀県', '사가', 'kyushu'], nagasaki: ['長崎県', '나가사키', 'kyushu'], kumamoto: ['熊本県', '구마모토', 'kyushu'], oita: ['大分県', '오이타', 'kyushu'], miyazaki: ['宮崎県', '미야자키', 'kyushu'], kagoshima: ['鹿児島県', '가고시마', 'kyushu'], okinawa: ['沖縄県', '오키나와', 'kyushu'],
};
export const AREAS = [['kyushu', '규슈·오키나와'], ['kansai', '간사이'], ['tokyo', '도쿄'], ['kanto', '간토'], ['chubu', '주부'], ['north', '홋카이도·도호쿠'], ['west', '주고쿠·시코쿠']];
export const prefOf = (slug) => PREF[slug.split('-')[1]] || ['', '', 'kanto'];
