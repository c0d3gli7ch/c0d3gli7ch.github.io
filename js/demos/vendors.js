// 2 runs it, 1 shares it, 0 not involved
const ROWS = [['Entering the PIN', 0, 2, 0], ['Checking readers for tampering', 2, 1, 0], ['Moving card data', 0, 2, 1], ['Storing card numbers', 0, 2, 1], ['Managing keys', 0, 2, 1], ['Securing the data centre', 0, 0, 2]];
const PARTIES = [
  ['Restaurant', 'The restaurant', 'Needs a list of its providers, a written agreement with each, and a check of their PCI DSS status at least once every 12 months.'],
  ['Reader provider', 'The reader provider', 'Has to state in writing what it is responsible for. I check that its AOC covers the service being used, and not some other product.'],
  ['Cloud host', 'The cloud host', 'Its AOC covers the parts it runs. Whatever the reader provider builds on top is still the reader provider’s job, and the matrix has to say so.'],
];
const WORD = ['', 'Shared', 'Responsible'];

export function vendors(root) {
  const t = root.querySelector('#matrix');
  t.insertAdjacentHTML('beforeend', `<thead><tr><td></td>${PARTIES.map((p, i) => `<th scope="col"><button type="button" data-p="${i}">${p[0]}</button></th>`).join('')}</tr></thead>
    <tbody>${ROWS.map(r => `<tr><th scope="row">${r[0]}</th>${r.slice(1).map((v, i) => `<td data-c="${i}"><i class="s${v}"></i><span>${WORD[v]}</span></td>`).join('')}</tr>`).join('')}</tbody>`);
  const pick = i => {
    root.querySelector('#party').textContent = PARTIES[i][1]; root.querySelector('#party-note').textContent = PARTIES[i][2];
    for (const b of t.querySelectorAll('[data-p]')) b.setAttribute('aria-pressed', +b.dataset.p === i);
    for (const d of t.querySelectorAll('[data-c]')) d.classList.toggle('on', +d.dataset.c === i);
  };
  t.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) pick(+b.dataset.p); });
  pick(1);
}
