import React from 'react';

const GlobalFormulaInfo = ({ massPerDay, setMassPerDay, numDays, setNumDays, totalMass }) => {
    return (
        <div className="field-row">
            <label className="field field--narrow">
                <span>Mass/Day (g)</span>
                <input
                    type="number"
                    min="0"
                    step="any"
                    value={massPerDay}
                    onChange={e => setMassPerDay(Number(e.target.value))}
                />
            </label>
            <label className="field field--narrow">
                <span>Number of Days</span>
                <input
                    type="number"
                    min="0"
                    step="1"
                    value={numDays}
                    onChange={e => setNumDays(Number(e.target.value))}
                />
            </label>
            <label className="field field--narrow">
                <span>Total Mass (g)</span>
                <input type="number" value={Number(totalMass.toFixed(2))} readOnly tabIndex={-1} className="readonly" />
            </label>
        </div>
    );
};

export default GlobalFormulaInfo;
