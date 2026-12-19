import { createController } from 'remix/router'

import { routes } from '../../routes.ts'
import { collectFiles, createArchive, listArchive, parsePackFormat } from './archive.ts'
import { FileArchiverPage } from './page.tsx'

export default createController(routes.fileArchiver, {
  actions: {
    index(context) {
      return context.render(<FileArchiverPage />)
    },
    async action(context) {
      let form = await context.request.formData()
      let format = parsePackFormat(form.get('format'))
      let collected = collectFiles(form)

      if (collected.error) {
        return context.render(<FileArchiverPage format={format} packError={collected.error} />, { status: 400 })
      }

      try {
        let archive = await createArchive(collected.files, format)
        return new Response(archive.blob, {
          status: 200,
          headers: {
            'Content-Type': archive.contentType,
            'Content-Disposition': `attachment; filename="${archive.filename}"`,
          },
        })
      } catch (error) {
        let message = error instanceof Error ? error.message : String(error)
        return context.render(
          <FileArchiverPage format={format} packError={`Could not create the archive: ${message}`} />,
          { status: 400 },
        )
      }
    },
    async extract(context) {
      let form = await context.request.formData()
      let password = form.get('password')
      let result = await listArchive(form.get('archive'), typeof password === 'string' ? password : '')

      if ('error' in result) {
        return context.render(<FileArchiverPage extractError={result.error} />, { status: 400 })
      }
      return context.render(<FileArchiverPage listing={result.listing} />)
    },
  },
})
