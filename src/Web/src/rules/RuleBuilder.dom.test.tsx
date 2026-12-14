import { useState } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { FluentProvider, webLightTheme } from '@fluentui/react-components';
import { RuleInput } from './RuleInput';

const validated: string[] = [];
const server = setupServer(
  http.post('*/api/rules/validate', async ({ request }) => {
    const { rule } = (await request.json()) as { rule: string };
    validated.push(rule);
    return HttpResponse.json({ valid: true, errors: [], referencedGroupIds: [] });
  }),
);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
beforeEach(() => {
  validated.length = 0;
});

function Host({ initial, onText }: { initial: string; onText: (rule: string) => void }) {
  const [rule, setRule] = useState(initial);
  return (
    <FluentProvider theme={webLightTheme}>
      <RuleInput
        value={rule}
        onChange={(next) => {
          setRule(next);
          onText(next);
        }}
      />
    </FluentProvider>
  );
}

const editorText = () => document.querySelector('.cm-content')?.textContent ?? '';

describe('RuleInput with the builder', () => {
  it('builds a rule, validates the text and switches back to the text editor', async () => {
    const user = userEvent.setup();
    const texts: string[] = [];
    render(<Host initial="" onText={(r) => texts.push(r)} />);

    await user.click(screen.getByRole('tab', { name: 'Builder' }));
    await user.selectOptions(screen.getByLabelText('Property, condition 1'), 'city');
    await user.type(screen.getByLabelText('Value, condition 1'), 'Bern');
    expect(texts.at(-1)).toBe('user.city -eq "Bern"');

    await user.click(screen.getByRole('button', { name: 'Add condition' }));
    await user.selectOptions(screen.getByLabelText('Property, condition 2'), 'accountEnabled');
    expect(
      within(screen.getByLabelText('Operator, condition 2'))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['eq', 'ne']);
    await user.selectOptions(screen.getByLabelText('Value, condition 2'), 'false');
    await user.selectOptions(screen.getByLabelText('Join the conditions with'), 'or');
    expect(texts.at(-1)).toBe('user.city -eq "Bern" -or user.accountEnabled -eq false');
    expect(editorText()).toBe('user.city -eq "Bern" -or user.accountEnabled -eq false');
    await waitFor(() => expect(validated.at(-1)).toBe('user.city -eq "Bern" -or user.accountEnabled -eq false'));

    await user.selectOptions(screen.getByLabelText('Operator, condition 1'), 'in');
    await user.type(screen.getByLabelText('Values, one per line, condition 1'), '{Enter}Zurich');
    expect(texts.at(-1)).toBe('user.city -in ["Bern", "Zurich"] -or user.accountEnabled -eq false');

    await user.click(screen.getByRole('button', { name: 'Remove condition 2' }));
    expect(texts.at(-1)).toBe('user.city -in ["Bern", "Zurich"]');

    await user.click(screen.getByRole('tab', { name: 'Text' }));
    expect(screen.queryByLabelText('Property, condition 1')).not.toBeInTheDocument();
    expect(document.querySelector('.cm-content')?.getAttribute('contenteditable')).toBe('true');
    await user.click(screen.getByRole('tab', { name: 'Builder' }));
    expect(screen.getByLabelText('Property, condition 1')).toHaveValue('city');
    expect(screen.getByLabelText('Operator, condition 1')).toHaveValue('in');
  });

  it('opens a simple rule in the builder', async () => {
    const user = userEvent.setup();
    render(<Host initial='user.city -eq "Bern" -and user.department -startsWith "IT"' onText={() => undefined} />);
    await user.click(screen.getByRole('tab', { name: 'Builder' }));
    expect(screen.getByLabelText('Property, condition 2')).toHaveValue('department');
    expect(screen.getByLabelText('Value, condition 2')).toHaveValue('IT');
    expect(screen.getByLabelText('Join the conditions with')).toHaveValue('and');
  });

  it('keeps a rule it cannot show in the text editor and never changes it', async () => {
    const user = userEvent.setup();
    const onText = vi.fn();
    const rule = '(user.city -eq "Bern") -or -not user.mail -eq "x"';
    render(<Host initial={rule} onText={onText} />);
    await user.click(screen.getByRole('tab', { name: 'Builder' }));
    expect(screen.getByRole('tab', { name: 'Text' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByLabelText('Property, condition 1')).not.toBeInTheDocument();
    expect(screen.getByText('This rule stays in the text editor.').parentElement).toHaveTextContent('It uses parentheses.');
    expect(onText).not.toHaveBeenCalled();
    expect(editorText()).toBe(rule);
  });
});
