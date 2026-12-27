import { describe, expect, it } from 'vitest';
import { contactEmail, copy } from './site';

describe('contactEmail', () => {
	it('is the association address, the one value the footer and the structured data share', () => {
		expect(contactEmail).toBe('aso.computacion@gmail.com');
	});
});

describe('the illustrative copy', () => {
	it('tells the same story in both languages: a line per beat, the same answers', () => {
		const { story: es } = copy.es;
		const { story: en } = copy.en;
		expect(es.beats).toHaveLength(5);
		expect(en.beats).toHaveLength(es.beats.length);
		expect(en.replies).toHaveLength(es.replies.length);
		expect(en.date).toHaveLength(2);
	});

	it('opens the same exchanges in both languages, each with an answer or an invitation to give it', () => {
		const shape = (locale: 'es' | 'en') =>
			copy[locale].forum.voices.map(({ reply }) => ('invite' in reply ? 'invite' : reply.fromAso ? 'aso' : 'answer'));
		expect(shape('es')).toEqual(['answer', 'invite', 'aso']);
		expect(shape('en')).toEqual(shape('es'));
	});
});

describe('the links of the header and the footer', () => {
	it('go to the same places in both languages', () => {
		for (const list of ['navLinks', 'footerLinks'] as const)
			expect(copy.en[list].map(({ href }) => href)).toEqual(copy.es[list].map(({ href }) => href));
	});
});
