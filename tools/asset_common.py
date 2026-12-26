"""Percorsi assoluti del progetto e lettura delle ricette originali."""
from pathlib import Path
import json

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
BUILD = ROOT / 'build_apk'
ASSETS = BUILD / 'assets'
def own_looks(roster):
    """I boss con volto e abito propri: chiave dei file, scheda. Chi riusa un altro boss resta fuori."""
    bosses = [*roster["levelBosses"], roster["finalRival"]]
    ids = {b["id"] for b in bosses}
    for b in bosses:
        key = b.get("outfitId") or b["id"]
        if key == b["id"] or key not in ids:
            yield key, b


ROSTER_PATH = next(p for p in (ROOT / 'politician_roster.json', ROOT / 'politician_roster.json.txt') if p.is_file())
ROSTER = json.loads(ROSTER_PATH.read_text(encoding="utf-8-sig"))

def apk_path():
    apks = list(ROOT.glob('*.apk'))
    if len(apks) != 1:
        raise ValueError(f'Atteso un solo APK in {ROOT}, trovati {len(apks)}')
    return apks[0]
