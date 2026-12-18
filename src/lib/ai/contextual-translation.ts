// Original closed context glossary and compositional predicate rules.
// Only use immediately adjacent, bounded cue evidence supplied by the caller.
// Ambiguous or unsupported senses abstain; no model or network request.
type Sense = {
  id: string;
  meaning: string;
  subject: string;
  clue: RegExp;
  predicates: Readonly<Record<string, string>>;
};
const senses: Readonly<Record<string, readonly Sense[]>> = {
  bank: [
    { id:"river", meaning:"bờ sông", subject:"Bờ sông", clue:/\b(?:river|stream|waterway|riverbank)\b/i, predicates:{"was flooded":"bị ngập","is flooded":"đang bị ngập","was damaged":"đã bị hư hại"} },
    { id:"finance", meaning:"ngân hàng", subject:"Ngân hàng", clue:/\b(?:deposit|withdraw|loan|mortgage|banking|financial institution)\b/i, predicates:{"was closed":"đã đóng cửa","is closed":"đang đóng cửa","is open":"đang mở cửa","was flooded":"bị ngập"} },
  ],
  current: [
    { id:"electrical", meaning:"dòng điện", subject:"Dòng điện", clue:/\b(?:electrical|electric circuit|battery|voltage|ampere|resistor|electron)\b/i, predicates:{"is too high":"quá lớn","is too low":"quá thấp","is high":"lớn","is low":"thấp","is zero":"bằng không"} },
    { id:"water", meaning:"dòng chảy", subject:"Dòng chảy", clue:/\b(?:river|ocean|stream|tide|water flow)\b/i, predicates:{"is strong":"mạnh","is weak":"yếu","is too strong":"quá mạnh"} },
  ],
  port: [
    { id:"network", meaning:"cổng", subject:"Cổng", clue:/\b(?:TCP|UDP|network|firewall|socket|network administrator)\b/i, predicates:{"is open":"đang mở","is closed":"đang đóng","was closed":"đã đóng"} },
    { id:"harbor", meaning:"cảng", subject:"Cảng", clue:/\b(?:ship|harbor|harbour|dock|shipping vessel)\b/i, predicates:{"is open":"đang mở cửa","is closed":"đang đóng cửa","was closed":"đã đóng cửa"} },
  ],
  charge: [
    { id:"electric", meaning:"điện tích", subject:"Điện tích", clue:/\b(?:electron|proton|electric charge|electrostatic|electrical)\b/i, predicates:{"is negative":"là âm","is positive":"là dương","is zero":"bằng không"} },
    { id:"fee", meaning:"phí", subject:"Phí", clue:/\b(?:invoice|billing|payment|fee|credit card)\b/i, predicates:{"is high":"cao","is low":"thấp","is zero":"bằng không"} },
  ],
};

export function resolveContextualTerm(term: string, nearby: readonly string[]): { meaning: string; evidence: string; sense: Sense } | undefined {
  const key=term.trim().toLowerCase();
  if (!Object.hasOwn(senses,key)) return;
  // Do not accept arbitrary long context or conflict between nearby cues.
  const bounded=nearby.filter(text=>text.length>0 && text.length<=240);
  if (!bounded.length || bounded.length>2) return;
  const matches=senses[key].filter(sense=>bounded.some(text=>sense.clue.test(text)));
  if (matches.length!==1) return;
  return {meaning:matches[0].meaning,evidence:bounded.find(text=>matches[0].clue.test(text))!,sense:matches[0]};
}

export function translateContextualSentence(source: string, nearby: readonly string[], sourceLanguage: string, targetLanguage: string): {translation:string;evidence:string} | undefined {
  if (sourceLanguage!=="English" || targetLanguage!=="Vietnamese" || source.length>150) return;
  const normalized=source.trim().replace(/\s+/g," ").toLowerCase();
  // A closed sentence pattern, not broad translation or a context guess.
  const statement=normalized.match(/^the (bank|current|port|charge) (.+)\.$/);
  if (statement) {
    const match=resolveContextualTerm(statement[1],nearby);
    const predicate=match && Object.hasOwn(match.sense.predicates,statement[2]) ? match.sense.predicates[statement[2]] : undefined;
    if (match && predicate) return {translation:`${match.sense.subject} ${predicate}.`,evidence:match.evidence};
  }
  const instruction=normalized.match(/^(close|open) the port\.$/);
  if (instruction) {
    const match=resolveContextualTerm("port",nearby);
    if (match) return {translation:`Hãy ${instruction[1]==="close"?"đóng":"mở"} ${match.meaning}.`,evidence:match.evidence};
  }
}
