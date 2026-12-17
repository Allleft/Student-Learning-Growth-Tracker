import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import './styles/main.css'
import './styles/m2.css'
import './styles/m3.css'
import './styles/navigation.css'

createApp(App).use(createPinia()).mount('#app')
