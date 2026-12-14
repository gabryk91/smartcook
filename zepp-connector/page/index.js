import { BasePage } from '@zeppos/zml/base-page'
import { createWidget, deleteWidget, getTextLayout, setStatusBarVisible, createKeyboard, deleteKeyboard, inputType, widget, align, text_style } from '@zos/ui'
import { LocalStorage } from '@zos/storage'
import { Vibrator, VIBRATOR_SCENE_NOTIFICATION } from '@zos/sensor'

const storage = new LocalStorage()
const vibrator = new Vibrator()
const COLORS = { text: 0xffffff, muted: 0xd4cbb8, accent: 0xcdf56b, dark: 0x202820, pressed: 0x596a37, black: 0x101510 }

function ingredientText(item, servings, base) {
  if (typeof item.amount === 'number' && Number.isFinite(item.amount)) {
    const amount = Math.round(item.amount * servings / base * 100) / 100
    return [amount, item.unit, item.name, item.notes].filter(value => value !== null && value !== undefined && value !== '').join(' ')
  }
  return item.originalText || [item.quantity, item.unit, item.name, item.notes].filter(Boolean).join(' ')
}

Page(BasePage({
  build() {
    setStatusBarVisible(false)
    this.widgets = []
    this.recipe = storage.getItem('recipe', null)
    this.cover = null
    this.servings = storage.getItem('servings', 1)
    this.step = storage.getItem('step', 0)
    this.timers = storage.getItem('timers', [])
    this.view = 'home'
    this.history = []
    this.list = []
    this.search = ''
    this.timerMinutes = 5
    this.render()
    this.interval = setInterval(() => this.checkTimers(), 1000)
    this.checkTimers()
  },
  save() {
    storage.setItem('recipe', this.recipe)
    storage.setItem('servings', this.servings)
    storage.setItem('step', this.step)
    storage.setItem('timers', this.timers)
  },
  checkTimers() {
    let finished = false
    this.timers.forEach(timer => {
      if (!timer.finished && timer.end <= Date.now()) { timer.finished = true; finished = true }
    })
    if (finished) {
      this.save()
      vibrator.start({ mode: VIBRATOR_SCENE_NOTIFICATION })
      this.show('timers')
    }
  },
  show(view) {
    if (view === 'home') this.history = []
    else if (view !== this.view && this.view !== 'loading' && this.view !== 'error') this.history.push(this.view)
    this.view = view
    this.render()
  },
  back() {
    if (!this.history.length) return
    this.view = this.history.pop()
    this.render()
  },
  onReceivedFile(file) {
    if (!file || !file.params || file.params.type !== 'cover') return
    file.on('change', event => {
      if (event.data.readyState === 'transferred' && this.recipe && Number(file.params.recipeId) === Number(this.recipe.id)) {
        this.cover = file.filePath
        if (this.view === 'recipe') this.render()
      }
    })
  },
  addText(text, size, color, gap = 16) {
    if (this.skipHeading) { this.skipHeading = false; return }
    const value = String(text || '')
    const measured = getTextLayout(value, { text_size: size, text_width: 328, wrapped: 1 })
    const height = Math.max(size + 10, measured.height + 12)
    this.container.createWidget(widget.TEXT, { x: 16, y: this.y, w: 328, h: height, text: value, color, text_size: size, align_h: align.LEFT, align_v: align.TOP, text_style: text_style.WRAP })
    this.y += height + gap
  },
  addButton(label, action, primary = false) {
    this.container.createWidget(widget.BUTTON, {
      x: 16, y: this.y, w: 328, h: 72, radius: 22,
      normal_color: primary ? COLORS.accent : COLORS.dark,
      press_color: COLORS.pressed, text: label, text_size: 30,
      color: primary ? COLORS.black : COLORS.text,
      click_func: action
    })
    this.y += 84
  },
  addPair(left, right) {
    ;[left, right].forEach((item, index) => {
      this.container.createWidget(widget.BUTTON, {
        x: index ? 184 : 16, y: this.y, w: 160, h: 72, radius: 22,
        normal_color: COLORS.dark, press_color: COLORS.pressed,
        text: item[0], text_size: 28, color: COLORS.text, click_func: item[1]
      })
    })
    this.y += 84
  },
  render() {
    this.widgets.forEach(item => deleteWidget(item))
    this.widgets = []
    const headings = { home: 'SmartCook', loading: 'SmartCook', error: 'Attenzione', list: 'Ricette', recipe: 'Ricetta', servings: 'Porzioni', ingredients: 'Ingredienti', step: 'Procedimento', timers: 'Timer', timer_setup: 'Imposta timer' }
    this.widgets.push(createWidget(widget.TEXT, { x: 24, y: 16, w: 342, h: 48, text: headings[this.view] || 'SmartCook', color: COLORS.accent, text_size: 34, align_h: align.LEFT, align_v: align.CENTER_V, text_style: text_style.NONE }))
    this.container = createWidget(widget.VIEW_CONTAINER, { x: 15, y: 72, w: 360, h: 278, scroll_enable: 1, pos_y: 0, modal: 0 })
    this.widgets.push(this.container)
    this.y = 0
    this.skipHeading = true
    if (this.view === 'home') {
      this.addText('SmartCook', 38, COLORS.accent, 20)
      this.addText(this.recipe ? 'Ultima ricetta\n' + this.recipe.title : 'Le tue ricette, al polso.', 31, COLORS.text, 22)
      this.addButton('Cerca ricette', () => this.searchRecipes(), true)
      if (this.recipe) this.addButton('Riprendi', () => this.show('recipe'))
      this.addButton('Timer', () => this.show('timers'))
    } else if (this.view === 'loading') {
      this.addText('SmartCook', 38, COLORS.accent)
      this.addText('Connessione in corso…', 32, COLORS.text)
    } else if (this.view === 'error') {
      this.addText('Attenzione', 38, COLORS.accent)
      this.addText(this.error, 30, COLORS.text)
      this.addButton('Riprova ricerca', () => this.loadList(), true)
      if (this.recipe) this.addButton('La mia ricetta', () => this.show('recipe'))
      this.addButton('Home', () => this.show('home'))
    } else if (this.view === 'list') {
      this.addText('Le tue ricette', 38, COLORS.accent)
      this.addButton('Cerca per titolo', () => this.searchRecipes(), true)
      this.addText(this.list.length ? 'Scorri e scegli una ricetta' : 'Nessuna ricetta trovata. Controlla i filtri in Zepp.', 28, COLORS.muted)
      this.list.forEach(recipe => {
        this.addText(recipe.title, 34, COLORS.text, 8)
        this.addButton('Apri ricetta', () => this.loadRecipe(recipe.id))
      })
      this.addButton('Home', () => this.show('home'))
    } else if (this.view === 'recipe') {
      this.addText('RICETTA', 28, COLORS.accent, 12)
      if (this.cover) {
        this.container.createWidget(widget.IMG, { x: 16, y: this.y, w: 328, h: 150, src: this.cover, auto_scale: true })
        this.y += 166
      }
      this.addText(this.recipe.title, 38, COLORS.text)
      this.addText(this.servings + (this.servings === 1 ? ' porzione' : ' porzioni'), 30, COLORS.muted, 22)
      this.addButton('Ingredienti', () => this.show('ingredients'), true)
      this.addButton('Procedimento', () => this.show('step'))
      this.addButton('Porzioni', () => this.show('servings'))
      this.addButton('Home', () => this.show('home'))
    } else if (this.view === 'servings') {
      this.addText('Porzioni', 38, COLORS.accent)
      this.addText(String(this.servings), 48, COLORS.text, 24)
      this.addPair(['−', () => { this.servings = Math.max(1, this.servings - 1); this.save(); this.render() }], ['+', () => { this.servings = Math.min(99, this.servings + 1); this.save(); this.render() }])
      this.addButton('Ingredienti', () => this.show('ingredients'), true)
      this.addButton('Ricetta', () => this.show('recipe'))
    } else if (this.view === 'ingredients') {
      this.addText('Ingredienti', 38, COLORS.accent, 8)
      this.addText('Per ' + this.servings + (this.servings === 1 ? ' porzione' : ' porzioni'), 29, COLORS.muted, 20)
      const ingredients = this.recipe.ingredients.map(item => ingredientText(item, this.servings, Math.max(1, Number(this.recipe.servings) || 1)))
      if (!ingredients.length) this.addText('Nessun ingrediente', 32, COLORS.text)
      ingredients.forEach(item => this.addText('•  ' + item, 34, COLORS.text, 20))
      this.addButton('Modifica porzioni', () => this.show('servings'))
      this.addButton('Procedimento', () => this.show('step'), true)
      this.addButton('Ricetta', () => this.show('recipe'))
    } else if (this.view === 'step') {
      const step = this.recipe.steps[this.step]
      this.addText('Procedimento', 36, COLORS.accent, 8)
      this.addText('Passo ' + (step ? this.step + 1 : 0) + ' di ' + this.recipe.steps.length, 30, COLORS.muted, 20)
      this.addText(step ? [step.text, step.notes].filter(Boolean).join('\n\n') : 'Nessun passaggio', 36, COLORS.text, 24)
      this.addButton('Imposta timer', () => { this.timerReturn = 'step'; this.timerMinutes = step && Number(step.timerSeconds) > 0 ? Math.max(1, Math.ceil(Number(step.timerSeconds) / 60)) : 5; this.show('timer_setup') }, true)
      this.addButton('Ingredienti', () => this.show('ingredients'))
      this.addButton('Ricetta', () => this.show('recipe'))
    } else if (this.view === 'timers') {
      this.addText('Timer', 38, COLORS.accent)
      if (!this.timers.length) this.addText('Nessun timer attivo', 32, COLORS.text)
      this.timers.forEach((timer, index) => {
        const status = timer.finished ? 'terminato' : Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)) + ' sec'
        this.addText('Passaggio ' + timer.step + '\n' + status, 32, COLORS.text)
        this.addButton('Elimina timer', () => { this.timers.splice(index, 1); this.save(); this.render() })
      })
      this.addButton('Aggiorna', () => this.render())
      this.addButton('Nuovo timer', () => { this.timerReturn = 'timers'; this.timerMinutes = 5; this.show('timer_setup') }, true)
      this.addButton('Home', () => this.show('home'))
    } else if (this.view === 'timer_setup') {
      this.addText('Imposta timer', 38, COLORS.accent)
      this.addText(this.timerMinutes + (this.timerMinutes === 1 ? ' minuto' : ' minuti'), 40, COLORS.text)
      this.addPair(['−', () => { this.timerMinutes = Math.max(1, this.timerMinutes - 1); this.render() }], ['+', () => { this.timerMinutes = Math.min(720, this.timerMinutes + 1); this.render() }])
      this.addButton('Avvia timer', () => this.startTimer(this.timerMinutes * 60), true)
    }
    const controls = []
    if (this.view === 'step') {
      if (this.step > 0) controls.push(['back', () => { this.step--; this.save(); this.render() }])
      if (this.step < this.recipe.steps.length - 1) controls.push(['next', () => { this.step++; this.save(); this.render() }])
    } else if (this.view !== 'home' && this.view !== 'loading') {
      if (this.history.length) controls.push(['back', () => this.back()])
      if (this.history.length && this.history[this.history.length - 1] !== 'home') controls.push(['home', () => this.show('home')])
    }
    controls.forEach((item, index) => this.widgets.push(createWidget(widget.BUTTON, { x: controls.length === 1 ? 111 : index ? 198 : 24, y: 365, w: 168, h: 68, normal_src: 'icons/' + item[0] + '-normal.png', press_src: 'icons/' + item[0] + '-pressed.png', click_func: item[1] })))
  },
  searchRecipes() {
    try {
      createKeyboard({ inputType: inputType.CHAR, text: this.search, onComplete: (_, result) => { deleteKeyboard(); this.search = String(result.data || '').trim(); this.loadList() }, onCancel: () => deleteKeyboard() })
    } catch (error) { this.error = 'Tastiera non disponibile sul dispositivo'; this.show('error') }
  },
  loadList() {
    this.show('loading')
    this.request({ method: 'LIST', search: this.search }).then(result => {
      if (result.error) throw new Error(result.error)
      this.list = result.recipes; this.show('list')
    }).catch(error => { this.error = error.message || 'Telefono non raggiungibile'; this.show('error') })
  },
  loadRecipe(id) {
    this.show('loading')
    this.request({ method: 'RECIPE', id: Number(id) }).then(result => {
      if (result.error) throw new Error(result.error)
      this.recipe = result.recipe; this.cover = null; this.servings = Math.max(1, Number(this.recipe.servings) || 1); this.step = 0
      this.save(); this.show('recipe')
      if (this.recipe.coverId) this.request({ method: 'COVER', id: this.recipe.coverId, recipeId: Number(this.recipe.id) }).catch(() => {})
    }).catch(error => { this.error = error.message || 'Telefono non raggiungibile'; this.show('error') })
  },
  startTimer(seconds) {
    seconds = Number(seconds)
    if (!seconds || seconds <= 0) return
    this.timers.push({ step: this.step + 1, end: Date.now() + seconds * 1000, finished: false })
    this.save(); this.show('timers')
  },
  onDestroy() { clearInterval(this.interval); this.save() }
}))
