// Plain-language problem messages for game authors. `code` keeps the
// validator's exact rule so tools and tests can rely on it.
const RULES: Record<string, string> = {
  'Unreachable node': 'Nothing leads to this scene. Connect a scene to it, or delete it.',
  'Unconnected route option': 'A route option is not connected to a scene yet.',
  'Unknown route option': 'A connection belongs to a route option that no longer exists.',
  'Duplicate route option': 'A route option has more than one connection.',
  'Route options must lead to different scenes': 'Two route options lead to the same scene. Give each option its own scene.',
  'Route choice must be its own node': 'A party choice must be a scene on its own.',
  'Only route choices branch': 'Only a party choice can lead to more than one scene.',
  'Branching requires a later definition format': 'This game uses an older format. Add a party choice to switch it to branching.',
  'Route choices require format 2': 'This game uses an older format without party choices.',
  'Cycle or invalid route': 'The connections go round in a circle. A game must always move forward.',
  'Self connection': 'A scene is connected to itself.',
  'Duplicate connection': 'Two connections join the same two scenes.',
  'Invalid default route': 'The default route is missing, not one of the options, or not needed.',
  'Host route choice has no timer': 'When the host decides the route, the choice cannot have a timer.',
  'Invalid vote source': 'This vote needs a writing or upload round, without points, that comes before it on every route.',
  'Invalid answers source': 'Show answers needs writing, upload, drawing or quiz rounds that can come before it.',
  'Show answers names a round before its vote': 'These answers are voted on later, so names would spoil the vote. Hide the names, or move this scene after the vote.',
  'Only rounds the host scores have judging criteria': 'Only a challenge, or a round the host gives points for, can have categories.',
  'Judging criteria replace the points by place: remove one of them': 'Categories replace the points by place: remove one of them.',
  'Invalid Who wrote this? source': 'Who wrote this? needs writing, upload or drawing rounds without points that always come before it.',
  'Who wrote this? uses a round that is also voted on': 'A vote also uses these answers. Guess them in Who wrote this? or vote on them, not both.',
  'Who wrote this? source may never be revealed': 'On some routes the Who wrote this? or quiz about a player scene is never played, so these answers would never be shown with names.',
  'Invalid most likely to source': 'Most likely to… takes statements from earlier writing rounds without points, played on every route before it.',
  'A quiz board needs at least one question': 'This Jeopardy board has no questions yet. Fill in at least one square.',
  'Write statements, or pick rounds where players write them': 'Write statements, or pick rounds where players write them.',
  'Invalid quiz about a player source': 'A quiz about a player takes earlier writing rounds without points, played on every route before it.',
  'Quiz about a player uses a round that is also voted on': 'A quiz about a player can\'t use a round that a vote or another guessing scene also uses.',
  'Pick the rounds with answers about the players, or answers from before the game': 'Pick the rounds with answers about the players, or answers from before the game.',
  'Pick the rounds whose answers are guessed, or answers from before the game': 'Pick the rounds whose answers are guessed, or answers from before the game.',
  'A spreadsheet of answers needs answers from before the game': 'A spreadsheet of answers only plays with answers given before the game: switch that on, or take the spreadsheet away.',
  'Vote source may never be revealed': 'On some routes these answers are never voted on, so they would never be shown with names.',
  'Game teams are used before they are defined': 'This round is played in teams, but on some route no Pick teams scene comes before it. Add one, or let everyone play for themselves.',
  'Captain vote needs teams earlier on every path': 'A captain vote needs teams to be made earlier on every route.',
  'Missing start node': 'Choose the scene the game starts with.',
  'Missing edge endpoint': 'A connection points to a scene that no longer exists.',
  'Duplicate node key': 'Two scenes have the same name.',
  'Duplicate stage key': 'Two parts of this scene have the same name.',
  'Duplicate edge key': 'Two connections have the same name.',
  'Invalid correct choice': 'The correct answer is not one of the options.',
  'Invalid correct order': 'The correct order must use every item exactly once.',
  'Only open rounds are judged': 'Only writing, upload and drawing rounds can get points from the host.',
  'Too many stages': 'This game has too many rounds (at most 200).',
  'Too many route choices': 'This game has too many party choices (at most 20).',
  'Too many connections': 'This game has too many connections.',
  'Route options must be unique': 'Two route options have the same name.',
  'Give every team a unique name': 'Every team needs its own name.',
  'Choice keys must be unique': 'Two answer options have the same name.',
  'Item keys must be unique': 'Two items have the same name.',
  'At most one team takes the rest': 'Only one team can take “the rest” of the players.',
  'Choose a minigame': 'Choose which minigame is played here. The game can be published once every minigame scene has one.',
  'This scene spins a wheel that does not exist': 'This scene spins a wheel that was removed. Choose another wheel or switch the wheel off for this scene.',
  'Duplicate wheel': 'Two wheels have the same name. Rename one.', 'Wheel entries must be unique': 'A wheel has the same entry twice.',
  'This minigame needs teams': 'Pass the pencil is played in teams. Set this round (or the game) to play in teams.',
  'Minigame settings are not valid': 'The minigame settings do not fit together. Check the times and points.',
  'Duel game settings are not valid': 'The settings of the duel’s game do not fit. Check them in the scene settings.',
  'An award is about a scene that does not exist': 'An end-of-game award is about a scene that was removed or renamed. Choose another scene for that award, or remove it.',
  'Write the explanation for this scene, or switch it off': 'The explanation is switched on but empty. Write it, or switch the explanation off.',
  'Scene names must be unique': 'Two scenes have the same name.',
  'Give the minigame either points per place or places, not both': 'This minigame has two sets of points by place. Set its points by place again in the scene settings.',
};
const FIELDS: Record<string, string> = {
  prompt: 'The text is empty or too long.', title: 'The title is empty or too long.', label: 'An option name is empty or too long.',
  options: 'This needs a different number of options.', items: 'This needs a different number of items.', durationMs: 'The timer must be between 1 second and 1 hour.',
  key: 'A name is missing or uses characters that are not allowed.', startNodeKey: 'Choose the scene the game starts with.',
  awardMilli: 'The points are not a valid number.', maxAwardMilli: 'The points are not a valid number.', awardPerVoteMilli: 'The points are not a valid number.',
  game: 'Choose which minigame this is.', stages: 'A scene needs at least one part.', nodes: 'A game needs at least one scene.', edges: 'There are too many connections.',
};
const words = (field: string) => field.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/Milli$|Ms$/, '').toLowerCase().trim();
/**
 * The message for one problem: a known rule; a check of our own (`custom`, already a plain sentence); a known
 * field; or, last, which setting it is and what the check said, so the author always learns what is wrong.
 */
export function friendlyMessage(code: string, path: string[], custom = false): string {
  if (RULES[code]) return RULES[code];
  if (custom && code.trim()) return /[.!?]$/.test(code.trim()) ? code.trim() : `${code.trim()}.`;
  const field = [...path].reverse().find(part => !/^\d+$/.test(part));
  if (field && FIELDS[field]) return FIELDS[field];
  return field ? `The setting “${words(field)}” is not valid: ${code.replace(/\.$/, '')}.` : `Something is not filled in correctly: ${code.replace(/\.$/, '')}.`;
}
