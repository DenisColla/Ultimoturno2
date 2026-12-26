# Compilare Ultimo Turno

## Dal telefono

Per la campagna a due tramite Internet e Wi-Fi locale scegli la variante **online**. Vedi la [guida Co-op](COOP.md). La procedura seguente riguarda la variante Cloud predefinita.

1. Apri **Actions → APK Android Cloud → Run workflow** su GitHub e scegli il ramo da compilare.
2. Avvia il flusso. Dopo i controlli, apri l’esecuzione conclusa e scarica **Ultimo-Turno-Cloud** da **Artifacts**.
3. Estrai lo ZIP e apri l’APK su Android 10 o successivo. L’archivio rimane disponibile per 7 giorni.

**Ultimo Turno Cloud** si installa accanto alle varianti standard e Test. Ogni variante conserva i propri salvataggi.

Senza segreti GitHub, ogni esecuzione genera una chiave diversa. Per installare la build Cloud successiva devi disinstallare la precedente, perdendo i salvataggi Cloud. Per mantenere gli aggiornamenti diretti, configura fin dalla prima build due segreti Actions del repository, `CLOUD_KEYSTORE_BASE64` con un keystore PKCS12 dedicato alla variante Cloud codificato in Base64 e `CLOUD_KEYSTORE_PASSWORD` con la relativa password. Usa una sola chiave nel keystore e la stessa password per chiave e archivio. Custodisci una copia privata. Avvia il flusso con i segreti solo su rami fidati.

## Da terminale

Servono Python 3.9 o successivo, JDK 17 o 21, Android SDK Platform 35 e Build Tools 35.0.0. Imposta `ANDROID_HOME` sulla radice dell’SDK. Esegui dalla radice del progetto su Linux o macOS.

```sh
sdk="$ANDROID_HOME/build-tools/35.0.0"
python3 build/android.py --variant standard \
  --android-jar "$ANDROID_HOME/platforms/android-35/android.jar" \
  --aapt2 "$sdk/aapt2" --d8 "$sdk/d8" --apksigner "$sdk/apksigner" \
  --output dist/Ultimo-Turno.apk
```

| Variante | Pacchetto |
| --- | --- |
| `standard` (predefinita) | `it.atelier.ultimoturno` |
| `test` | `it.atelier.ultimoturno.assettest` |
| `cloud` | `it.atelier.ultimoturno.cloud` |
| `coop` | `it.atelier.ultimoturno.coop` |
| `online` | `it.atelier.ultimoturno.online` |

Per aggiornare un’installazione esistente, mantieni il pacchetto e la chiave originali e aumenta `android:versionCode` in `native/AndroidManifest.xml`. Conserva keystore e file della password fuori dal progetto.

## Chiave di produzione

La chiave si crea una sola volta, su un computer fidato:

```sh
python3 build/firma.py
```

Lo script scrive `produzione.p12`, `produzione.pass` e `produzione.sha256` in `~/.turno-firma/`, leggibili solo dal proprietario. Non sovrascrive una chiave esistente, rifiuta una cartella dentro il progetto e non mostra la password. **Fai subito due copie private dei tre file.** Senza quella chiave i telefoni rifiutano gli aggiornamenti e chiedono di disinstallare il gioco, perdendo i progressi non esportati.

`build/android.py` usa questi percorsi quando mancano `--keystore` e `--password-file`. Per una posizione diversa imposta `TURNO_KEYSTORE` e `TURNO_KEYSTORE_PASSWORD_FILE`. Se accanto alla chiave c’è l’impronta `.sha256`, la compilazione si ferma quando l’APK risulta firmato con un certificato diverso.

Per firmare da GitHub Actions con la stessa chiave, salva nei segreti del repository il risultato di `base64 -w0 ~/.turno-firma/produzione.p12` come `CLOUD_KEYSTORE_BASE64` e il contenuto di `produzione.pass` come `CLOUD_KEYSTORE_PASSWORD`.

## Versione nuova sul sito

`--site-url https://esempio.it/ultimo-turno/` oppure la variabile `TURNO_SITE_URL` (anche come variabile di Actions) aggiunge a **Impostazioni → Salvataggio** il controllo della versione. Senza indirizzo i pulsanti non compaiono. Accanto all’APK pubblica `versione.json`:

```json
{"versionCode": 21, "versionName": "2.1.0"}
```

Il gioco lo legge solo quando il giocatore preme **Cerca una versione nuova**, confronta `versionCode` e propone di aprire il sito. Non scarica e non installa nulla da solo.

Lo script compila Java e risorse da `native/`, include i contenuti di `build_apk/assets/` e verifica firma, manifest, allineamento e corrispondenza degli asset. La WebView carica il gioco dall’origine HTTPS locale `appassets.androidplatform.net/assets/`.
