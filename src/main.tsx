import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/outfit';
import './style.css';
import { App } from './App';
import { demarrer } from './magasin';

void demarrer().then(() => createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>));
