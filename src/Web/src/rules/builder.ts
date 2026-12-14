// Turns builder conditions into rule text and back. The builder only offers simple rules:
// one level, conditions joined only with -and or only with -or. Anything else is refused here
// (and stays in the text editor); the engine via /rules/validate remains the only judge of validity.
import { findProperty, operatorsByType, tokenize, type PropertyType, type Token } from './language';

export type Join = 'and' | 'or';

export interface Condition {
  /** Only for React keys. */
  id: number;
  /** Property name without "user.", empty while the row is new. */
  property: string;
  operator: string;
  /** Text, "true" / "false" for Boolean, one value per line for in and notIn. */
  value: string;
}

export type RefusalReason = 'parentheses' | 'not' | 'collection' | 'mixedJoin' | 'property' | 'operator' | 'value' | 'syntax';

export type ParseResult = { ok: true; join: Join; conditions: Omit<Condition, 'id'>[] } | { ok: false; reason: RefusalReason };

/** Property types the builder can build conditions for. */
export const builderTypes: PropertyType[] = ['String', 'Boolean', 'Date'];

export function isListOperator(operator: string): boolean {
  return operator === 'in' || operator === 'notIn';
}

export function builderOperators(type: PropertyType): string[] {
  return builderTypes.includes(type) ? operatorsByType[type] : [];
}

const quote = (text: string) => `"${text.replace(/"/g, '`"')}"`;

/** The values of an in / notIn row: one per line, empty lines dropped. */
export function listValues(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '');
}

function conditionText(c: Condition): string | null {
  const property = findProperty(c.property);
  if (!property) return null; // A row without a property is not part of the rule yet.
  const left = `user.${property.name} -${c.operator}`;
  if (isListOperator(c.operator)) return `${left} [${listValues(c.value).map(quote).join(', ')}]`;
  if (property.type === 'Boolean') return `${left} ${c.value === 'false' ? 'false' : 'true'}`;
  return `${left} ${quote(c.value)}`;
}

/** Rule text for the conditions; rows without a property are left out. */
export function toRuleText(conditions: Condition[], join: Join): string {
  return conditions
    .map(conditionText)
    .filter((text): text is string => text !== null)
    .join(` -${join} `);
}

type Cursor = { tokens: Token[]; pos: number };

function decodeString(text: string): string | null {
  if (text.length < 2) return null;
  const q = text.charAt(0);
  if ((q !== '"' && q !== "'") || text.charAt(text.length - 1) !== q) return null;
  const inner = text.slice(1, -1);
  return q === '"' ? inner.replace(/`"/g, '"') : inner.replace(/''/g, "'");
}

const refuse = (reason: RefusalReason): ParseResult => ({ ok: false, reason });

/** Reads the rule text as builder conditions, or says why the builder cannot show it. */
export function parseRule(rule: string): ParseResult {
  if (!rule.trim()) return { ok: true, join: 'and', conditions: [] };
  const tokens = tokenize(rule);
  const cursor: Cursor = { tokens, pos: 0 };
  const conditions: Omit<Condition, 'id'>[] = [];
  let join: Join | null = null;

  for (;;) {
    const first = cursor.tokens[cursor.pos];
    if (!first) return refuse('syntax');
    if (first.kind === 'punct' && (first.text === '(' || first.text === ')')) return refuse('parentheses');
    if (first.kind === 'logical' && first.text.replace(/^[-–—−]/, '').toLowerCase() === 'not') return refuse('not');
    if (first.kind !== 'property') return refuse('syntax');
    const name = /^user\.(\w+)$/i.exec(first.text)?.[1];
    const property = name ? findProperty(name) : undefined;
    if (!property) return refuse('property');

    const opToken = cursor.tokens[cursor.pos + 1];
    if (opToken?.kind !== 'operator') return refuse('syntax');
    const opName = opToken.text.replace(/^[-–—−]/, '').toLowerCase();
    if (!builderTypes.includes(property.type) || opName === 'any' || opName === 'all') return refuse('collection');
    const operator = operatorsByType[property.type].find((o) => o.toLowerCase() === opName);
    if (!operator) return refuse('operator');

    let value: string;
    let next: number;
    if (isListOperator(operator)) {
      const items: string[] = [];
      let k = cursor.pos + 2;
      if (cursor.tokens[k]?.text !== '[') return refuse('value');
      k += 1;
      for (;;) {
        const item = cursor.tokens[k];
        const text = item?.kind === 'string' ? decodeString(item.text) : null;
        if (text === null || text.includes('\n')) return refuse('value');
        items.push(text);
        k += 1;
        const sep = cursor.tokens[k]?.text;
        k += 1;
        if (sep === ']') break;
        if (sep !== ',') return refuse('value');
      }
      value = items.join('\n');
      next = k;
    } else {
      const token = cursor.tokens[cursor.pos + 2];
      if (!token) return refuse('syntax');
      if (property.type === 'Boolean') {
        const word = token.text.toLowerCase();
        if (token.kind !== 'value' || (word !== 'true' && word !== 'false')) return refuse('value');
        value = word;
      } else {
        const text = token.kind === 'string' ? decodeString(token.text) : null;
        if (text === null) return refuse('value');
        value = text;
      }
      next = cursor.pos + 3;
    }
    conditions.push({ property: property.name, operator, value });

    const joinToken = cursor.tokens[next];
    if (!joinToken) break;
    const word = joinToken.kind === 'logical' ? joinToken.text.replace(/^[-–—−]/, '').toLowerCase() : '';
    if (word !== 'and' && word !== 'or') return refuse('syntax');
    if (join && join !== word) return refuse('mixedJoin');
    join = word;
    cursor.pos = next + 1;
  }
  return { ok: true, join: join ?? 'and', conditions };
}
