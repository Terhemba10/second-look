// Removes secrets before anything is stored or sent to an AI. Runs in the browser and on the server.

function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) d = d * 2 > 9 ? d * 2 - 9 : d * 2;
    sum += d;
  }
  return sum % 10 === 0;
}

const RULES: { kind: string; re: RegExp; test?: (m: string) => boolean }[] = [
  { kind: 'card number', re: /\b(?:\d[ -]?){12,18}\d\b/g, test: (m) => luhn(m.replace(/\D/g, '')) },
  { kind: 'bank account number', re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g },
  { kind: 'bank account number', re: /(?<=\b(?:account|acct|a\/c|routing)(?:\s*(?:number|no\.?|#))?\s*(?:is\s*)?[:#]?\s*)\d{6,17}\b/gi },
  { kind: 'sort code', re: /(?<=\bsort\s*code\s*(?:is\s*)?[:#]?\s*)\d{2}[- ]?\d{2}[- ]?\d{2}\b/gi },
  { kind: 'ID number', re: /\b\d{3}-\d{2}-\d{4}\b/g },
  { kind: 'ID number', re: /(?<=\b(?:passport|ssn|sin|national insurance|licen[cs]e)\s*(?:number|no\.?|#)\s*(?:is\s*)?[:#]?\s*)[A-Z0-9 -]{6,14}\d[A-D]?\b/gi },
  { kind: 'one-time code or PIN', re: /(?<=\b(?:code|otp|pin|cvv|cvc)\s*(?:number\s*)?(?:is\s*)?[:#=-]?\s*)\d{3,8}\b/gi },
  { kind: 'password', re: /(?<=\b(?:password|passcode|pwd)\s*(?:is\s+|[:=]\s*))\S+/gi },
];

export function maskSecrets(text: string): { text: string; found: string[] } {
  const found = new Set<string>();
  let out = text;
  for (const { kind, re, test } of RULES) {
    out = out.replace(re, (m) => {
      if (test && !test(m)) return m;
      found.add(kind);
      return `[hidden ${kind}]`;
    });
  }
  return { text: out, found: [...found] };
}
