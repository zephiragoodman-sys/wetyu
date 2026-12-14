import { render } from 'preact';
import '@fontsource/manrope/latin-400.css';
import '@fontsource/manrope/latin-600.css';
import '@fontsource/manrope/latin-800.css';
import './styles.css';
import { App } from './app';

render(<App />, document.getElementById('app')!);
