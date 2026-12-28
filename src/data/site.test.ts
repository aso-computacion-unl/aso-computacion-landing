import { describe, expect, it } from 'vitest';
import { contactEmail, copy } from './site';

describe('contactEmail', () => {
	it('is the association address, the one value the footer and the structured data share', () => {
		expect(contactEmail).toBe('aso.computacion@gmail.com');
	});
});

describe('the illustrative copy', () => {
	it('sells the forum with a question of its own in each language', () => {
		for (const { forum } of [copy.es, copy.en]) expect(forum.example.ask).toMatch(/\?$/);
		expect(copy.en.forum.title).not.toBe(copy.es.forum.title);
	});
});

describe('the links of the header and the footer', () => {
	it('go to the same places in both languages', () => {
		for (const list of ['navLinks', 'footerLinks'] as const)
			expect(copy.en[list].map(({ href }) => href)).toEqual(copy.es[list].map(({ href }) => href));
	});
});
