import { form, get, post, route } from 'remix/routes'

export const routes = route({
  assets: get('/assets/*path'),
  home: '/',
  markdownConverter: form('markdown-converter'),
  colorConverter: form('color-converter'),
  formatConverter: form('format-converter'),
  dnsLookup: form('dns-lookup'),
  imageManipulation: form('image-manipulation'),
  fileArchiver: route('file-archiver', {
    index: get('/'),
    action: post('/'),
    extract: post('/extract'),
  }),
  textDiff: route('text-diff', {
    index: get('/'),
    action: post('/'),
    apply: post('/apply'),
  }),
})
