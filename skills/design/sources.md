# Where references are found from a script

Read by `design-moodboard` and `design-benchmark` before they search. Each source below was tried from a plain
script, without an account (2026-12-03): what it gives, and how to get its images. A site not listed: try it the same
way; one that refuses after two tries is left for another.

## Two ways in

- **`curl`** with a desktop browser's user agent (`-A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)
  AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"`).
- **A headless browser**, for sites that build their page in JavaScript or check the visitor: the Playwright tools
  when the session has them, else Chrome itself — `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
  --headless=new --user-agent="<the same>" --virtual-time-budget=12000 --dump-dom "<url>" > page.html` — then the
  image addresses read from `page.html` and each downloaded with `curl`.

## Screens as people see them

A store frame (a caption, a device drawn around the screen, a collage) shows what the product promises, never what it
shows: kept as a promise, labelled so, even once cropped to its screen. Real screens come from:

| Source | How | Gives |
|---|---|---|
| The studio's catalogue | `catalogue_search`, then `catalogue_analysis`; download at once, links last an hour | A product walked on a phone, its grids and screens |
| A gameplay or walkthrough video | the video's id from YouTube's search page (`curl`, `"videoId":"…"`); `https://i.ytimg.com/vi/<id>/maxres1.jpg` (and `maxres2`, `maxres3`): three frames at 1280×720, always served; any second: `yt-dlp -f "bv*[height<=1080][ext=mp4]" --download-sections "*<s>-<s+4>" <url>`, then `ffmpeg -ss 2 -i clip.mp4 -frames:v 1 frame.png` — refused (403) for some videos | Real screens, the moment chosen; a frame is looked at before it is kept |
| The product's help centre and blog | `curl` the article; images under its CDN (`…/article_attachments/…`) | Real in-app screens, step by step |
| The product's web app or site | a headless browser, up to sign-up | The screens before an account |
| App Store | `https://itunes.apple.com/lookup?id=<id>&country=<cc>`: `screenshotUrls`; the last path segment set to `1290x0w.jpg` gives full size | Store frames: a real screen only when it fills the image edge to edge — no caption, no device drawn around it, no collage |
| Google Play | `curl` the app's page; `play-lh.googleusercontent.com` addresses, `=w1080-h1920` appended | Same as the App Store |
| Game UI Database | headless browser with `--virtual-time-budget=30000` (it checks the visitor first) | Real game menus and HUDs, mostly PC and console |
| Interface In Game | `curl` | Real game interfaces, by game |
| ScreensDesign | headless browser | Real app screens, 288 px thumbnails only without an account |
| Mobbin, Page Flows, Screenlane | — | Need an account: screens not reachable |

## Designed work and the world

| Source | How | Gives |
|---|---|---|
| Dribbble | headless browser on `/search/shots/popular?q=<words>`; images at `cdn.dribbble.com/userupload/…/file/<name>.png?resize=1600x1200` | Concept shots, labelled « concept », never a shipped screen |
| Behance | headless browser on `/search/projects?search=<words>`, then each `/gallery/<id>/…` page; images on `mir-s3-cdn-cf.behance.net` | Case studies of real brands and games, whole systems |
| Pinterest | headless browser on `/search/pins/?q=<words>` (no login); `i.pinimg.com/236x/…` with `236x` replaced by `736x` | Anything; trace each pin to its origin before keeping it |
| Fonts In Use | `curl` | Type in real use, named faces |
| Land-book | headless browser | Web pages, whole |
| Brands' and studios' own sites, press kits, museum collections | `curl`, or a headless browser | Photography, identity programmes, artefacts at full size |
| Wikimedia Commons | `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=<words>&gsrnamespace=6&prop=imageinfo&iiprop=url&format=json` | Artefacts, places, posters, paintings; it wants a user agent naming you and a contact, and refuses bursts (429): one file a second |
| Openverse | `https://api.openverse.org/v1/images/?q=<words>` | Last resort: mostly amateur Flickr photos, many files refused (403) |
| Are.na, Unsplash, Reddit, Savee, Cosmos | — | Refuse scripts (403) or show nothing without JavaScript and an account |
