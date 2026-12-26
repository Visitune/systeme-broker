import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Un seul fichier HTML : l'équipe l'ouvre par double-clic, sans serveur.
export default defineConfig({ plugins: [react(), viteSingleFile()] });
