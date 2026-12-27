# Armi, officina e bottino

Richiesta di Deno del 27/12/2026.

- Cinque armi nuove: Mini Uzi, Lupara, Balestra tattica (silenziosa), Lanciafiamme, Minigun (tenuta al fianco). Forme e fotografie di tutte le armi in `weapon-data.js` e `weapon-media/`, prodotte da `tools/weapon_kit`.
- Officina nello Store: per ogni arma danno (+10%), cadenza (+8%), ricarica (−12%), tre livelli. Salvataggio `turno.armsUpgrades`. In co-op valgono i valori di serie.
- Proiettili perforanti o esplosivi per 40 secondi (`ROUND_SECONDS`): circa 55% dai nemici speciali, con garanzia dopo alcuni tentativi a vuoto, 2,5% dai comuni.
- Colpi sugli zombi: foro irregolare d'entrata, uscita più larga, pezzi che si staccano con le armi pesanti.
- `GAME` co-op 8: i due telefoni devono avere la stessa versione. Trasporto e replica invariati.

## Atmosfera

- `blackout.js`: solo al chiuso. Ronzio, 0,62 s di sfarfallio, 5 s con la sola torcia, 0,9 s di ritorno. Primo tra 38 e 85 s, poi ogni 80-160 s, al massimo tre per livello.
- Passi udibili su ogni superficie, sangue che si diluisce nell'acqua delle fogne, musiche con passaggi sfumati.
