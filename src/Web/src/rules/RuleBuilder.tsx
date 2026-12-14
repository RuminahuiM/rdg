// The rule builder: one row per condition (property, operator, value), joined with and / or.
// It only edits a list of conditions; RuleInput turns them into rule text.
import { Button, Field, Input, makeStyles, Select, Text, Textarea, tokens as fluent } from '@fluentui/react-components';
import { t } from '../strings/en';
import { findProperty, properties } from './language';
import { builderOperators, builderTypes, isListOperator, listValues, type Condition, type Join } from './builder';

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '12px' },
  hint: { color: fluent.colorNeutralForeground3, fontSize: fluent.fontSizeBase200 },
  rows: { listStyleType: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '8px' },
  row: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'flex-start' },
  property: { minWidth: '220px', flex: '1 1 220px' },
  operator: { minWidth: '150px', flex: '0 1 170px' },
  value: { minWidth: '200px', flex: '2 1 240px' },
  actions: { display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' },
});

const builderProperties = properties
  .filter((p) => builderTypes.includes(p.type))
  .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

let nextId = 1;
export const newCondition = (): Condition => ({ id: nextId++, property: '', operator: 'eq', value: '' });
export const withIds = (rows: Omit<Condition, 'id'>[]): Condition[] => rows.map((row) => ({ ...row, id: nextId++ }));

export interface RuleBuilderProps {
  conditions: Condition[];
  join: Join;
  onChange: (conditions: Condition[], join: Join) => void;
}

export function RuleBuilder({ conditions, join, onChange }: RuleBuilderProps) {
  const s = useStyles();
  const update = (id: number, patch: Partial<Condition>) =>
    onChange(
      conditions.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      join,
    );

  const changeProperty = (c: Condition, name: string) => {
    const type = findProperty(name)?.type;
    const operators = type ? builderOperators(type) : [];
    const operator = operators.includes(c.operator) ? c.operator : (operators[0] ?? 'eq');
    const value = type === 'Boolean' ? 'true' : findProperty(c.property)?.type === 'Boolean' ? '' : c.value;
    update(c.id, { property: name, operator, value: isListOperator(operator) ? value : (value.split('\n')[0] ?? '') });
  };

  const changeOperator = (c: Condition, operator: string) => {
    const value = isListOperator(operator) ? c.value : (c.value.split('\n')[0] ?? '');
    update(c.id, { operator, value });
  };

  return (
    <div className={s.root} role="group" aria-label={t.builder.conditions}>
      <Text className={s.hint}>{t.builder.builderHint}</Text>
      {conditions.length === 0 && <Text className={s.hint}>{t.builder.empty}</Text>}
      <ul className={s.rows}>
        {conditions.map((c, index) => {
          const n = index + 1;
          const type = findProperty(c.property)?.type;
          const operators = type ? builderOperators(type) : ['eq'];
          return (
            <li key={c.id} className={s.row} aria-label={t.builder.condition(n)}>
              <Field className={s.property}>
                <Select aria-label={t.builder.property(n)} value={c.property} onChange={(_, d) => changeProperty(c, d.value)}>
                  <option value="">{t.builder.propertyPlaceholder}</option>
                  {builderProperties.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field className={s.operator}>
                <Select
                  aria-label={t.builder.operator(n)}
                  value={c.operator}
                  disabled={!type}
                  onChange={(_, d) => changeOperator(c, d.value)}
                >
                  {operators.map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field className={s.value}>
                {type === 'Boolean' && !isListOperator(c.operator) ? (
                  <Select
                    aria-label={t.builder.booleanValue(n)}
                    value={c.value === 'false' ? 'false' : 'true'}
                    onChange={(_, d) => update(c.id, { value: d.value })}
                  >
                    <option value="true">{t.builder.true}</option>
                    <option value="false">{t.builder.false}</option>
                  </Select>
                ) : isListOperator(c.operator) ? (
                  <Textarea
                    aria-label={t.builder.listValue(n)}
                    value={c.value}
                    rows={Math.min(Math.max(listValues(c.value).length + 1, 2), 6)}
                    onChange={(_, d) => update(c.id, { value: d.value })}
                  />
                ) : (
                  <Input aria-label={t.builder.value(n)} value={c.value} onChange={(_, d) => update(c.id, { value: d.value })} />
                )}
              </Field>
              <Button
                appearance="subtle"
                aria-label={t.builder.remove(n)}
                onClick={() =>
                  onChange(
                    conditions.filter((x) => x.id !== c.id),
                    join,
                  )
                }
              >
                {t.builder.removeLabel}
              </Button>
            </li>
          );
        })}
      </ul>
      <div className={s.actions}>
        <Button onClick={() => onChange([...conditions, newCondition()], join)}>{t.builder.add}</Button>
        <Field label={t.builder.join} orientation="horizontal">
          <Select value={join} onChange={(_, d) => onChange(conditions, d.value === 'or' ? 'or' : 'and')}>
            <option value="and">{t.builder.joinAnd}</option>
            <option value="or">{t.builder.joinOr}</option>
          </Select>
        </Field>
      </div>
    </div>
  );
}
