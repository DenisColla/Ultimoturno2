"""Percorsi assoluti del progetto e lettura delle ricette originali."""
from pathlib import Path
import json

TOOLS = Path(__file__).resolve().parent
ROOT = TOOLS.parent
BUILD = ROOT / 'build_apk'
ASSETS = BUILD / 'assets'
ROSTER_PATH = next(p for p in (ROOT / 'politician_roster.json', ROOT / 'politician_roster.json.txt') if p.is_file())
ROSTER = json.loads(ROSTER_PATH.read_text(encoding="utf-8-sig"))

def apk_path():
    apks = list(ROOT.glob('*.apk'))
    if len(apks) != 1:
        raise ValueError(f'Atteso un solo APK in {ROOT}, trovati {len(apks)}')
    return apks[0]
