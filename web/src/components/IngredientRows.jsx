import React, { useState, useEffect, useCallback } from 'react';
import IngredientRow from './IngredientRow.jsx';
import IngredientPopup from './IngredientPopup.jsx';
import { api } from '../api.js';

const DEFAULT_DOSAGE = '3 scoops twice a day';
const DEFAULT_MARKUP = 3.0;

const newRow = () => ({
    id: `row-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ingredientId: '',
    relativeAmount: 0,
    inputAbsoluteAmount: 0,
    markup: DEFAULT_MARKUP,
    overrideMarkup: false,
});

const IngredientRows = ({ totalMass, patientName, conditionName, numDays, onClearAll }) => {
    const [rowsData, setRowsData] = useState([]);
    const [ingredients, setIngredients] = useState([]);
    const [loadError, setLoadError] = useState('');
    const [amountType, setAmountType] = useState('relative');
    const [isPopupOpen, setIsPopupOpen] = useState(false);
    const [currentIngredient, setCurrentIngredient] = useState(null);
    const [popupRowId, setPopupRowId] = useState(null);
    const [formulaName, setFormulaName] = useState('');
    const [dosage, setDosage] = useState(DEFAULT_DOSAGE);
    const [copyStatus, setCopyStatus] = useState('');

    const fetchIngredients = useCallback(async () => {
        try {
            setIngredients(await api.listIngredients());
            setLoadError('');
        } catch (error) {
            setLoadError(`Could not load ingredients: ${error.message}`);
        }
    }, []);

    useEffect(() => { fetchIngredients(); }, [fetchIngredients]);

    const totalRelativeAmount = rowsData.reduce((total, row) => total + row.relativeAmount, 0);

    const absoluteAmountFor = (row) => {
        if (amountType === 'relative') {
            return totalRelativeAmount > 0 ? (row.relativeAmount / totalRelativeAmount) * totalMass : 0;
        }
        return row.inputAbsoluteAmount || 0;
    };

    let totalProviderCost = 0;
    let totalPatientCost = 0;
    rowsData.forEach(row => {
        const ingredient = ingredients.find(ing => ing._id === row.ingredientId);
        if (ingredient && typeof ingredient.costPerGram === 'number') {
            const providerCost = absoluteAmountFor(row) * ingredient.costPerGram;
            totalProviderCost += providerCost;
            totalPatientCost += providerCost * row.markup;
        }
    });

    const onEditIngredient = (rowId) => {
        const row = rowsData.find(r => r.id === rowId);
        const ingredientToEdit = ingredients.find(ing => ing._id === row?.ingredientId);
        setCurrentIngredient(ingredientToEdit || null);
        setPopupRowId(rowId);
        setIsPopupOpen(true);
    };

    const addIngredientRow = () => setRowsData(rows => [...rows, newRow()]);
    const deleteIngredientRow = (rowId) => setRowsData(rows => rows.filter(row => row.id !== rowId));
    const updateRowData = (rowId, field, value) =>
        setRowsData(rows => rows.map(row => (row.id === rowId ? { ...row, [field]: value } : row)));

    // Throws on failure so the popup can show the message and stay open.
    const handleIngredientSave = async (ingredientData) => {
        if (currentIngredient) {
            await api.updateIngredient(currentIngredient._id, ingredientData);
        } else {
            const created = await api.addIngredient(ingredientData);
            // Put the new ingredient straight into the row it was added from.
            if (popupRowId) updateRowData(popupRowId, 'ingredientId', created._id);
        }
        await fetchIngredients();
    };

    const closePopup = useCallback(() => setIsPopupOpen(false), []);

    const handleClear = () => {
        setRowsData([]);
        setFormulaName('');
        setDosage(DEFAULT_DOSAGE);
        setCopyStatus('');
        if (onClearAll) onClearAll();
    };

    const copyFormulaToClipboard = async () => {
        const formulaTitle = formulaName?.trim() || 'Untitled Formula';
        const dosageInstructions = dosage?.trim() || DEFAULT_DOSAGE;
        const currentDate = new Date().toLocaleDateString();

        let formulaData = `Patient: ${patientName || 'Unknown'}\n`;
        formulaData += `Date: ${currentDate}\n`;
        formulaData += `Condition: ${conditionName || 'Unknown'}\n`;
        formulaData += `Formula: ${formulaTitle}\n`;
        formulaData += `Dosage: ${dosageInstructions}\n`;
        formulaData += `Duration: ${numDays} days\n\n`;
        formulaData += 'Name\tAmount (g)\tPercentage (%)\n';

        rowsData.forEach(row => {
            const ingredient = ingredients.find(ing => ing._id === row.ingredientId);
            if (ingredient) {
                const absoluteAmount = absoluteAmountFor(row);
                const percentage = totalMass > 0 ? (absoluteAmount / totalMass) * 100 : 0;
                formulaData += `${ingredient.name}\t${absoluteAmount.toFixed(2)}\t${percentage.toFixed(2)}%\n`;
            }
        });

        try {
            await navigator.clipboard.writeText(formulaData);
            setCopyStatus('Copied to clipboard');
        } catch {
            setCopyStatus('Could not copy. Check the browser\'s clipboard permission.');
        }
        setTimeout(() => setCopyStatus(''), 4000);
    };

    return (
        <div>
            {loadError && <p className="error" role="alert">{loadError} <button type="button" className="btn btn--small" onClick={fetchIngredients}>Retry</button></p>}

            <div className="field-row">
                <label className="field field--half">
                    <span>Formula Name</span>
                    <input
                        type="text"
                        value={formulaName}
                        onChange={(e) => setFormulaName(e.target.value)}
                        placeholder="Untitled Formula"
                        autoComplete="off"
                    />
                </label>
                <label className="field field--half">
                    <span>Dosage Instructions</span>
                    <input
                        type="text"
                        value={dosage}
                        onChange={(e) => setDosage(e.target.value)}
                        placeholder="e.g., 3 scoops twice a day"
                    />
                </label>
            </div>

            <div className="table-wrap">
                <table className="formula-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th className="col-amount">
                                <label className="radio">
                                    <input type="radio" name="amountType" value="absolute" checked={amountType === 'absolute'} onChange={(e) => setAmountType(e.target.value)} />
                                    Absolute Amount (g)
                                </label>
                            </th>
                            <th>
                                <label className="radio">
                                    <input type="radio" name="amountType" value="relative" checked={amountType === 'relative'} onChange={(e) => setAmountType(e.target.value)} />
                                    Ingredient Ratio
                                </label>
                            </th>
                            <th>Cost/Gram</th>
                            <th>Override</th>
                            <th>Markup</th>
                            <th>Provider Cost</th>
                            <th>Patient Cost</th>
                            <th><span className="visually-hidden">Action</span></th>
                        </tr>
                    </thead>
                    <tbody>
                        {rowsData.length === 0 && (
                            <tr><td colSpan={9} className="empty">No ingredients yet. Click "Add Ingredient" to start.</td></tr>
                        )}
                        {rowsData.map(row => (
                            <IngredientRow
                                key={row.id}
                                rowId={row.id}
                                ingredientId={row.ingredientId}
                                relativeAmount={row.relativeAmount}
                                calculatedAbsoluteAmount={totalRelativeAmount > 0
                                    ? (row.relativeAmount / totalRelativeAmount) * totalMass
                                    : 0}
                                inputAbsoluteAmount={row.inputAbsoluteAmount || 0}
                                onAbsoluteAmountChange={(newAmount) => updateRowData(row.id, 'inputAbsoluteAmount', newAmount)}
                                amountType={amountType}
                                onRelativeAmountChange={(newAmount) => updateRowData(row.id, 'relativeAmount', newAmount)}
                                onDelete={() => deleteIngredientRow(row.id)}
                                onIngredientChange={(newIngredientId) => updateRowData(row.id, 'ingredientId', newIngredientId)}
                                ingredients={ingredients}
                                overrideMarkup={row.overrideMarkup}
                                markup={row.markup}
                                onMarkupChange={updateRowData}
                                onEditIngredient={onEditIngredient}
                            />
                        ))}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colSpan={5}>
                                <button type="button" className="btn" onClick={addIngredientRow}>+ Add Ingredient</button>
                            </td>
                            <td className="total-label">Total</td>
                            <td className="num">${totalProviderCost.toFixed(2)}</td>
                            <td className="num">${totalPatientCost.toFixed(2)}</td>
                            <td></td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            <div className="actions">
                <button type="button" className="btn btn--primary btn--large" onClick={copyFormulaToClipboard}>Copy Formula</button>
                <button type="button" className="btn btn--danger btn--large" onClick={handleClear}>Clear</button>
            </div>
            <p className="copy-status" aria-live="polite">{copyStatus}</p>

            {isPopupOpen && (
                <IngredientPopup
                    isOpen={isPopupOpen}
                    onClose={closePopup}
                    onSave={handleIngredientSave}
                    ingredient={currentIngredient}
                />
            )}
        </div>
    );
};

export default IngredientRows;
