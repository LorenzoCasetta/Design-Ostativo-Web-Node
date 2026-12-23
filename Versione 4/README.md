# Web Node 4

Un navigatore per orientarsi nei siti web. Estensione per browser Chromium e per Firefox, versione 4.2.2.

Web Node disegna come mappa a nodi la struttura di un sito: al centro la home, attorno le sezioni, dentro ogni sezione le sue pagine. La mappa resta la stessa mentre si naviga e segna sempre il punto in cui ci si trova.

## Come nasce la mappa

Ogni pagina compare una volta sola. Il suo posto lo decide la fonte più affidabile fra quelle che il sito offre:

1. il menu principale, con i suoi livelli e i suoi nomi;
2. gli altri menu, compresi quelli nascosti nelle versioni per telefono;
3. le briciole di pane;
4. il percorso dell’indirizzo;
5. i collegamenti nel contenuto della pagina;
6. la sitemap dichiarata dal sito.

La prima mappa nasce dalla pagina aperta. Poi Web Node legge la sitemap, la home e fino a 40 pagine di sezione; le altre vengono lette quando si sosta sul loro nodo. Le pagine che nessuna sezione richiama restano in «Altre pagine», quelle collegate solo dal piè di pagina in «A fondo pagina».

## Cosa cambia rispetto alla versione 3

- **La mappa vive nella pagina.** Non è più chiusa nel popup dell’estensione: è una finestra sopra il sito, che si sposta dalla barra superiore e si ridimensiona dall’angolo.
- **Divisione della pagina rifatta.** Sito e mappa si affiancano dentro la pagina stessa, e una freccia scambia il lato. Sostituisce la divisione che nella versione 3 non funzionava su Arc.
- **Un clic per aprire.** Per raggiungere una pagina basta un clic sul nodo, non più due.
- **Titoli più corti.** I nomi dei nodi sono limitati a cinque parole; quello completo compare posando il puntatore.
- **Rami che crescono dal nodo.** Aprendo un ramo, i figli si dispongono attorno al nodo di partenza e non più attorno al centro della mappa.
- **Continuità fra le pagine.** Posizione, dimensione e modalità della finestra restano le stesse navigando nel sito, e la mappa si aggiorna quando cambiano i collegamenti.
- **Chiusura con conferma.** Un clic fuori dalla finestra chiede conferma prima di chiudere Web Node.

## Installazione

Dal [Chrome Web Store](https://chromewebstore.google.com/detail/ahpmeicancomhnllfegpkbgchpmhnaeg): premere «Aggiungi a Chrome». Gli aggiornamenti arrivano in automatico.

In alternativa, installazione manuale:

1. Scaricare ed estrarre [Web_Node_4.2.2.zip](https://github.com/LorenzoCasetta/Design-Ostativo-Web-Node/raw/main/Versione%204/Web_Node_4.2.2.zip).
2. Aprire la gestione estensioni del browser e attivare la modalità sviluppatore.
3. Scegliere «Carica estensione non pacchettizzata» e selezionare la cartella che contiene `manifest.json`.
4. Aprire una pagina web e premere l’icona Web Node.

Se è già installata una copia caricata a mano, rimuoverla prima di installare quella del Chrome Web Store, per non averne due.

### Firefox e Zen

Serve Firefox 153 o successivo, oppure un browser basato su quella versione, come Zen.

1. Scaricare [Web_Node_Firefox_4.2.2.zip](https://github.com/LorenzoCasetta/Design-Ostativo-Web-Node/raw/main/Versione%204/Web_Node_Firefox_4.2.2.zip).
2. Aprire `about:debugging`, scegliere «Questo Firefox» e poi «Carica componente aggiuntivo temporaneo».
3. Selezionare lo zip. L’estensione resta installata fino alla chiusura del browser.

Al primo clic su ogni sito Firefox chiede il permesso per quel sito: senza, la mappa si chiude quando si cambia pagina.

Il pacchetto unisce i file di questa cartella, esclusi `popup.html` e `launch.js`, a quelli della cartella `firefox`, che contiene il manifest e ciò che Firefox gestisce in modo diverso.

## Comandi

- Cerchio: chiude Web Node.
- Triangolo: espande o richiude la mappa completa.
- Quadrato: alterna finestra ridotta e divisione della pagina; la freccia scambia il lato.
- + e −: zoom; il puntatore guida lo spostamento della mappa.
- Posarsi su un nodo apre il suo ramo; un clic apre la pagina. Con Cmd o Ctrl si apre in una nuova scheda.
- Il nodo rosso con il bordo bianco è la pagina aperta. La riga in basso ne scrive il percorso; un clic sulla riga vi riporta la mappa.
- I nodi tratteggiati sono gruppi senza una pagina propria.
- «+N» mostra le pagine successive di una sezione.
- La ricerca copre tutte le pagine della mappa: frecce per scegliere, Invio per aprire, Esc per annullare.
- Da tastiera: freccia giù dal campo di ricerca entra nella mappa; le frecce passano fra genitore, figli e nodi vicini.
- La finestra ridotta si sposta dalla barra superiore e si ridimensiona dall’angolo.

## Privacy

L’estensione usa i permessi `activeTab`, `scripting` e `storage`; su Firefox chiede anche l’accesso al sito aperto, un sito per volta. La mappa è costruita nel browser. Le pagine lette per completarla sono richieste al solo sito visitato, senza cookie e rispettando il suo `robots.txt`. Mappa e stato della finestra restano in memoria fino alla chiusura di Web Node o della scheda. Nessun dato viene inviato allo sviluppatore o a servizi di analisi. Dettagli nell’[informativa sulla privacy](https://lorenzocasetta.github.io/Design-Ostativo-Web-Node/privacy.html).

## Compatibilità e limiti noti

- Richiede Chromium 116 o Firefox 153, o versioni successive.
- Le pagine interne del browser non sono supportate.
- Cambiando origine può essere necessario premere di nuovo l’icona per concedere l’accesso.
- La divisione è realizzata dentro la pagina: alcuni siti possono avere layout incompatibili.
- Il cambio completo di documento può interrompere brevemente la visualizzazione.
- Su Arc è stato segnalato un avvio intermittente, non riprodotto nei test automatici.
- La mappa raccoglie al massimo 3000 pagine e ne mostra 12 per ramo; lo schema completo si ferma ai livelli che restano leggibili.
- Le aree riservate non vengono esplorate: ne compaiono solo i collegamenti presenti nella pagina aperta.
- Sui siti che costruiscono le pagine con JavaScript la mappa parte dalla pagina aperta e dalla sitemap, e cresce navigando.
- I siti senza menu, briciole e sitemap danno una mappa povera.

Novità e verifiche della versione 4.2.2 sono nel [changelog](CHANGELOG.md).

## Ricerca

Casetta, L. (2026). *Design ostativo. I dark pattern e l’asimmetria normativa tra privato e pubblica amministrazione*. Università Iuav di Venezia. [https://doi.org/10.5281/zenodo.21515611](https://doi.org/10.5281/zenodo.21515611)

Versione precedente: [Web Node 3](../Versione%203/)

Codice e altre versioni: [github.com/LorenzoCasetta/Design-Ostativo-Web-Node](https://github.com/LorenzoCasetta/Design-Ostativo-Web-Node)
