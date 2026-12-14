import { describe, expect, it } from 'vitest';
import { parseRule, toRuleText, type Condition } from './builder';

const c = (property: string, operator: string, value: string, id = 1): Condition => ({ id, property, operator, value });

describe('toRuleText', () => {
  it('writes one condition per kind of value', () => {
    expect(toRuleText([c('city', 'eq', 'Bern')], 'and')).toBe('user.city -eq "Bern"');
    expect(toRuleText([c('accountEnabled', 'eq', 'true')], 'and')).toBe('user.accountEnabled -eq true');
    expect(toRuleText([c('accountEnabled', 'ne', 'false')], 'and')).toBe('user.accountEnabled -ne false');
    expect(toRuleText([c('department', 'in', 'IT\n\n Sales ')], 'and')).toBe('user.department -in ["IT", "Sales"]');
    expect(toRuleText([c('department', 'notIn', 'IT')], 'and')).toBe('user.department -notIn ["IT"]');
  });

  it('joins with and or or, and leaves out rows without a property', () => {
    const rows = [c('city', 'eq', 'Bern', 1), c('', 'eq', '', 2), c('department', 'startsWith', 'IT', 3)];
    expect(toRuleText(rows, 'and')).toBe('user.city -eq "Bern" -and user.department -startsWith "IT"');
    expect(toRuleText(rows, 'or')).toBe('user.city -eq "Bern" -or user.department -startsWith "IT"');
    expect(toRuleText([], 'and')).toBe('');
  });

  it('escapes double quotes the way the rule language does', () => {
    expect(toRuleText([c('displayName', 'eq', 'a"b')], 'and')).toBe('user.displayName -eq "a`"b"');
  });
});

describe('parseRule', () => {
  it('reads an empty rule as no conditions', () => {
    expect(parseRule('  ')).toEqual({ ok: true, join: 'and', conditions: [] });
  });

  it('reads simple rules', () => {
    expect(parseRule('user.city -eq "Bern" -or user.accountEnabled -eq true -or user.department -in ["IT", \'Sales\']')).toEqual({
      ok: true,
      join: 'or',
      conditions: [
        { property: 'city', operator: 'eq', value: 'Bern' },
        { property: 'accountEnabled', operator: 'eq', value: 'true' },
        { property: 'department', operator: 'in', value: 'IT\nSales' },
      ],
    });
  });

  it('accepts any case for operators and properties', () => {
    expect(parseRule('user.CITY -STARTSWITH "B" -AND user.mail -Contains "x"')).toMatchObject({
      ok: true,
      join: 'and',
      conditions: [
        { property: 'city', operator: 'startsWith' },
        { property: 'mail', operator: 'contains' },
      ],
    });
  });

  it('round-trips what it writes', () => {
    const rows = [c('displayName', 'eq', 'a"b', 1), c('department', 'notIn', 'IT\nHR', 2), c('accountEnabled', 'ne', 'false', 3)];
    const text = toRuleText(rows, 'or');
    const parsed = parseRule(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok)
      expect(
        toRuleText(
          parsed.conditions.map((x, i) => ({ ...x, id: i })),
          parsed.join,
        ),
      ).toBe(text);
  });

  it.each([
    ['(user.city -eq "Bern") -and (user.mail -eq "x")', 'parentheses'],
    ['user.city -eq "Bern" -and (user.mail -eq "x" -or user.mail -eq "y")', 'parentheses'],
    ['-not user.city -eq "Bern"', 'not'],
    ['user.city -eq "Bern" -and -not user.mail -eq "x"', 'not'],
    ['user.memberOf -any (group.objectId -in ["x"])', 'collection'],
    ['user.assignedPlans -any (assignedPlan.service -eq "x")', 'collection'],
    ['user.proxyAddresses -contains "x"', 'collection'],
    ['user.city -eq "a" -and user.mail -eq "b" -or user.mail -eq "c"', 'mixedJoin'],
    ['device.city -eq "a"', 'property'],
    ['user.nothingLikeThis -eq "a"', 'property'],
    ['user.accountEnabled -match "a"', 'operator'],
    ['user.city -endsWith "a"', 'operator'],
    ['user.city -eq null', 'value'],
    ['user.accountEnabled -eq "true"', 'value'],
    ['user.city -in "a"', 'value'],
    ['user.city -in ["a" "b"]', 'value'],
    ['user.city -eq "unclosed', 'value'],
    ['user.city -eq "a" -and', 'syntax'],
    ['user.city "a"', 'syntax'],
    ['user.city -eq', 'syntax'],
  ])('refuses %s', (rule, reason) => {
    expect(parseRule(rule)).toEqual({ ok: false, reason });
  });
});
