// 낱말표에 없는 한자 토막의 읽는 법을 표(src/dict/yomi-names.mjs)에서 찾는다. 표에 없으면 null 이고, 그 이름은 일본어로만 보인다.
import { NAMES } from '../dict/yomi-names.mjs';

const table = new Map(NAMES.trim().split('\n').map((l) => { const at = l.lastIndexOf('='); return [l.slice(0, at), l.slice(at + 1)]; }));
/** 토막과 가게 이름으로 찾는다. sure 가 false 면 짐작이다. 한 글자는 가게마다 달리 읽혀, 다른 가게에서 본 읽기면 짐작으로 친다 */
export function readKanji(ja, name) {
  const own = table.get(`${ja}@${name}`), any = own ?? table.get(ja);
  return any ? { yo: any.replace('?', ''), sure: !any.endsWith('?') && (!!own || [...ja].length > 1) } : null;
}
