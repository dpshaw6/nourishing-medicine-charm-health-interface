import React from 'react';

const hasPrice = (ing) => ing && typeof ing.costPerGram === 'number';

const IngredientRow = ({
    rowId,
    ingredientId,
    relativeAmount,
    amountType,
    calculatedAbsoluteAmount,
    inputAbsoluteAmount,
    onRelativeAmountChange,
    onDelete,
    onIngredientChange,
    onAbsoluteAmountChange,
    ingredients,
    overrideMarkup,
    markup,
    onMarkupChange,
    onEditIngredient,
    savedName
}) => {
    const isRelativeDisabled = amountType === 'absolute';
    const ingredient = ingredients.find(ing => ing._id === ingredientId);
    const isValidIngredient = ingredient && ingredientId !== '';

    const displayedAbsoluteAmount = amountType === 'relative' ? calculatedAbsoluteAmount : inputAbsoluteAmount;

    const providerCost = isValidIngredient && hasPrice(ingredient) ? displayedAbsoluteAmount * ingredient.costPerGram : 0;
    const patientCost = isValidIngredient ? providerCost * markup : 0;

    return (
        <tr>
            <td className="cell-name">
                <div className="name-picker">
                    <select value={ingredientId} onChange={(e) => onIngredientChange(e.target.value)} aria-label="Ingredient">
                        <option value="" disabled>Choose Ingredient...</option>
                        {ingredients.map(ing => (
                            <option key={ing._id} value={ing._id}>{ing.name}</option>
                        ))}
                    </select>
                    <button type="button" className="btn btn--small" onClick={() => onEditIngredient(rowId)}>
                        {ingredientId ? 'Edit' : 'Add New'}
                    </button>
                </div>
                {ingredientId && !ingredient && ingredients.length > 0 && (
                    <div className="warn">No longer in the ingredient list{savedName ? `: ${savedName}` : ''}. Choose a replacement.</div>
                )}
            </td>
            <td className="cell-amount">
                <input
                    type="number"
                    min="0"
                    step="any"
                    value={amountType === 'relative' ? displayedAbsoluteAmount.toFixed(1) : inputAbsoluteAmount}
                    onChange={(e) => onAbsoluteAmountChange(Number(e.target.value))}
                    disabled={amountType === 'relative'}
                    aria-label="Absolute amount (g)"
                />
            </td>
            <td>
                <input
                    type="number"
                    min="0"
                    step="any"
                    value={relativeAmount}
                    onChange={(e) => onRelativeAmountChange(Number(e.target.value))}
                    disabled={isRelativeDisabled}
                    aria-label="Ingredient ratio"
                />
            </td>
            <td className="num">
                {!ingredient ? 'N/A'
                    : hasPrice(ingredient) ? `$${ingredient.costPerGram.toFixed(2)}/g`
                    : <span className="warn" title="Click Edit to set a price">no price set</span>}
            </td>
            <td>
                <input
                    type="checkbox"
                    checked={overrideMarkup}
                    onChange={() => onMarkupChange(rowId, 'overrideMarkup', !overrideMarkup)}
                    aria-label="Override markup"
                />
            </td>
            <td>
                <input
                    type="number"
                    min="0"
                    step="any"
                    className="input-markup"
                    value={markup}
                    onChange={(e) => onMarkupChange(rowId, 'markup', Number(e.target.value))}
                    disabled={!overrideMarkup}
                    aria-label="Markup"
                />
            </td>
            <td className="num">${providerCost.toFixed(2)}</td>
            <td className="num">${patientCost.toFixed(2)}</td>
            <td>
                <button type="button" className="btn btn--small btn--quiet" onClick={() => onDelete(rowId)}>Delete</button>
            </td>
        </tr>
    );
};

export default IngredientRow;
