// The rule field of the group form: the text editor, plus an optional builder for simple rules.
// The rule text stays the only thing that is saved and validated; the builder just writes it.
import { useEffect, useState } from 'react';
import { makeStyles, Tab, TabList, Text, tokens as fluent } from '@fluentui/react-components';
import { t } from '../strings/en';
import { RuleEditor, type RuleEditorProps } from './RuleEditor';
import { RuleBuilder, newCondition, withIds } from './RuleBuilder';
import { parseRule, toRuleText, type Condition, type Join, type RefusalReason } from './builder';

const useStyles = makeStyles({
  tabs: { marginBottom: '8px' },
  note: { display: 'block', marginBottom: '8px', color: fluent.colorNeutralForeground2, fontSize: fluent.fontSizeBase200 },
});

type Mode = 'text' | 'builder';

export function RuleInput(props: RuleEditorProps) {
  const { value, onChange } = props;
  const s = useStyles();
  const [mode, setMode] = useState<Mode>('text');
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [join, setJoin] = useState<Join>('and');
  const [refusal, setRefusal] = useState<RefusalReason | null>(null);

  // A note about a refused rule is only true for the text it was made for.
  useEffect(() => setRefusal(null), [value]);

  // The text changed from outside the builder (for example a suggestion link): read it again.
  // If the builder cannot show it any more, the rule goes back to the text editor untouched.
  useEffect(() => {
    if (mode !== 'builder' || value === toRuleText(conditions, join)) return;
    const parsed = parseRule(value);
    if (parsed.ok) {
      setConditions(withIds(parsed.conditions));
      setJoin(parsed.join);
    } else {
      setMode('text');
      setRefusal(parsed.reason);
    }
  }, [mode, value, conditions, join]);

  const select = (next: Mode) => {
    if (next === mode) return;
    if (next === 'text') {
      setMode('text');
      return;
    }
    const parsed = parseRule(value);
    if (!parsed.ok) {
      setRefusal(parsed.reason);
      return;
    }
    setConditions(parsed.conditions.length ? withIds(parsed.conditions) : [newCondition()]);
    setJoin(parsed.join);
    setRefusal(null);
    setMode('builder');
  };

  const edit = (next: Condition[], nextJoin: Join) => {
    setConditions(next);
    setJoin(nextJoin);
    onChange?.(toRuleText(next, nextJoin));
  };

  const builder = mode === 'builder';
  return (
    <div>
      <TabList
        className={s.tabs}
        size="small"
        aria-label={t.builder.modes}
        selectedValue={mode}
        onTabSelect={(_, d) => select(d.value as Mode)}
      >
        <Tab value="text">{t.builder.modeText}</Tab>
        <Tab value="builder">{t.builder.modeBuilder}</Tab>
      </TabList>
      {refusal && !builder && (
        <Text className={s.note} role="status">
          <strong>{t.builder.refusedTitle}</strong> {t.builder.refused[refusal]}
        </Text>
      )}
      {builder && <RuleBuilder conditions={conditions} join={join} onChange={edit} />}
      {builder && <Text className={s.note}>{t.builder.lockedNote}</Text>}
      <RuleEditor {...props} locked={builder} />
    </div>
  );
}
