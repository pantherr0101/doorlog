# Door Log

One-thumb door-to-door tracker with a GPS map and street scores. A static site: open `index.html`
from any web host, then Add to Home Screen. Doors are saved on the phone (Back up / Restore under Export).

## Updating street scores

From `~/Desktop/DoorDex`, with the app's CSV export saved in `DoorDex/data/`:

    python3 score.py --start "Shadowridge Dr" --cities VS,SM --out out/shadowridge --app ../DoorLog/scores.json

Then bump `VERSION` in `sw.js` and publish this folder.
