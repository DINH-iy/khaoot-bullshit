import { SAMPLE_GRAPH_QUESTION } from '@party/contracts';
import { LANGUAGES, type Language } from '../../i18n/language.js';
import { translate } from '../../i18n/texts.js';

const languages = Object.keys(LANGUAGES) as Language[];

export function isDefaultGraphQuestion(prompt: string | undefined) {
  if (!prompt?.trim() || prompt === SAMPLE_GRAPH_QUESTION) return true;
  return languages.some(language => {
    const game = translate('editor-catalog', 'draw-the-graph', undefined, language);
    return prompt === game || prompt === `${game}!` || prompt === translate('draw-the-graph', 'sampleQuestion', undefined, language);
  });
}
