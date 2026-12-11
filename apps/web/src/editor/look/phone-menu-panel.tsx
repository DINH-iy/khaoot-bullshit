import { PHONE_MENU_ACTIONS, PHONE_MENU_GLYPHS, PhoneMenuGlyphSchema, type PhoneMenuIcons } from '@party/contracts';
import { useTexts } from '../../i18n/texts.js';
import { PhoneMenuIcon } from '../../room-extras/phone-menu-icon.js';
import { Dropdown } from '../../ui/dropdown.js';

export function PhoneMenuPanel({ icons, onChange }: { icons?: PhoneMenuIcons | undefined; onChange: (icons: PhoneMenuIcons) => void }) {
  const t = useTexts('phone-menu-editor');
  const options = [{ value: 'default', label: t('standard') }, ...PHONE_MENU_GLYPHS.map(value => ({ value, label: t(value) }))];
  return <div className="phone-menu-editor">
    {PHONE_MENU_ACTIONS.map(action => <label key={action}>
      <PhoneMenuIcon action={action} icons={icons} /><span>{t(action === 'coin' ? 'coinGame' : action)}</span>
      <Dropdown value={icons?.[action] ?? 'default'} options={options} label={t(action === 'coin' ? 'coinGame' : action)} onChange={value => {
        const next = { ...icons };
        const glyph = PhoneMenuGlyphSchema.safeParse(value);
        if (glyph.success) next[action] = glyph.data;
        else delete next[action];
        onChange(next);
      }} />
    </label>)}
  </div>;
}
