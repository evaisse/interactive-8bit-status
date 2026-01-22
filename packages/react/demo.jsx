import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import { PixelSpinner } from './src/index.jsx';

const App = () => {
    const [shape, setShape] = useState('loading');

    return (
        <div style={{ padding: 20, fontFamily: 'sans-serif' }}>
            <h1>React Pixel Spinner</h1>
            <div style={{ marginBottom: 20 }}>
                <button onClick={() => setShape('loading')}>Loading</button>
                <button onClick={() => setShape('arrow')}>Arrow</button>
                <button onClick={() => setShape('question')}>Question</button>
                <button onClick={() => setShape('coffee')}>Coffee</button>
            </div>

            <div style={{ display: 'flex', gap: 20 }}>
                <div>
                    <h3>Normal</h3>
                    <PixelSpinner shape={shape} />
                </div>
                <div>
                    <h3>Large Red</h3>
                    <PixelSpinner
                        shape={shape}
                        pixelColor="red"
                        style={{ '--pixel-size': '12px' }}
                    />
                </div>
            </div>
        </div>
    );
};

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
