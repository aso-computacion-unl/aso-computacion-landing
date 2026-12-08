// What both ticket scripts do to a ticket that stopped taking registrations: its deadline passed in the visitor's clock
// (ticket-deadline.ts) or the admin says it is full or closed (seats.ts). The state is written once and says why; the
// sign-up action goes, since there is nothing left to sign up for.

// The layout below a ticket that changes height moves; the motion script re-measures when told.
export const relayout = () => window.dispatchEvent(new Event('aso:relayout'));

export function closeTicket(ticket: HTMLElement, message: string) {
	const state = ticket.querySelector<HTMLElement>('[data-ticket-state]');
	if (state) {
		state.textContent = message;
		state.removeAttribute('hidden');
	}
	ticket.querySelector('.tk')?.classList.add('is-closed');
	ticket
		.querySelectorAll<HTMLElement>('[data-reg-action], [data-reg-extra]')
		.forEach((part) => part.setAttribute('hidden', ''));
	relayout();
}
