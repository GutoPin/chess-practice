import '@fontsource-variable/rubik'
import 'chessground/assets/chessground.base.css'
import 'chessground/assets/chessground.cburnett.css'
import './ui/styles.css'
import { mount } from 'svelte'
import App from './ui/App.svelte'

mount(App, { target: document.getElementById('app')! })
