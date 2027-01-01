import js from '@eslint/js';
import globals from 'globals';

export default [
    js.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {global: 'readonly', console: 'readonly', log: 'readonly', logError: 'readonly', print: 'readonly', imports: 'readonly', TextDecoder: 'readonly'},
        },
    },
    {files: ['eslint.config.js'], languageOptions: {globals: globals.node}},
];
