export const DEFAULT_DOSAGE = '3 scoops twice a day';
export const DEFAULT_MARKUP = 3.0;
export const DEFAULT_MASS_PER_DAY = 6;
export const DEFAULT_NUM_DAYS = 7;

const rowId = () => `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

export const newRow = () => ({
    id: rowId(),
    ingredientId: '',
    relativeAmount: 0,
    inputAbsoluteAmount: 0,
    markup: DEFAULT_MARKUP,
    overrideMarkup: false,
});

// Rows as stored on the server, with the ingredient's name kept as a fallback
// in case that ingredient is later renamed or deleted.
export const rowsForSave = (rows, ingredients) => rows.map(r => ({
    ingredientId: r.ingredientId,
    ingredientName: ingredients.find(i => i._id === r.ingredientId)?.name || r.ingredientName || '',
    relativeAmount: r.relativeAmount || 0,
    inputAbsoluteAmount: r.inputAbsoluteAmount || 0,
    markup: r.markup ?? DEFAULT_MARKUP,
    overrideMarkup: !!r.overrideMarkup,
}));

export const rowsFromSaved = (rows) => rows.map(r => ({ ...r, id: rowId() }));

// "2026-12-14T18:03:00Z" -> local date, e.g. "12/14/2026"
export const shortDate = (iso) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString();
};
