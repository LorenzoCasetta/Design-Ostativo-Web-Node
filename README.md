# Web Node

Un navigatore per orientarsi nei siti web.

Web Node disegna la struttura di un sito come una mappa a nodi navigabile: ogni nodo è una pagina, ogni ramo una sezione. È lo strumento digitale della tesi [*Design ostativo*](https://doi.org/10.5281/zenodo.21515611) di [Lorenzo Casetta](https://github.com/LorenzoCasetta), Università Iuav di Venezia, 2026.

[![Web Node applicato a inps.it: schema completo del sito](docs/anteprima.png)](https://lorenzocasetta.github.io/Design-Ostativo-Web-Node/)

[Installa dal Chrome Web Store](https://chromewebstore.google.com/detail/ahpmeicancomhnllfegpkbgchpmhnaeg) · [Apri il prototipo online](https://lorenzocasetta.github.io/Design-Ostativo-Web-Node/) · [Leggi la tesi](https://doi.org/10.5281/zenodo.21515611)

## Versione corrente

[Web Node 4](Versione%204/) è un’estensione per browser Chromium, disponibile sul [Chrome Web Store](https://chromewebstore.google.com/detail/ahpmeicancomhnllfegpkbgchpmhnaeg) per Chrome e per i browser basati su Chromium, come Arc e Brave. Esiste anche per [Firefox e Zen](https://github.com/LorenzoCasetta/Design-Ostativo-Web-Node/raw/main/Versione%204/Web_Node_Firefox_4.2.2.zip). Si apre dall’icona del browser sul sito che si sta visitando e ne disegna la struttura in una finestra sopra la pagina.

- La mappa resta la stessa di pagina in pagina e segna dove ci si trova.
- Le sezioni e i nomi sono quelli dei menu del sito; la ricerca copre tutte le pagine trovate.
- La finestra si sposta, si ridimensiona e può dividere la pagina a metà con il sito.
- La mappa si ingrandisce e segue il puntatore.
- I titoli dei nodi hanno una lunghezza massima; un clic su un nodo apre la pagina.

[Installazione e comandi](Versione%204/README.md) · [Changelog](Versione%204/CHANGELOG.md)

## Versioni

| Versione | Che cos’è | Novità principali |
| --- | --- | --- |
| [Versione 4](Versione%204/) | Estensione per Chromium e Firefox 4.2.2, attuale · [Chrome Web Store](https://chromewebstore.google.com/detail/ahpmeicancomhnllfegpkbgchpmhnaeg) · [zip](https://github.com/LorenzoCasetta/Design-Ostativo-Web-Node/raw/main/Versione%204/Web_Node_4.2.2.zip) · [zip per Firefox](https://github.com/LorenzoCasetta/Design-Ostativo-Web-Node/raw/main/Versione%204/Web_Node_Firefox_4.2.2.zip) | Mappa dell’intero sito con «sei qui»; finestra dentro la pagina, spostabile e ridimensionabile; divisione rifatta |
| [Versione 3](Versione%203/) | Prima estensione Chromium, 3.0.0 · [scarica](https://github.com/LorenzoCasetta/Design-Ostativo-Web-Node/raw/main/Versione%203/Web_Node_3.0.0.zip) | La mappa nasce dai collegamenti della pagina aperta; zoom |
| [Versione 2](Versione%202/) | Prototipo web, prima versione funzionante online · [apri](https://lorenzocasetta.github.io/Design-Ostativo-Web-Node/) | Livelli concentrici, etichette vicine ai nodi, motore separato dai dati |
| [Versione 1](Versione%201/) | Prototipo originale, funzionante solo offline | Mappa di inps.it con ricerca, schema completo e vista affiancata |

## Limiti e privacy

La compatibilità con ogni sito web non è garantita. La mappa rappresenta la struttura che il sito dichiara nei menu, nelle briciole di pane e nella sitemap; dove queste mancano è meno completa.

Web Node si attiva solo dopo il clic sulla sua icona. Legge la pagina aperta e, senza cookie, alcune pagine dello stesso sito; elabora tutto nel browser e non invia dati allo sviluppatore né a servizi di analisi. Dettagli nell’[informativa sulla privacy](https://lorenzocasetta.github.io/Design-Ostativo-Web-Node/privacy.html).

## Sviluppi previsti

Nella versione 5 la scansione del sito avverrà tramite AI, con un piano a consumo.

## Ricerca

Casetta, L. (2026). *Design ostativo. I dark pattern e l’asimmetria normativa tra privato e pubblica amministrazione*. Università Iuav di Venezia. [https://doi.org/10.5281/zenodo.21515611](https://doi.org/10.5281/zenodo.21515611)

Per citare il progetto si può usare il pulsante «Cite this repository» di GitHub, generato da [CITATION.cff](CITATION.cff).
