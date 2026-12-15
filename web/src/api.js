// Small wrapper around fetch for the calculator's API (same origin).
async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  let data = null;
  try { data = await res.json(); } catch { /* not JSON, e.g. an Access login page */ }
  if (!res.ok || data === null) {
    const msg = data?.message || (res.ok ? 'Unexpected response. Try reloading the page.' : `Request failed (${res.status}).`);
    throw new Error(msg);
  }
  return data;
}

export const api = {
  listIngredients: () => request('GET', '/api/ingredients'),
  addIngredient: (ing) => request('POST', '/api/ingredients', ing),
  updateIngredient: (id, ing) => request('PUT', `/api/ingredients/${encodeURIComponent(id)}`, ing),
  listFormulas: (q = '') => request('GET', `/api/formulas?q=${encodeURIComponent(q)}`),
  getFormula: (id) => request('GET', `/api/formulas/${encodeURIComponent(id)}`),
  addFormula: (f) => request('POST', '/api/formulas', f),
  updateFormula: (id, f) => request('PUT', `/api/formulas/${encodeURIComponent(id)}`, f),
  deleteFormula: (id) => request('DELETE', `/api/formulas/${encodeURIComponent(id)}`),
};
