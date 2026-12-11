import React, { useState, useEffect, useRef } from 'react';

const IngredientPopup = ({ isOpen, onClose, onSave, ingredient }) => {
    // The popup is mounted fresh each time it opens, so start from the
    // ingredient being edited (or blank for "Add New") with no flash.
    const [name, setName] = useState(ingredient?.name ?? '');
    const [costPerGram, setCostPerGram] = useState(ingredient?.costPerGram ?? '');
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const nameRef = useRef(null);

    useEffect(() => {
        if (isOpen) nameRef.current?.focus();
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    const handleSave = async (e) => {
        e.preventDefault();
        if (!name.trim()) { setError('Please enter a name.'); return; }
        const cost = costPerGram === '' ? null : parseFloat(costPerGram);
        if (cost !== null && (!Number.isFinite(cost) || cost < 0)) { setError('Cost per gram must be 0 or more.'); return; }
        setSaving(true);
        try {
            await onSave({ name: name.trim(), costPerGram: cost });
            onClose();
        } catch (err) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="popup-container" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <form className="popup" onSubmit={handleSave} role="dialog" aria-modal="true" aria-labelledby="ingredient-popup-title">
                <h2 id="ingredient-popup-title">{ingredient ? 'Edit Ingredient' : 'Add New Ingredient'}</h2>
                <label className="field">
                    <span>Ingredient Name</span>
                    <input ref={nameRef} type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} />
                </label>
                <label className="field">
                    <span>Cost per Gram ($)</span>
                    <input type="number" min="0" step="any" value={costPerGram} onChange={(e) => setCostPerGram(e.target.value)} placeholder="e.g. 0.22" />
                </label>
                {error && <p className="error" role="alert">{error}</p>}
                <div className="popup__buttons">
                    <button type="submit" className="btn btn--primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
                    <button type="button" className="btn" onClick={onClose}>Cancel</button>
                </div>
            </form>
        </div>
    );
};

export default IngredientPopup;
