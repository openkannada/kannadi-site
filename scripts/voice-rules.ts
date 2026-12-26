// The writing rules voice-lint checks the built site against.

const RULES: [RegExp, string][] = [
  [/—/u, "em dash"],
  [/\s–\s/u, "en dash used as a dash"],
  [/·/u, "middle dot"],
  [/\p{Extended_Pictographic}/u, "emoji"],
  [/\b(actually|really|just|simply|basically|literally|truly|very)\b/i, "filler word"],
  [/\b(seamless(ly)?|effortless(ly)?|leverage|delve|robust|cutting-edge|game[- ]changer|revolutionary|unlock|supercharge|blazing|world-class|best-in-class|powerful|magical?|next-generation|state-of-the-art)\b/i, "hype word"],
  [/\b(in today's|it's worth noting|whether you're)\b/i, "stock phrase"],
  [/\b\w+(ise|ised|ising|isation)s?\b/i, "British spelling"],
  [/\b(colour|behaviour|favour|honour|centre|analyse|analysing|modelling|labelled|travelled|catalogue|licence)s?\b/i, "British spelling"],
  [/\b(two|three|four|five|six|seven|eight|nine|ten|twenty|hundred|thousand)\b/i, "number in words"],
  [/, not (?!only\b)(a |an |the )?\w+\b/i, '"X, not Y" construction'],
  [/\b(step[- ]by[- ]step|one[- ]by[- ]one|easily|effortlessly|in (just )?a few clicks|in (just )?seconds|hassle[- ]free|right here)\b/i, "vague process phrase"],
  [/\b(your|our|my|its|their|his|her) own\b/i, '"own" that adds nothing'],
  [/\b(no sign-?up( needed| required)?|no registration( needed| required)?|no login required|beta)\b/i, "label"],
  [/\b(please note|note that|keep in mind|rest assured|disclaimer)\b/i, "disclaimer"],
];
// Words the rules would catch that are fine where they stand.
const ALLOWED = [/\b(precise|wise|otherwise|likewise|rise|sunrise|surprise|exercise|advise|devise|revise|promise|premise|expertise|enterprise|concise|noise|raise|praise|franchise|merchandise|compromise|demise|despise|tortoise)\b|\bvery few\b/gi];

export interface VoiceProblem {
  line: number;
  rule: string;
  match: string;
  text: string;
}

/** Every rule a text breaks, by line; inline code and the allowed words are skipped. */
export function voiceProblems(text: string): VoiceProblem[] {
  const clean = text.replace(/`[^`]*`/g, "").replace(ALLOWED[0]!, "");
  const found: VoiceProblem[] = [];
  for (const [line, i] of clean.split("\n").map((l, n) => [l, n + 1] as const)) {
    for (const [rule, name] of RULES) {
      const m = line.match(rule);
      if (m) found.push({ line: i, rule: name, match: m[0], text: line.trim().slice(0, 100) });
    }
  }
  return found;
}
