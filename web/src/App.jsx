import React, { useState } from 'react';
import GlobalFormulaInfo from './components/GlobalFormulaInfo.jsx';
import IngredientRows from './components/IngredientRows.jsx';

const DEFAULT_MASS_PER_DAY = 6;
const DEFAULT_NUM_DAYS = 7;

const App = () => {
    // Patient name and condition stay in the browser only. They are never sent
    // to the server; they go into the text copied by "Copy Formula".
    const [patientName, setPatientName] = useState('');
    const [conditionName, setConditionName] = useState('');
    const [massPerDay, setMassPerDay] = useState(DEFAULT_MASS_PER_DAY);
    const [numDays, setNumDays] = useState(DEFAULT_NUM_DAYS);
    const totalMass = massPerDay * numDays;

    const handleClearAll = () => {
        setPatientName('');
        setConditionName('');
        setMassPerDay(DEFAULT_MASS_PER_DAY);
        setNumDays(DEFAULT_NUM_DAYS);
    };

    return (
        <>
            <header className="site-header">
                <div className="site-header__inner">
                    <a href="https://www.nourishingmedicine.com/" className="site-header__logo" title="Nourishing Medicine Clinic home">
                        <img src="/nmc-logo.png" alt="The Nourishing Medicine Clinic" width="250" height="100" />
                    </a>
                    <h1>Herbal Formula Calculator</h1>
                </div>
            </header>

            <main className="app-container">
                <section className="card">
                    <div className="field-row">
                        <label className="field">
                            <span>Patient Name</span>
                            <input
                                type="text"
                                value={patientName}
                                onChange={(e) => setPatientName(e.target.value)}
                                placeholder="Enter patient name"
                                autoComplete="off"
                                spellCheck={false}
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
                    />
                </section>

                <p className="privacy-note">Patient names are not saved. They are only included in the copied formula.</p>
            </main>
        </>
    );
};

export default App;
