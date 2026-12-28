import type { SourceDocument } from './types';
import type { SummaryKind } from './summaries';

export function summaryIntent(question: string): SummaryKind | null {
  if (!/summari[sz]e|summary|key points|chapters|सारांश|सार बत|संक्षेप|ਸਾਰਾਂਸ਼|ਸਾਰ ਦੱਸ|ਸੰਖੇਪ|ਸੰਖੇਪ|ਸੰਖੇਪ|ਸੰਖੇਪ|ਸਾਰ ਕੱਢ/iu.test(question)) return null;
  if (/key points|मुख्य बिंदु|ਮੁੱਖ ਨੁਕਤੇ/iu.test(question)) return 'Key points';
  if (/chapter|अध्याय|ਅਧਿਆਇ/iu.test(question)) return 'Chapters';
  if (/detail|विस्तार|ਵੇਰਵੇ/iu.test(question)) return 'Detailed';
  return 'Short';
}
export function resolveSummarySource(question: string, docs: SourceDocument[]) {
  const q = question.toLocaleLowerCase();
  const matches = docs.filter(d => q.includes(d.name.toLocaleLowerCase()) ||
    q.includes(d.name.replace(/\.[^.]+$/, '').toLocaleLowerCase()));
  return matches.length === 1 ? matches[0] : docs.length === 1 ? docs[0] : null;
}
