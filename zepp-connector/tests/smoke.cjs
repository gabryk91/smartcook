const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

const root = path.join(__dirname, '..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/^import .*$/gm, '')
let side
let request
const values = { server: 'https://cloud.example/nc', username: 'utente', appPassword: 'segreto', search: 'pasta', category: 'Primi' }
const context = {
  AppSideService: value => { side = value }, BaseSideService: value => value,
  settings: { settingsStorage: { getItem: key => values[key] } },
  fetch: async options => { request = options; return { status: 200, body: JSON.stringify({ recipes: [{ id: 7, title: 'Pasta', extra: 'private' }] }) } },
  encodeURIComponent, unescape, Number, JSON, Error
}
vm.runInNewContext(read('app-side/index.js'), context)

async function call(req) {
  let answer
  await side.onRequest(req, (_, result) => { answer = result })
  return answer
}

async function main() {
  const result = await call({ method: 'LIST' })
  assert.equal(result.recipes[0].title, 'Pasta')
  assert.equal(result.recipes[0].extra, undefined)
  assert.match(request.url, /search=pasta.*categories%5B%5D=Primi/)
  assert.equal(request.headers.Authorization, 'Basic ' + Buffer.from('utente:segreto').toString('base64'))
  await call({ method: 'LIST', search: 'ris' })
  assert.match(request.url, /search=ris/)
  values.server = 'http://cloud.example'
  assert.match((await call({ method: 'LIST' })).error, /HTTPS/)
  values.server = 'https://cloud.example'
  context.fetch = async () => ({ status: 401, body: '{}' })
  assert.match((await call({ method: 'LIST' })).error, /401/)

  let page
  const elements = []
  const pageContext = {
    Page: value => { page = value }, BasePage: value => value, LocalStorage: class { setItem() {} }, Vibrator: class {},
    widget: { VIEW_CONTAINER: 'container', TEXT: 'text', BUTTON: 'button' },
    align: { LEFT: 0, TOP: 0 }, text_style: { WRAP: 0 },
    getTextLayout: text => ({ height: Math.ceil(text.length / 16) * 40 }),
    createWidget: (type, options) => { elements.push({ type, ...options, root: true }); return { createWidget: (childType, childOptions) => elements.push({ type: childType, ...childOptions }) } },
    deleteWidget: () => {}
  }
  vm.createContext(pageContext)
  vm.runInContext(read('page/index.js'), pageContext)
  assert.equal(vm.runInContext("ingredientText({amount: 100, unit: 'g', name: 'farina'}, 4, 2)", pageContext), '200 g farina')
  assert.equal(vm.runInContext("ingredientText({amount: null, originalText: 'quanto basta'}, 4, 2)", pageContext), 'quanto basta')
  page.widgets = []
  page.history = ['home', 'recipe']
  page.view = 'ingredients'
  page.servings = 2
  page.recipe = { servings: 2, ingredients: [{ amount: 100, unit: 'g', name: 'farina' }, { originalText: 'sale quanto basta' }] }
  page.render()
  assert.equal(elements.filter(item => item.type === 'text' && /^•/.test(item.text)).length, 2)
  assert.ok(elements.some(item => item.text === 'Procedimento'))
  assert.ok(!elements.some(item => item.text === 'Successivo'))
  elements.length = 0
  page.view = 'step'
  page.step = 0
  page.recipe.steps = [{ text: 'Mescola' }, { text: 'Cuoci' }]
  page.render()
  assert.ok(elements.some(item => item.text === 'Imposta timer'))
  assert.ok(!elements.some(item => item.root && item.normal_src === 'icons/back-normal.png'))
  assert.ok(elements.some(item => item.root && item.normal_src === 'icons/next-normal.png'))
  elements.length = 0
  page.view = 'home'
  page.history = []
  page.render()
  assert.ok(!elements.some(item => item.root && item.normal_src && item.normal_src.startsWith('icons/')))
  page.timers = []
  page.startTimer(60)
  assert.equal(page.timers.length, 1)
  assert.ok(page.timers[0].end > Date.now())
  console.log('Zepp connector smoke checks passed')
}
main().catch(error => { console.error(error); process.exitCode = 1 })
