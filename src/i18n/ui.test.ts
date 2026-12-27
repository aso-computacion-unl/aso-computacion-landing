import { describe, expect, it } from 'vitest';
import { dictionaries, useTranslations } from './ui';

describe('ui dictionaries', () => {
	it('has the same keys in Spanish and English, with no empty value', () => {
		expect(Object.keys(dictionaries.en).sort()).toEqual(Object.keys(dictionaries.es).sort());
		for (const dictionary of Object.values(dictionaries)) {
			for (const value of Object.values(dictionary)) expect(value.trim()).not.toBe('');
		}
	});

	it('uses the same {placeholders} in both languages', () => {
		const names = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
		for (const key of Object.keys(dictionaries.es) as (keyof typeof dictionaries.es)[]) {
			expect(names(dictionaries.en[key]), key).toEqual(names(dictionaries.es[key]));
		}
	});
});

describe('editorial sections copy', () => {
	it('names the calendar link for what it does and keeps ".ics" for the title', () => {
		for (const locale of ['es', 'en'] as const) {
			const t = useTranslations(locale);
			expect(t('poster.calendar')).not.toMatch(/ics/i);
			expect(t('poster.calendarTitle')).toContain('.ics');
		}
		expect(useTranslations('es')('poster.calendar')).toBe('Guardar en mi calendario');
		expect(useTranslations('en')('poster.calendar')).toBe('Save to my calendar');
	});
});

describe('useTranslations', () => {
	it('looks a key up in the locale and fills the placeholders', () => {
		expect(useTranslations('es')('nav.home', { name: 'ASO' })).toBe('ASO, inicio');
		expect(useTranslations('en')('nav.home', { name: 'ASO' })).toBe('ASO, home');
	});
});
