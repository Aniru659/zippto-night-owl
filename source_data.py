"""Only the two links in the participant brief. Never accept a different archive silently."""
from pathlib import Path
import hashlib, io, zipfile, urllib.request, json

ROOT = Path(__file__).resolve().parent
RAW = ROOT / "data" / "raw"
BASE = "https://d2ufls9ug2ki79.cloudfront.net/uploaded/"
URL = BASE + "1797833337810-zippto_night_owl_v1.1.zip"
QUESTIONS = BASE + "1797841249760-zippto_12_questions.txt"
ZIP_SHA = "51695f151f550dbf3268389acac242c2fae7973002977125c353b34df342946e"
TXT_SHA = "182127572eda790da460d73f006decd3d777f2bfa7633bf92853fa56c13bb916"

def digest(blob):
    return hashlib.sha256(blob).hexdigest()

def get(name, url, expected):
    file = ROOT / 'data' / name
    data = file.read_bytes() if file.exists() else urllib.request.urlopen(url,timeout=65).read()
    if digest(data) != expected:
        raise ValueError(f"{name} differs from verified v1.1. Check the portal before proceeding.")
    if not file.exists():
        file.write_bytes(data)
    return data

def prepare():
    RAW.mkdir(parents=True,exist_ok=True)
    blob = get('official.zip',URL,ZIP_SHA)
    questions = get('questions.txt',QUESTIONS,TXT_SHA)
    with zipfile.ZipFile(io.BytesIO(blob)) as z:
        if z.testzip() or z.read('questions.md') != questions or len(z.namelist()) != 9:
            raise ValueError("Archive integrity or question match failed")
        manifest = {}
        for name in z.namelist():
            if Path(name).name != name:
                raise ValueError(name)
            content = z.read(name)
            manifest[name] = digest(content)
            (RAW / name).write_bytes(content)
    print('Verified 9 files and identical question documents.')
    (ROOT/'outputs'/'source.json').write_text(json.dumps(dict(url=URL,sha256=ZIP_SHA,questions=QUESTIONS,files=manifest),indent=2))
if __name__=='__main__':
    prepare()
