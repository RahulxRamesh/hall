// Plain browser JS that calls the public Riftcodex API directly (it allows any origin via CORS).
// All API data is rendered with textContent / attributes, never innerHTML.
const API = 'https://api.riftcodex.com'
const PAGE_SIZE = 24
const MAX_QUERY = 100
const TIMEOUT_MS = 8000

const form = document.getElementById('search')
const input = document.getElementById('q')
const statusEl = document.getElementById('status')
const results = document.getElementById('results')
const pager = document.getElementById('pager')
const prevBtn = document.getElementById('prev')
const nextBtn = document.getElementById('next')
const pageInfo = document.getElementById('pageinfo')
const tpl = document.getElementById('card-tpl')

const cache = new Map() // url -> response JSON, for this page session
let page = 1
let controller = null
let timer = null

const mode = () => form.elements.mode.value

function buildUrl(q) {
  const name = mode() === 'name'
  const url = new URL(name ? '/cards/name' : '/cards/search', API)
  url.searchParams.set(name ? 'fuzzy' : 'query', q) // URLSearchParams handles encoding
  url.searchParams.set('page', String(page))
  url.searchParams.set('size', String(PAGE_SIZE))
  return url.toString()
}

function schedule() {
  clearTimeout(timer)
  timer = setTimeout(() => { page = 1; search() }, 300)
}

async function search() {
  const q = input.value.trim()
  controller?.abort()
  if (q.length < 2 || q.length > MAX_QUERY) {
    results.replaceChildren()
    pager.hidden = true
    statusEl.textContent = q ? 'Keep typing…' : ''
    return
  }

  const url = buildUrl(q)
  if (cache.has(url)) return render(cache.get(url))

  controller = new AbortController()
  statusEl.textContent = 'Searching…'

  try {
    const res = await fetch(url, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(TIMEOUT_MS)]),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    cache.set(url, data)
    render(data)
  } catch (err) {
    if (err.name === 'AbortError') return // superseded by a newer search
    console.error(err)
    results.replaceChildren()
    pager.hidden = true
    statusEl.textContent = err.name === 'TimeoutError'
      ? 'The card service took too long to respond.'
      : 'The card service is unavailable right now.'
  }
}

function render(data) {
  const items = Array.isArray(data.items) ? data.items : []
  const total = data.total ?? 0
  const current = data.page ?? page
  const pages = data.pages ?? 0

  statusEl.textContent = total
    ? `${total} card${total === 1 ? '' : 's'} found`
    : 'No cards match that search.'

  results.replaceChildren(...items.map(cardEl))

  pager.hidden = pages <= 1
  pageInfo.textContent = `Page ${current} of ${pages}`
  prevBtn.disabled = current <= 1
  nextBtn.disabled = current >= pages
}

// Riftcodex Card schema: https://riftcodex.com/docs/endpoints/cards
function cardEl(card) {
  const li = tpl.content.firstElementChild.cloneNode(true)
  const cls = card.classification ?? {}
  const attrs = card.attributes ?? {}
  const media = card.media ?? {}

  const img = li.querySelector('img')
  if (typeof media.image_url === 'string' && media.image_url.startsWith('https://')) {
    img.src = media.image_url
    img.alt = media.accessibility_text || card.name
  } else {
    img.remove()
  }

  li.querySelector('.name').textContent = card.name ?? ''
  li.querySelector('.meta').textContent = [
    [cls.supertype, cls.type].filter(Boolean).join(' '),
    cls.rarity,
    (cls.domain ?? []).join(' / '),
  ].filter(Boolean).join(' · ')

  li.querySelector('.stats').textContent = [
    attrs.energy != null && `Energy ${attrs.energy}`,
    attrs.might != null && `Might ${attrs.might}`,
    attrs.power != null && `Power ${attrs.power}`,
  ].filter(Boolean).join('  ·  ')

  li.querySelector('.text').textContent = card.text?.plain ?? ''
  li.querySelector('.flavour').textContent = card.text?.flavour ?? ''
  li.querySelector('.foot').textContent = [
    card.set?.label ?? card.set?.set_id,
    card.riftbound_id,
    media.artist && `Art: ${media.artist}`,
  ].filter(Boolean).join(' · ')

  for (const sel of ['.stats', '.text', '.flavour', '.foot']) {
    const el = li.querySelector(sel)
    if (!el.textContent) el.remove()
  }
  return li
}

input.addEventListener('input', schedule)
form.addEventListener('change', (e) => { if (e.target.name === 'mode') { page = 1; search() } })
form.addEventListener('submit', (e) => { e.preventDefault(); clearTimeout(timer); page = 1; search() })
prevBtn.addEventListener('click', () => { page--; search(); scrollTo({ top: 0 }) })
nextBtn.addEventListener('click', () => { page++; search(); scrollTo({ top: 0 }) })
