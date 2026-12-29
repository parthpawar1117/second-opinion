import type { Opener } from './trace'
import { openPage } from './open-page'
import { getRecord, openPaper } from './papers'

/** Opens any cited link: papers through their official record, everything else as a web page. */
export const openSource: Opener = async (url) => (await openPaper(url, getRecord)) ?? openPage(url)
