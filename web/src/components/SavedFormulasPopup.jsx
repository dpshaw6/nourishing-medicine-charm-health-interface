import React, { useState, useEffect, useRef } from 'react';
import { api } from '../api.js';
import { shortDate } from '../formula.js';

// Lists saved formulas, newest first, with search by patient, formula name or
// condition. Open loads one into the calculator; Delete asks first.
const SavedFormulasPopup = ({ onClose, onOpen, currentId, onDeleted }) => {
    const [query, setQuery] = useState('');
    const [list, setList] = useState(null);
    const [error, setError] = useState('');
    const searchRef = useRef(null);

    useEffect(() => { searchRef.current?.focus(); }, []);

    useEffect(() => {
        let cancelled = false;
        const t = setTimeout(async () => {
            try {
                const data = await api.listFormulas(query);
                if (!cancelled) { setList(data); setError(''); }
            } catch (e) {
                if (!cancelled) setError(e.message);
            }
        }, 200);
        return () => { cancelled = true; clearTimeout(t); };
    }, [query]);

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const handleDelete = async (f) => {
        const label = [f.formulaName || 'Untitled Formula', f.patientName && `for ${f.patientName}`].filter(Boolean).join(' ');
        if (!window.confirm(`Delete "${label}"? This cannot be undone.`)) return;
        try {
            await api.deleteFormula(f.id);
            setList(l => l.filter(x => x.id !== f.id));
            onDeleted?.(f.id);
        } catch (e) {
            setError(e.message);
        }
    };

    return (
        <div className="popup-container" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <div className="popup popup--wide" role="dialog" aria-modal="true" aria-labelledby="saved-title">
                <h2 id="saved-title">Saved Formulas</h2>
                <label className="field">
                    <span>Search</span>
                    <input
                        ref={searchRef}
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Patient, formula name or condition"
                        autoComplete="off"
                    />
                </label>
                {error && <p className="error" role="alert">{error}</p>}
                <div className="saved-list">
                    {list === null && !error && <p className="empty">Loading...</p>}
                    {list && list.length === 0 && (
                        <p className="empty">{query ? 'No saved formulas match.' : 'No saved formulas yet.'}</p>
                    )}
                    {list && list.length > 0 && (
                        <table className="saved-table">
                            <thead>
                                <tr><th>Patient</th><th>Formula</th><th>Condition</th><th>Saved</th><th><span className="visually-hidden">Actions</span></th></tr>
                            </thead>
                            <tbody>
                                {list.map(f => (
                                    <tr key={f.id} className={f.id === currentId ? 'is-current' : undefined}>
                                        <td>{f.patientName || <span className="muted">none</span>}</td>
                                        <td>{f.formulaName || <span className="muted">Untitled</span>}</td>
                                        <td>{f.condition || <span className="muted">none</span>}</td>
                                        <td className="nowrap" title={`Created ${shortDate(f.createdAt)}`}>{shortDate(f.updatedAt)}</td>
                                        <td className="nowrap">
                                            <button type="button" className="btn btn--small btn--primary" onClick={() => onOpen(f.id)}>Open</button>{' '}
                                            <button type="button" className="btn btn--small btn--quiet" onClick={() => handleDelete(f)}>Delete</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
                <div className="popup__buttons">
                    <button type="button" className="btn" onClick={onClose}>Close</button>
                </div>
            </div>
        </div>
    );
};

export default SavedFormulasPopup;
