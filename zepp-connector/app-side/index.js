import { BaseSideService } from '@zeppos/zml/base-side'

function base64Utf8(value) {
  const bytes = unescape(encodeURIComponent(value))
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let encoded = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes.charCodeAt(i)
    const b = i + 1 < bytes.length ? bytes.charCodeAt(i + 1) : 0
    const c = i + 2 < bytes.length ? bytes.charCodeAt(i + 2) : 0
    encoded += alphabet[a >> 2] + alphabet[((a & 3) << 4) | (b >> 4)]
    encoded += i + 1 < bytes.length ? alphabet[((b & 15) << 2) | (c >> 6)] : '='
    encoded += i + 2 < bytes.length ? alphabet[c & 63] : '='
  }
  return encoded
}

function connection() {
  const storage = settings.settingsStorage
  const server = (storage.getItem('server') || '').trim().replace(/\/+$/, '')
  const username = (storage.getItem('username') || '').trim()
  const password = storage.getItem('appPassword') || ''
  if (!/^https:\/\/[^\s/?#]+(?:\/[^\s?#]*)?$/i.test(server) || !username || !password) {
    throw new Error('Configura HTTPS e credenziali in Zepp')
  }
  return { server, authorization: 'Basic ' + base64Utf8(username + ':' + password) }
}

async function get(path) {
  const { server, authorization } = connection()
  const response = await fetch({
    url: server + '/index.php/apps/smartcook' + path,
    method: 'GET',
    headers: { Accept: 'application/json', Authorization: authorization }
  })
  const status = Number(response.status || response.statusCode || 0)
  if (status && (status < 200 || status >= 300)) throw new Error('Errore Nextcloud ' + status)
  const body = typeof response.body === 'string' ? JSON.parse(response.body) : response.body
  if (!body || body.error) throw new Error('Risposta SmartCook non valida')
  return body
}

AppSideService(BaseSideService({
  async onRequest(req, res) {
    try {
      if (req.method === 'LIST') {
        const search = typeof req.search === 'string' ? req.search : (settings.settingsStorage.getItem('search') || '')
        const category = settings.settingsStorage.getItem('category') || ''
        let query = '/recipes?limit=500&sort=title&direction=ASC&search=' + encodeURIComponent(search)
        if (category.trim()) query += '&categories%5B%5D=' + encodeURIComponent(category.trim())
        const data = await get(query)
        if (!Array.isArray(data.recipes)) throw new Error('Elenco ricette non valido')
        const prefix = search.trim().toLocaleLowerCase()
        res(null, { recipes: data.recipes.filter(recipe => !prefix || String(recipe.title || '').toLocaleLowerCase().startsWith(prefix)).map(recipe => ({ id: recipe.id, title: recipe.title })) })
      } else if (req.method === 'RECIPE' && Number.isInteger(req.id) && req.id > 0) {
        const data = await get('/recipes/' + req.id)
        if (!data.recipe || !Array.isArray(data.recipe.ingredients) || !Array.isArray(data.recipe.steps)) throw new Error('Ricetta non valida')
        const recipe = data.recipe
        const coverMatch = /^media:(\d+)$/.exec(recipe.imagePath || '')
        const cover = coverMatch && (recipe.media || []).find(item => Number(item.id) === Number(coverMatch[1]) && ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif'].includes(item.mime))
        res(null, { recipe: {
          id: recipe.id, title: recipe.title, servings: recipe.servings, coverId: cover ? Number(cover.id) : null,
          ingredients: recipe.ingredients.map(item => ({ name: item.name, originalText: item.originalText, quantity: item.quantity, amount: item.amount, unit: item.unit, notes: item.notes })),
          steps: recipe.steps.map(step => ({ text: step.text, notes: step.notes, timerSeconds: step.timerSeconds }))
        } })
      } else if (req.method === 'COVER' && Number.isInteger(req.id) && req.id > 0 && Number.isInteger(req.recipeId) && req.recipeId > 0) {
        const { server, authorization } = connection()
        const task = network.downloader.downloadFile({ url: server + '/index.php/apps/smartcook/media/' + req.id + '/watch-cover', headers: { Authorization: authorization }, timeout: 30000 })
        task.onSuccess = event => {
          if (event.statusCode !== 200) return
          image.convert({ filePath: event.filePath || event.tempFilePath }).then(converted => {
            this.sendFile(converted.targetFilePath, { type: 'cover', recipeId: req.recipeId })
          }).catch(() => {})
        }
        task.onFail = () => {}
        res(null, { ok: true })
      } else {
        res(null, { error: 'Operazione non supportata' })
      }
    } catch (error) {
      res(null, { error: error && error.message ? error.message : 'Connessione non riuscita' })
    }
  }
}))
