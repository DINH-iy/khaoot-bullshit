// Fills the check copy with the people board Adm_people shows: names, roles, Simple editor, phones and when each was last seen.
import { chromium } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { loadLocalEnvironment, testDatabaseUrl } from '../../database/environment.mjs';
import { base, headers, statePath } from './paths.mjs';

loadLocalEnvironment();
const browser = await chromium.launch(); const page = await (await browser.newContext({ storageState: statePath })).newPage();
const call = async (path, data) => (await (data === undefined ? page.request.get(base + path, { headers }) : page.request.post(base + path, { headers, data }))).json();
const roles = (await call('/api/host/roles')).data.roles;
const role = async name => roles.find(found => found.name === name)?.id ?? (await call('/api/host/roles', { name, permissions: name === 'Host' ? ['rooms.host', 'game.view'] : ['games.make', 'media.manage', 'rooms.rehearse', 'rooms.host', 'game.view', 'game.edit', 'game.publish', 'game.rehearse', 'game.copy'] })).data?.id;
const maker = await role('Game maker'); const host = await role('Host');
const HOUR = 3_600_000, DAY = 24 * HOUR;
// [name, role, simple editor, phones, last seen (ms ago)]
const people = [['Mila', maker, false, 3, 60_000], ['Noor', maker, false, 2, 2 * HOUR], ['Joris', maker, false, 1, DAY + HOUR], ['Oma Riet', maker, true, 1, 3 * DAY],
  ['Sam', host, false, 1, 120_000], ['Eva', null, false, 1, 8 * DAY], ['Tom', null, false, 0, 15 * DAY], ['Daan', host, true, 1, 40 * DAY], ['Lisa', null, false, 0, 45 * DAY], ['Ahmed', maker, false, 1, 70 * DAY]];
for (let index = 0; index < 32; index++) people.push([`Guest ${index + 1}`, null, false, index % 3 === 0 ? 1 : 0, index % 3 === 0 ? (80 + index) * DAY : 0]);
const listed = (await call('/api/host/people?search=')).data?.people ?? [];
const admin = new pg.Client({ connectionString: testDatabaseUrl(process.env.TEST_DATABASE_URL) }); await admin.connect();
const name = (await admin.query(`SELECT datname FROM pg_database WHERE datname LIKE 'design_check_%' ORDER BY oid DESC LIMIT 1`)).rows[0]?.datname; await admin.end();
const target = new URL(testDatabaseUrl(process.env.TEST_DATABASE_URL)); target.pathname = `/${name}`;
const db = new pg.Client({ connectionString: target.toString() }); await db.connect();
for (const [person, roleId, simpleEditor, phones, ago] of people) {
  if (listed.some(found => found.name === person)) continue;
  const made = await call('/api/host/people', { name: person, roleId, simpleEditor });
  if (!made.ok) { console.log(person, made.error); continue; }
  for (let phone = 0; phone < phones; phone++) await db.query(`INSERT INTO person_devices ("personId", "tokenHash", "lastSeenAt") VALUES ($1, $2, $3)`, [made.data.id, randomBytes(32).toString('hex'), new Date(Date.now() - ago - phone * DAY)]);
}
// The groups board Adm_groups shows, Friday crew first with its members ticked.
const ids = new Map(((await call('/api/host/people?search=')).data?.people ?? []).map(found => [found.name, found.id]));
const groups = (await call('/api/host/groups')).data?.groups ?? [];
for (const [group, members] of [['Friday crew', ['Mila', 'Noor', 'Joris', 'Sam', 'Eva', 'Daan']], ['Family', ['Oma Riet', 'Tom', 'Lisa']], ['Office', ['Noor', 'Ahmed']], ['Book club', ['Eva']]]) {
  if (groups.some(found => found.name === group)) continue;
  const made = await call('/api/host/groups', { name: group });
  if (made.ok) await page.request.put(`${base}/api/host/groups/${made.data.id}`, { headers, data: { personIds: members.map(member => ids.get(member)).filter(Boolean) } });
}
console.log('people:', (await call('/api/host/people/summary')).data);
await db.end(); await browser.close();
