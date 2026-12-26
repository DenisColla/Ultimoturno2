"""Costruisce lang-sq.js e lang-en.js da tools/lingue.tsv (italiano, albanese, inglese).

python tools/build_languages.py [--check]

L'italiano è la lingua sorgente: il gioco lo scrive nel codice e i18n.js lo traduce a schermo.
{} vale per un pezzo variabile, tradotto a sua volta se possibile, nello stesso ordine.
"""
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "tools" / "lingue.tsv"
ASSETS = ROOT / "build_apk" / "assets"
NAMES = {"sq": "Albanese", "en": "Inglese"}


def rows():
    seen = {}
    for number, line in enumerate(SOURCE.read_text(encoding="utf-8").splitlines()[1:], 2):
        cells = line.split("\t")
        if len(cells) != 3 or not all(c.strip() for c in cells):
            raise SystemExit(f"lingue.tsv riga {number}: servono tre colonne piene")
        if len({c.count("{}") for c in cells}) != 1:
            raise SystemExit(f"lingue.tsv riga {number}: numero di {{}} diverso")
        if cells[0] in seen:
            raise SystemExit(f"lingue.tsv riga {number}: doppione della riga {seen[cells[0]]}")
        seen[cells[0]] = number
        yield cells


def main():
    table, stale = list(rows()), []
    for column, code in enumerate(NAMES, 1):
        body = ",\n".join(f"{json.dumps(r[0], ensure_ascii=False)}:{json.dumps(r[column], ensure_ascii=False)}" for r in table)
        text = f"/* {NAMES[code]}. File generato da tools/build_languages.py: modificare tools/lingue.tsv. */\nUTLang.add('{code}',{{\n{body}\n}});\n"
        path = ASSETS / f"lang-{code}.js"
        if "--check" in sys.argv:
            if not path.exists() or path.read_text(encoding="utf-8") != text:
                stale.append(path.name)
        else:
            path.write_text(text, encoding="utf-8", newline="\n")
    if stale:
        raise SystemExit("Da rigenerare: " + ", ".join(stale))
    print(f"{len(table)} testi in {len(NAMES)} lingue")


if __name__ == "__main__":
    main()
