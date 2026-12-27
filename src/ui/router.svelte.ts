const read = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)

export const route = $state({ parts: read() })

addEventListener('hashchange', () => {
  route.parts = read()
  scrollTo(0, 0)
})
