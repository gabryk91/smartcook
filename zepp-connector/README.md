# SmartCook per Zepp OS — prototipo 0.1

Mini Program indipendente dall'app Nextcloud, destinato alla prova su Amazfit Bip 6 con Zepp OS API 4.0 o successive. Non richiede modifiche alle API SmartCook né un server aggiuntivo. Le modifiche successive alla versione 0.2 non sono ancora state verificate sul dispositivo.

## Preparazione

1. Installare [Zeus CLI](https://docs.zepp.com/docs/guides/tools/cli/) e abilitare la modalità sviluppatore nell'app Zepp. Installare le dipendenze in questa cartella con `npm install`.
2. Eseguire `zeus build` per compilare e `zeus preview` per generare il QR code da scansionare con la modalità sviluppatore di Zepp. L'anteprima può richiedere l'accesso a Zepp Open Platform. `zeus dev` è destinato al simulatore. L'`appId` in `app.json` è provvisorio: per una pubblicazione occorre usare quello assegnato dalla piattaforma Zepp.
3. Nelle impostazioni del Mini Program in Zepp inserire URL HTTPS completo di eventuale sottocartella Nextcloud, nome utente e password per app Nextcloud dedicata. L'istanza deve essere raggiungibile dal telefono con un certificato attendibile.
4. Inserire facoltativamente il testo di ricerca e il nome della categoria nelle stesse impostazioni. Aprire SmartCook sull'orologio e toccare **Cerca**. Il telefono deve essere collegato all'orologio e a Nextcloud durante la ricerca e il download.

La password per app è conservata nelle impostazioni di Zepp sul telefono; questa versione non dimostra l'uso di un archivio cifrato e il campo non è mascherato. Usare una credenziale dedicata e revocarla dalle impostazioni di sicurezza Nextcloud quando non serve più. Non inserire la password principale. Nessuna credenziale viene inviata all'orologio.

Se il catalogo online Zepp non è raggiungibile, è possibile compilare sperimentalmente con `@zeppos/zpm` versione 3.1.5 e le varianti Bip 6 documentate: `node .zpm-offline/node_modules/@zeppos/zpm/bin/index.js build -t common --sources 9765120 9765121 10158337 --no-build-in-tmp`. Il pacchetto creato in `dist` deve comunque essere verificato su dispositivo; questa procedura non genera il QR di anteprima.

## Utilizzo e limiti

- La ricetta scaricata, le porzioni, il passaggio corrente e le scadenze dei timer sono salvati sull'orologio e disponibili offline. Scaricare un'altra ricetta sostituisce quella salvata.
- Le quantità numeriche vengono proporzionate; quelle non numeriche mantengono il testo originale. Il timer può essere impostato manualmente in minuti; un tempo strutturato nel passaggio viene proposto arrotondato al minuto superiore.
- La ricerca per titolo utilizza la tastiera di sistema dell'orologio. Le copertine archiviate in SmartCook nei formati JPEG, PNG, GIF, WebP e AVIF vengono richieste come miniature PNG tramite l'endpoint SmartCook `watch-cover`, che richiede la versione backend aggiornata e l'estensione PHP GD con supporto al formato originale. Le immagini esterne e la disponibilità offline della copertina non sono supportate. Il trasferimento è da verificare su dispositivo.
- Si possono avviare più timer, ma la vibrazione è gestita **solo mentre la mini-app è aperta**. Alla riapertura le scadenze trascorse vengono segnalate; non usare il prototipo come unico avviso di cottura. La schermata timer mostra il tempo rimanente quando viene aggiornata.
- La ricerca usa l'API esistente, limitata a 500 risultati; il filtro per categoria viene applicato dal server dopo tale limite e può essere incompleto. Liste e ricette molto grandi possono superare i limiti di comunicazione Bluetooth: da verificare sul dispositivo.
- L'app usa impostazioni e messaggi in italiano. Il funzionamento di accesso Basic, Bluetooth, persistenza, interfaccia e vibrazione richiede una prova reale; non è stata verificata la compatibilità con tutti i firmware Bip 6.
