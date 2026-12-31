import { scatter } from '../swap.js';

export function privacy(root, { animate }) {
  const vals = [...root.querySelectorAll('[data-consent] .val')], btn = root.querySelector('.go'), note = root.querySelector('#consent-note'), state = root.querySelector('#consent-state');
  let gone = false;
  return async () => {
    gone = !gone;
    root.classList.toggle('withdrawn', gone);
    state.textContent = gone ? 'Consent withdrawn' : 'Consent given';
    note.textContent = gone ? 'The three details that relied on consent are erased. The booking name and the record of sale stay, because they are held for other reasons.' : 'Three of these details are here only because the guest agreed to marketing.';
    btn.textContent = gone ? 'Start again' : 'Withdraw consent';
    if (gone) await scatter(vals, { animate }); else vals.forEach(v => v.style.opacity = '');
  };
}
