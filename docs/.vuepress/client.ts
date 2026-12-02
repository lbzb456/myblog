import { defineClientConfig } from '@vuepress/client'
import GiscusComment from './components/GiscusComment.vue'
import SudokuGame from './components/SudokuGame.vue'

export default defineClientConfig({
  enhance({ app, router, siteData }) {
    app.component('GiscusComment', GiscusComment)
    app.component('SudokuGame', SudokuGame)
  },
})
