import { getBlockValue } from 'notion-utils'

import type { PageProps } from './types'
import { getPlace } from './site-tree'

export async function pageAcl({
  site,
  recordMap,
  pageId
}: PageProps): Promise<PageProps | undefined> {
  if (!site) {
    return {
      error: {
        statusCode: 404,
        message: 'Unable to resolve notion site'
      }
    }
  }

  if (!recordMap) {
    return {
      error: {
        statusCode: 404,
        message: `Unable to resolve page for domain "${site.domain}". Notion page "${pageId}" not found.`
      }
    }
  }

  const keys = Object.keys(recordMap.block)
  const rootKey = keys[0]

  if (!rootKey) {
    return {
      error: {
        statusCode: 404,
        message: `Unable to resolve page for domain "${site.domain}". Notion page "${pageId}" invalid data.`
      }
    }
  }

  const rootValue = getBlockValue(recordMap.block[rootKey])
  const rootSpaceId = rootValue?.space_id

  if (
    rootSpaceId &&
    site.rootNotionSpaceId &&
    rootSpaceId !== site.rootNotionSpaceId
  ) {
    if (process.env.NODE_ENV) {
      return {
        error: {
          statusCode: 404,
          message: `Notion page "${pageId}" doesn't belong to the Notion workspace owned by "${site.domain}".`
        }
      }
    }
  }

  // solo le pagine sotto la home (vedi lib/site-tree.ts)
  const place = await getPlace(rootKey, recordMap)
  if (!place) {
    return {
      error: {
        statusCode: 404,
        message: `Notion page "${pageId}" is not under the root page of "${site.domain}".`
      }
    }
  }

  // pagina dentro un callout 🙈: si apre, ma non va su Google
  return place.hidden ? { hidden: true } : undefined
}
