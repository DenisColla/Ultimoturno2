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
  --keystore "$HOME/privato/turno.p12" --password-file "$HOME/privato/password.txt" \
  --output dist/Ultimo-Turno.apk
```

| Variante | Pacchetto |
| --- | --- |
| `standard` (predefinita) | `it.atelier.ultimoturno` |
| `test` | `it.atelier.ultimoturno.assettest` |
| `cloud` | `it.atelier.ultimoturno.cloud` |
| `coop` | `it.atelier.ultimoturno.coop` |
| `online` | `it.atelier.ultimoturno.online` |

Per aggiornare un’installazione esistente, mantieni il pacchetto e la chiave originali e aumenta `android:versionCode` in `native/AndroidManifest.xml`. Conserva keystore e file della password fuori dal progetto. Lo script legge la password dalla prima riga del file.

Lo script compila Java e risorse da `native/`, include i contenuti di `build_apk/assets/` e verifica firma, manifest, allineamento e corrispondenza degli asset. La WebView carica il gioco dall’origine HTTPS locale `appassets.androidplatform.net/assets/`.
