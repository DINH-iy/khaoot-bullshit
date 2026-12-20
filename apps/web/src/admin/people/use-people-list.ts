import { useCallback, useEffect, useState } from 'react';
import { PeoplePageSchema, type PersonRow } from '@party/contracts';
import { roomApi } from '../../room/api.js';

/**
 * Admin → People (board Adm_people): last seen first, one role or everyone, searched on the server, and the next
 * page added when the list's end scrolls into view (`more`). A new search or filter starts again from the top.
 */
export function usePeopleList(role: string) {
  const [search, setSearch] = useState(''); const [query, setQuery] = useState('');
  const [rows, setRows] = useState<PersonRow[]>(); const [total, setTotal] = useState(0); const [page, setPage] = useState(0);
  const [failed, setFailed] = useState(false); const [loading, setLoading] = useState(false); const [version, setVersion] = useState(0);
  useEffect(() => { const timer = setTimeout(() => setQuery(search.trim()), 250); return () => clearTimeout(timer); }, [search]);
  useEffect(() => { setPage(0); }, [query, role, version]);
  useEffect(() => {
    let live = true; setLoading(true);
    const params = new URLSearchParams({ page: String(page), sort: 'seen', role, ...(query ? { search: query } : {}) });
    void roomApi(`/api/host/people?${params}`).then(result => {
      if (!live) return; const data = PeoplePageSchema.parse(result);
      setRows(current => page === 0 || !current ? data.people : [...current, ...data.people.filter(person => !current.some(entry => entry.id === person.id))]);
      setTotal(data.total); setFailed(false);
    }).catch(() => { if (live) setFailed(true); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [page, query, role, version]);
  const more = useCallback(() => { if (!loading && rows && rows.length < total) setPage(current => current + 1); }, [loading, rows, total]);
  const reload = useCallback(() => setVersion(current => current + 1), []);
  return { search, setSearch, query, rows, total, failed, loading, more, reload };
}
