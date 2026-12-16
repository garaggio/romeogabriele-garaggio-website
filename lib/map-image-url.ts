import { type Block } from 'notion-types'
import { defaultMapImageUrl } from 'notion-utils'

import { defaultPageCover, defaultPageIcon } from './config'
import { folderIcon, siteIcon } from './site-icons'

export const mapImageUrl = (url: string | undefined, block: Block) => {
  if (url === defaultPageCover || url === defaultPageIcon) {
    return url
  }

  if (siteIcon(url) === folderIcon) return folderIcon

  return defaultMapImageUrl(url, block)
}
