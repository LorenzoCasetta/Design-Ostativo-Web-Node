# Changelog di Web Node 4

## 4.2.3 (29 dicembre 2026)

### Corretto

- Tornando indietro con il browser, nella finestra restava il testo della ricerca precedente. Ora la ricerca si svuota quando si lascia la pagina.

### Verifiche

- Difetto riprodotto in Chrome 159 con la 4.2.2 e assente con la 4.2.3, sulla pagina che il browser ripropone dalla memoria.

## 4.2.2 (22 dicembre 2026)

La mappa rappresenta il sito e non più i soli collegamenti della pagina aperta. Grafica e permessi sono invariati.

### Nuovo

- **Struttura del sito.** La gerarchia viene da menu, briciole di pane, indirizzi, contenuti e sitemap, con i nomi usati dal sito. Prima era ricavata solo dagli indirizzi.
- **Una mappa sola.** Cambiando pagina la mappa resta la stessa. Prima veniva ricostruita ogni volta, con la pagina aperta al centro.
- **Sei qui.** La pagina aperta è segnata sulla mappa, con il percorso dalla home scritto in basso.
- **Rami a richiesta.** Sostando su un nodo si apre il suo ramo; se la pagina non è ancora stata letta, viene letta in quel momento.
- **Ricerca su tutte le pagine.** Trova anche le pagine non disegnate, più parole insieme, singolari e plurali. Invio apre il risultato.
- **Uso da tastiera** di mappa e ricerca.
- **Versione per Firefox e Zen**, con permesso chiesto sito per sito.
- **Siti a documento unico.** Gli indirizzi come `#progetti/nome` sono riconosciuti come pagine.

### Modificato

- Anche il nome di un nodo è cliccabile, non solo il cerchio, e l’area attiva è più grande.
- Un ramo si apre dopo una breve sosta: attraversare la mappa non la fa cambiare.
- L’inquadratura tiene fermo il nodo indicato. Se la mappa è più grande della finestra, il puntatore la scorre fino ai bordi.
- Le sezioni lunghe mostrano 12 pagine per volta, con «+N» per le successive. Prima le pagine oltre la quattordicesima andavano perse.
- Nello schema completo i nomi delle sezioni restano leggibili a ogni scala.
- Testi secondari più chiari, per un contrasto sufficiente.
- `ui-bundle.js` è diventato `ui.js`, leggibile; la lettura del sito è in `scanner.js`.

### Corretto

- La pagina veniva riletta per intero ogni secondo. Ora solo quando cambia.
- Sui siti che disegnano un proprio cursore, la freccia spariva sopra la finestra.
- Con un banner dei cookie o una finestra modale aperta non si poteva scrivere nella ricerca.
- Le scorciatoie da tastiera del sito scattavano mentre si scriveva nella ricerca; clic e rotella sulla mappa arrivavano alla pagina sotto.
- La velocità delle animazioni dipendeva dalla frequenza dello schermo.

### Verifiche

- Estensione caricata in Chrome 159 con i permessi pubblicati, avviata dall’icona, su sei siti di prova: portale pubblico con menu a più livelli, sito WordPress con indirizzi piatti, pagina unica con ancore, sito a documento unico con cursore proprio, applicazione a pagina singola, vecchio sito con indirizzi a parametri e codifica ISO-8859-1.
- Mappa, rami, ricerca e schema completo su inps.it: 1506 pagine in 11 sezioni.
- Versione per Firefox provata in Firefox 162 sul portale pubblico e sul sito a documento unico, con permesso accettato e rifiutato.
- Uso casuale continuato, navigazione avanti e indietro, chiusura e riapertura, divisione della pagina, finestra piccola.

## 4.1.5 (10 novembre 2026)

Revisione del codice dell’estensione. Grafica, permessi e comandi sono invariati.

### Corretto

- **URL con query diverse.** `/watch?v=1` e `/watch?v=2` venivano fusi in una sola destinazione. Ora restano nodi distinti, anche quando la query è nella radice del sito.
- **Mappa non ricostruita dopo un errore.** La firma dei dati veniva memorizzata prima della costruzione della mappa, quindi gli stessi dati non venivano ritentati. Ora viene confermata solo a costruzione completata.
- **Pannello rimosso e riagganciato dal sito.** Conservava un motore di animazione già arrestato. Ora il motore viene ricostruito e una nuova istanza ripulisce quella scollegata.
- **Chiusura dopo il ricaricamento dell’estensione.** Un errore sincrono dei messaggi poteva interrompere la pulizia. Ora sono gestiti sia gli errori sincroni sia quelli asincroni.
- **Avvio della divisione fallito.** Poteva lasciare modificati gli stili del sito. Ora larghezza e scorrimento vengono ripristinati anche in caso di errore.
- **Navigazione rapida.** Le operazioni di ripristino potevano essere eseguite su un documento diverso da quello di partenza. Ora sono vincolate al documento verificato, tramite [`documentIds`](https://developer.chrome.com/docs/extensions/reference/api/scripting#type-InjectionTarget).
- **Chiusura di una scheda.** È gestito il rifiuto della pulizia della sessione.
- **Taglio delle etichette.** Poteva spezzare un carattere Unicode composto da due unità UTF-16, per esempio un’emoji sul limite del taglio.

### Verifiche

- Costruzione della mappa: destinazioni con query, recupero dopo un errore di rendering, pannello scollegato, messaggi con contesto invalidato, ripristino degli stili, Unicode e lunghezza delle etichette, limiti di 260 nodi, 14 figli e profondità 4 su 1200 URL.
- Service worker: errori temporanei, ripristino dello stato, nessuna reiniezione su una pagina già montata, ricaricamento, cambio di documento, chiusura esplicita e pulizia della scheda.
- Sintassi di tutti i file JavaScript, riferimenti del manifest, unicità degli identificatori dei controlli.

I test del ciclo di vita usano API del browser e DOM simulati: non sostituiscono il collaudo dell’estensione installata.

### Limiti noti

- Avvio intermittente su Arc, non riprodotto.
- Perdita del permesso `activeTab` al cambio di origine.
- Divisione interna al documento, con possibili incompatibilità con il layout dei siti.
- Interruzione visiva durante il cambio di documento.
- Numero di nodi mostrati limitato per scelta.
