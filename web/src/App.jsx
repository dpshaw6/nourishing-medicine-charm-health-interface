import React, { useState, useEffect, useCallback } from 'react';
import GlobalFormulaInfo from './components/GlobalFormulaInfo.jsx';
import IngredientRows from './components/IngredientRows.jsx';
import SavedFormulasPopup from './components/SavedFormulasPopup.jsx';
import { api } from './api.js';
import {
    DEFAULT_DOSAGE, DEFAULT_MASS_PER_DAY, DEFAULT_NUM_DAYS,
    rowsForSave, rowsFromSaved, shortDate,
} from './formula.js';

const App = () => {
    const [patientName, setPatientName] = useState('');
    const [conditionName, setConditionName] = useState('');
    const [massPerDay, setMassPerDay] = useState(DEFAULT_MASS_PER_DAY);
    const [numDays, setNumDays] = useState(DEFAULT_NUM_DAYS);
    const [formulaName, setFormulaName] = useState('');
    const [dosage, setDosage] = useState(DEFAULT_DOSAGE);
    const [rowsData, setRowsData] = useState([]);
    const [amountType, setAmountType] = useState('relative');
    const totalMass = massPerDay * numDays;

    const [ingredients, setIngredients] = useState([]);
    const [loadError, setLoadError] = useState('');

    // The saved formula currently open, if any: { id, updatedAt, snapshot }.
    // `snapshot` is what was last saved or loaded, to spot unsaved changes.
    const [saved, setSaved] = useState(null);
    const [showSaved, setShowSaved] = useState(false);
    const [saveStatus, setSaveStatus] = useState({ text: '', error: false });

    const fetchIngredients = useCallback(async () => {
        try {
            setIngredients(await api.listIngredients());
            setLoadError('');
        } catch (error) {
            setLoadError(`Could not load ingredients: ${error.message}`);
        }
    }, []);
    useEffect(() => { fetchIngredients(); }, [fetchIngredients]);

    const currentFormula = () => ({
        patientName, condition: conditionName, formulaName, dosage,
        massPerDay, numDays, amountType, rows: rowsForSave(rowsData, ingredients),
    });
    // Only the fields the user edits, trimmed the way the server stores them.
    const snapshotOf = (f) => JSON.stringify([
        f.patientName.trim(), f.condition.trim(), f.formulaName.trim(), f.dosage.trim(),
        Number(f.massPerDay), Number(f.numDays), f.amountType,
        f.rows.map(r => [String(r.ingredientId), Number(r.relativeAmount) || 0, Number(r.inputAbsoluteAmount) || 0, Number(r.markup), !!r.overrideMarkup]),
    ]);
    const isEmpty = !patientName && !conditionName && !formulaName && rowsData.length === 0;
    const hasUnsavedChanges = saved ? snapshotOf(currentFormula()) !== saved.snapshot : !isEmpty;

    const flash = (text, error = false) => {
        setSaveStatus({ text, error });
        if (!error) setTimeout(() => setSaveStatus(s => (s.text === text ? { text: '', error: false } : s)), 4000);
    };

    const applyFormula = (f) => {
        setPatientName(f.patientName);
        setConditionName(f.condition);
        setFormulaName(f.formulaName);
        setDosage(f.dosage);
        setMassPerDay(f.massPerDay);
        setNumDays(f.numDays);
        setAmountType(f.amountType);
        setRowsData(rowsFromSaved(f.rows));
    };

    const handleSave = async (asNew = false) => {
        const f = currentFormula();
        if (!f.patientName.trim() && !f.formulaName.trim()) {
            flash('Enter a patient name or a formula name before saving.', true);
            return;
        }
        try {
            const result = saved && !asNew ? await api.updateFormula(saved.id, f) : await api.addFormula(f);
            setSaved({ id: result.id, updatedAt: result.updatedAt, snapshot: snapshotOf(f) });
            flash(saved && !asNew ? 'Changes saved' : 'Formula saved');
        } catch (e) {
            flash(`Could not save: ${e.message}`, true);
        }
    };

    const handleOpen = async (id) => {
        if (hasUnsavedChanges && !window.confirm('The formula on screen has unsaved changes. Open the saved one anyway?')) return;
        try {
            const f = await api.getFormula(id);
            applyFormula(f);
            setSaved({ id: f.id, updatedAt: f.updatedAt, snapshot: snapshotOf(f) });
            setShowSaved(false);
            flash('');
        } catch (e) {
            flash(`Could not open: ${e.message}`, true);
        }
    };

    const handleClearAll = () => {
        setPatientName('');
        setConditionName('');
        setFormulaName('');
        setDosage(DEFAULT_DOSAGE);
        setMassPerDay(DEFAULT_MASS_PER_DAY);
        setNumDays(DEFAULT_NUM_DAYS);
        setRowsData([]);
        setAmountType('relative');
        setSaved(null);
        setSaveStatus({ text: '', error: false });
    };

    const closeSaved = useCallback(() => setShowSaved(false), []);

    const saveButtons = saved ? (
        <>
            <button type="button" className="btn btn--primary btn--large" onClick={() => handleSave(false)} disabled={!hasUnsavedChanges}>
                {hasUnsavedChanges ? 'Save Changes' : 'Saved'}
            </button>
            <button type="button" className="btn btn--large" onClick={() => handleSave(true)}>Save as New</button>
        </>
    ) : (
        <button type="button" className="btn btn--primary btn--large" onClick={() => handleSave(false)}>Save Formula</button>
    );

    return (
        <>
            <header className="site-header">
                <div className="site-header__inner">
                    <a href="https://www.nourishingmedicine.com/" className="site-header__logo" title="Nourishing Medicine Clinic home">
                        <img src="/nmc-logo.png" alt="The Nourishing Medicine Clinic" width="250" height="100" />
                    </a>
                    <h1>Herbal Formula Calculator</h1>
                    <button type="button" className="btn site-header__saved" onClick={() => setShowSaved(true)}>Saved Formulas</button>
                </div>
            </header>

            <main className="app-container">
                {saved && (
                    <p className="editing-banner">
                        Editing a saved formula{formulaName ? `: ${formulaName}` : ''}{patientName ? ` for ${patientName}` : ''}
                        {' '}(last saved {shortDate(saved.updatedAt)}){hasUnsavedChanges ? ', with unsaved changes' : ''}.
                        {' '}<button type="button" className="link-button" onClick={handleClearAll}>Start a new formula</button>
                    </p>
                )}

                <section className="card">
                    <div className="field-row">
                        <label className="field">
                            <span>Patient Name</span>
                            <input
                                type="text"
                                value={patientName}
                                onChange={(e) => setPatientName(e.target.value)}
                                placeholder="First name and last initial"
                                autoComplete="off"
                                spellCheck={false}
                                maxLength={200}
                            />
                        </label>
                        <label className="field">
                            <span>Condition</span>
                            <input
                                type="text"
                                value={conditionName}
                                onChange={(e) => setConditionName(e.target.value)}
                                placeholder="Enter condition"
                                autoComplete="off"
                                maxLength={200}
                            />
                        </label>
                    </div>
                    <GlobalFormulaInfo
                        massPerDay={massPerDay}
                        setMassPerDay={setMassPerDay}
                        numDays={numDays}
                        setNumDays={setNumDays}
                        totalMass={totalMass}
                    />
                </section>

                <section className="card">
                    <h2>Formula</h2>
                    <IngredientRows
                        totalMass={totalMass}
                        patientName={patientName}
                        conditionName={conditionName}
                        numDays={numDays}
                        onClearAll={handleClearAll}
                        rowsData={rowsData}
                        setRowsData={setRowsData}
                        amountType={amountType}
                        setAmountType={setAmountType}
                        formulaName={formulaName}
                        setFormulaName={setFormulaName}
                        dosage={dosage}
                        setDosage={setDosage}
                        ingredients={ingredients}
                        fetchIngredients={fetchIngredients}
                        loadError={loadError}
                        extraActions={saveButtons}
                    />
                    {saveStatus.text && (
                        <p className={saveStatus.error ? 'error save-status' : 'save-status'} role={saveStatus.error ? 'alert' : 'status'}>{saveStatus.text}</p>
                    )}
                </section>

                <p className="privacy-note">Saved formulas include the patient name. Please use first name and last initial only.</p>
            </main>

            {showSaved && (
                <SavedFormulasPopup
                    onClose={closeSaved}
                    onOpen={handleOpen}
                    currentId={saved?.id}
                    onDeleted={(id) => { if (saved?.id === id) setSaved(null); }}
                />
            )}
        </>
    );
};

export default App;
