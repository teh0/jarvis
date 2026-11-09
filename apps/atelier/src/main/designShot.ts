import { BrowserWindow } from 'electron'
import type { Render } from './designEditor.js'

/**
 * The hidden editor that draws `get_screenshot` (see `editorShot` in designEditor.ts): a window never shown, on the
 * `still` door, sized and zoomed for the node, captured once its drawing stops changing. Closed after a short idle, so
 * it isn't left counting among Jarvis's windows.
 */
let win: BrowserWindow | null = null
let idle: NodeJS.Timeout | undefined
const IDLE = 30_000
const TIMEOUT = 25_000

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export const renderInEditor: Render = async (url, frame, ready) => {
  clearTimeout(idle)
  try {
    if (!win || win.isDestroyed())
      win = new BrowserWindow({
        show: false,
        skipTaskbar: true,
        enableLargerThanScreen: true,
        // Its own storage: the person's editor and this one never share a zoom, a cache or a setting.
        webPreferences: { backgroundThrottling: false, partition: 'jarvis-design-shot' },
      })
    const w = win
    w.setContentSize(Math.ceil(frame.view.width * frame.zoom), Math.ceil(frame.view.height * frame.zoom))
    w.webContents.setZoomFactor(frame.zoom)
    await w.loadURL(url)
    w.webContents.setZoomFactor(frame.zoom)
    const end = Date.now() + TIMEOUT
    while (!ready()) {
      if (Date.now() > end) throw new Error('the hidden editor never asked for the document')
      await sleep(100)
    }
    // Drawn once two captures in a row are the same (fonts, then images, arrive after the document).
    await sleep(500)
    let last: Buffer | null = null
    for (;;) {
      const image = await w.webContents.capturePage(frame.crop)
      if (image.isEmpty()) throw new Error('the hidden editor gave an empty capture')
      const png = image.toPNG()
      if (last?.equals(png)) return png
      if (Date.now() > end) throw new Error('the hidden editor never settled')
      last = png
      await sleep(300)
    }
  } finally {
    idle = setTimeout(() => {
      win?.destroy()
      win = null
    }, IDLE)
  }
}
