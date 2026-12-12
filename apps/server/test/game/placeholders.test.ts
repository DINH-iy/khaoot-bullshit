import { describe, expect, it } from 'vitest';
import { fillPlaceholders, placeholderChain, placeholderForm, placeholderTokens, PlaceholderFieldsSchema, runPlaceholderChain } from '@party/contracts';

describe('placeholders in scene texts', () => {
  it('finds the known placeholders and the number and pick forms, each once; other braces are just text', () => {
    expect(placeholderTokens('{player} sings, {player} dances, {number:1-10} sips, {pick:sing|dance}, {unknown}, {x:1}, {}')).toEqual(['{player}', '{number:1-10}', '{pick:sing|dance}']);
    expect(placeholderForm('{number:10-1}')).toEqual({ kind: 'number', min: 1, max: 10 });
    expect(placeholderForm('{pick: sing | dance }')).toEqual({ kind: 'pick', options: ['sing', 'dance'] });
    expect(placeholderForm('{player}')).toBeNull();
    expect(placeholderTokens('{place:4} {teamPlace:2} {place:0} {place:100}')).toEqual(['{place:4}', '{teamPlace:2}']);
    expect(placeholderForm('{place:4}')).toEqual({ kind: 'place', place: 4 });
  });

  it('fills in what has a value and leaves the rest as written', () => {
    // `filled`: where each value now stands (the editor's Example tints it).
    expect(fillPlaceholders('{player} takes a shot, {team} watches', { '{player}': 'Ada' })).toEqual({ text: 'Ada takes a shot, {team} watches', filled: [{ start: 0, end: 3 }] });
  });

  it('moves formatting with the text around a placeholder that grew or shrank', () => {
    // "Go {player}!" with "Go" bold (0-2) and "!" red (11-12); the placeholder becomes "Bartholomew".
    const filled = fillPlaceholders('Go {player}!', { '{player}': 'Bartholomew' }, [{ start: 0, end: 2, bold: true }, { start: 11, end: 12, color: '#ff0000' }]);
    expect(filled.text).toBe('Go Bartholomew!');
    expect(filled.marks).toEqual([{ start: 0, end: 2, bold: true }, { start: 14, end: 15, color: '#ff0000' }]);
    // Formatting on the placeholder itself covers the whole name.
    expect(fillPlaceholders('{me}!', { '{me}': 'Ada' }, [{ start: 0, end: 4, italic: true }]).marks).toEqual([{ start: 0, end: 3, italic: true }]);
  });

  it('knows the game\'s own fields and chains, and nothing it cannot run', () => {
    expect(placeholderTokens('{fruits} {colors} {player:A} {everyone:Bo} {players | startsWith:A | list} {fruits|pick:2|list} {nope | list} {players | dance} {teams | team:Red}', ['fruits']))
      .toEqual(['{fruits}', '{player:A}', '{everyone:Bo}', '{players | startsWith:A | list}', '{fruits|pick:2|list}']);
    expect(placeholderChain('{player:A}')).toEqual({ source: 'players', filters: [{ kind: 'startsWith', text: 'A' }], pick: 1, show: 'one' });
    expect(placeholderChain('{players | team:Red | pick:2}')).toEqual({ source: 'players', filters: [{ kind: 'team', text: 'Red' }], pick: 2, show: 'list' });
    // A pick after the ending, or a filter after the pick, is not a chain.
    expect(placeholderChain('{players | list | pick}')).toBeNull();
    expect(placeholderChain('{players | pick | startsWith:A}')).toBeNull();
  });

  it('runs a chain on the room: filters, picks, lists and counts; "—" when nobody is left', () => {
    const room = { players: [{ name: 'Anna', team: 'Red', points: 12, place: 1 }, { name: 'ahmed', team: 'Blue', points: 12, place: 1 }, { name: 'Bo', team: 'Red', points: 5, place: 3 }, { name: 'Cleo', team: 'Red', points: 0, place: 4 }],
      teams: [{ name: 'Red', points: 17, place: 1 }, { name: 'Blue', points: 12, place: 2 }], fields: { fruits: ['apple', 'banana', 'cherry'] } };
    const first = () => 0;
    const run = (token: string) => runPlaceholderChain(placeholderChain(token, ['fruits'])!, room, first);
    expect(run('{everyone:a}')).toBe('Anna & ahmed');
    expect(['Anna', 'ahmed']).toContain(run('{player:A}'));
    expect(run('{players | team:red | count}')).toBe('3');
    expect(run('{players | contains:o | list}')).toBe('Bo & Cleo');
    expect(run('{players | team:Red | pick:2 | list}').split(' & ')).toHaveLength(2);
    expect(run('{fruits | pick:3 | list}').split(/, | & /).sort()).toEqual(['apple', 'banana', 'cherry']);
    expect(run('{players | startsWith:Z | list}')).toBe('—');
    expect(run('{teams | endsWith:d}')).toBe('Red');
    // Comparisons on the scores: points and place (ties share a place).
    expect(run('{players | points>=12 | list}')).toBe('Anna & ahmed');
    expect(run('{players | points<5 | list}')).toBe('Cleo');
    expect(run('{players | points!=12 | count}')).toBe('2');
    expect(run('{players | place<=1 | list}')).toBe('Anna & ahmed');
    expect(run('{players | team:Red | points>0 | list}')).toBe('Anna & Bo');
    expect(run('{teams | place=2}')).toBe('Blue');
    expect(run('{teams | points>100 | list}')).toBe('—');
    // How a game went: as given per player (the server works it out).
    const outcomes = { ...room, players: room.players.map((player, index) => ({ ...player, outcomes: index === 0 ? { last: 'won' as const } : index === 3 ? { last: 'lost' as const, 'reaction duel': 'lost' as const } : {} })) };
    expect(runPlaceholderChain(placeholderChain('{players | won:last}')!, outcomes, first)).toBe('Anna');
    expect(runPlaceholderChain(placeholderChain('{players | lost:"Reaction duel" | list}')!, outcomes, first)).toBe('Cleo');
    expect(placeholderChain('{fruits | won:last}', ['fruits'])).toBeNull();
    // Fields have no scores.
    expect(placeholderChain('{fruits | points>1}', ['fruits'])).toBeNull();
  });

  it('a field\'s name is a word that is not already a placeholder, and unique', () => {
    expect(PlaceholderFieldsSchema.safeParse([{ name: 'fruits', values: ['apple'] }]).success).toBe(true);
    for (const name of ['player', 'Players', 'two words', '1st', 'pick']) expect(PlaceholderFieldsSchema.safeParse([{ name, values: ['x'] }]).success, name).toBe(false);
    expect(PlaceholderFieldsSchema.safeParse([{ name: 'a', values: ['x'] }, { name: 'A', values: ['y'] }]).success).toBe(false);
  });
});
