import '@fontsource-variable/familjen-grotesk'
import '@fontsource/kalam/latin-400.css'
import '@fontsource/kalam/latin-700.css'
import 'chessground/assets/chessground.base.css'
import 'chessground/assets/chessground.cburnett.css'
import './ui/styles.css'
import { mount } from 'svelte'
import App from './ui/App.svelte'

mount(App, { target: document.getElementById('app')! })
