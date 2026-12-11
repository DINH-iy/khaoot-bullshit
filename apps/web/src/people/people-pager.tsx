import { useTexts } from '../i18n/texts.js';
import { PageButtons } from '../ui/paged-result-list.js';
import type { PeoplePaging } from './use-people-page.js';

/** Page buttons under a list of people: "51–100 of 1,113". */
export function PeoplePager({ paging }: { paging: PeoplePaging }) {
  const t = useTexts('people-pages'); const { data, page, pages, setPage } = paging;
  if (!data) return null;
  const from = page * data.pageSize + 1; const to = Math.min(data.total, from + data.people.length - 1);
  return <PageButtons page={page} pages={pages} onPage={setPage} label={t('range', { from: from.toLocaleString(), to: to.toLocaleString(), total: data.total.toLocaleString() })} />;
}
