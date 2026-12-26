import type { Definition, Stage } from '../model.js';

/**
 * The game as a readable outline (board DlgExport, *Download .txt*): every scene with its questions, answers (✓ the
 * right one), time, points and where it goes next. For reading, printing or pasting into a message; the JSON next to
 * it is the exact game that Import takes back.
 */
export function gameOutline(definition: Definition): string {
  const lines = [`GAME “${definition.title}”`, `starts at: ${definition.startNodeKey}`];
  for (const node of definition.nodes) {
    const parts = node.stages.length > 1 ? ` (${node.stages.length} ${plural(kindOf(node.stages[0]!))})` : '';
    lines.push('', `SCENE ${node.key} · ${kindOf(node.stages[0]!)}${parts}`);
    node.stages.forEach((stage, index) => lines.push(...stageLines(stage, node.stages.length > 1 ? `Q${index + 1} ` : '')));
    const out = definition.edges.filter(edge => edge.from === node.key);
    const options = (node.stages.find(stage => stage.kind === 'route')?.['options'] ?? []) as { key: string; label: string }[];
    for (const edge of out) {
      const option = options.find(entry => entry.key === edge.option);
      lines.push(option ? `  route “${option.label}” → ${edge.to}` : `  next: ${edge.to}`);
    }
    if (!out.length) lines.push('  next: (end of the game)');
  }
  return `${lines.join('\n')}\n`;
}

const record = (value: unknown) => (value && typeof value === 'object' ? value as Record<string, unknown> : {});
const list = (value: unknown) => (Array.isArray(value) ? value.map(record) : []);
const DECIDERS: Record<string, string> = { players: 'everyone votes', captains: 'captains vote', host: 'the host picks', random: 'picked at random', draw: 'drawn at random' };

function kindOf(stage: Stage): string {
  const input = record(stage['input']);
  if (stage.kind === 'collect') return ({ choice: 'Quiz', order: 'Put in order', text: 'Writing', media: 'Upload', drawing: 'Drawing' } as Record<string, string>)[String(input['kind'])] ?? 'Round';
  if (stage.kind === 'scoreboard' && stage['round'] === true) return 'Points this round';
  return ({ info: 'Info', scoreboard: 'Scoreboard', challenge: 'Challenge', vote: 'Vote', route: 'Party choice', minigame: 'Minigame', duel: 'Duel', teams: 'Pick teams', answers: 'Show answers', whowrote: 'Who wrote this?', aboutplayer: 'Quiz about a player', mostlikely: 'Most likely to…', quizboard: 'Quiz board' } as Record<string, string>)[stage.kind] ?? stage.kind;
}
const plural = (kind: string) => (kind === 'Quiz' ? 'questions' : 'parts');

function stageLines(stage: Stage, number: string): string[] {
  const out: string[] = [];
  const text = (stage.kind === 'info' ? stage.title : stage.prompt) ?? stage.title ?? '';
  out.push(number ? `  ${number}${oneLine(text)}` : stage.kind === 'info' ? `  title: ${oneLine(text)}` : `  ${oneLine(text)}`);
  const indent = number ? '     ' : '    ';
  const input = record(stage['input']); const scoring = record(stage['scoring']);
  if (input['kind'] === 'choice') {
    const right = scoring['kind'] === 'correct-choice' ? scoring['correctChoiceKey'] : null;
    out.push(indent + list(input['options']).map((option, index) => `${String.fromCharCode(65 + index)} ${String(option['label'])}${option['key'] === right ? ' ✓' : ''}`).join(' · '));
  }
  if (input['kind'] === 'order') {
    const order = Array.isArray(scoring['correctOrder']) ? scoring['correctOrder'] as string[] : [];
    const items = list(input['items']);
    const sorted = order.length ? order.map(key => items.find(item => item['key'] === key)).filter(item => item !== undefined) : items;
    out.push(`${indent}${order.length ? 'right order: ' : ''}${sorted.map(item => String(item['label'])).join(' → ')}`);
  }
  if (input['kind'] === 'number') {
    const unit = typeof input['unit'] === 'string' ? ` ${input['unit']}` : '';
    out.push(`${indent}${scoring['kind'] === 'closest-number' ? `right number: ${String(scoring['answer'])}${unit} · ` : ''}from ${String(input['min'])} to ${String(input['max'])}${unit}`);
  }
  if (stage.kind === 'quizboard') {
    const board = record(stage['board']); const rows = list(board['rows']);
    for (const category of list(board['categories'])) {
      const squares = Array.isArray(category['squares']) ? category['squares'].map(record) : [];
      const filled = rows.flatMap((row, index) => squares[index]?.['question'] ? [`${String(row['right'])} ${oneLine(String(squares[index]!['question']))}${squares[index]!['answer'] ? ` = ${oneLine(String(squares[index]!['answer']))}` : ''}`] : []);
      out.push(`${indent}${oneLine(String(category['name']))}`, ...filled.map(line => `${indent}  ${line}`));
    }
  }
  if (stage.kind === 'info' && stage.prompt) out.push(`    text: ${oneLine(stage.prompt)}`);
  if (stage.kind === 'route') {
    out.push(`${indent}decided by: ${DECIDERS[String(record(stage['decide'])['method'])] ?? 'everyone votes'}`);
  }
  if (stage.kind === 'minigame') out.push(`${indent}game: ${String(stage['game'] ?? '')}`);
  const facts: string[] = [];
  if (typeof stage.durationMs === 'number') facts.push(`time ${Math.round(stage.durationMs / 1000)} s`);
  const points = scoring['awardMilli'] ?? scoring['maxAwardMilli'] ?? stage['maxAwardMilli'];
  // Points are stored as thousandths, in a string ("10000" is 10 points).
  const whole = Number(points) / 1000; if (Number.isFinite(whole) && whole > 0) facts.push(`points ${whole}`);
  if (facts.length) out.push(indent + facts.join(' · '));
  return out;
}
const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();
