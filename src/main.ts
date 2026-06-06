import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'

// Self-hosted fonts (IBM Plex). Sans for UI, Mono for data/coordinates.
import '@fontsource/ibm-plex-sans/400.css'
import '@fontsource/ibm-plex-sans/500.css'
import '@fontsource/ibm-plex-sans/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '@fontsource/ibm-plex-mono/600.css'

import './style.css'

const app = createApp(App)
app.use(createPinia())
app.mount('#app')
