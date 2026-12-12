# Textile Home Office

Editor [Textile](https://textile-lang.com/) che gira interamente nel browser: scrivi a sinistra, vedi subito il risultato a destra. Nessun server, nessun account, nessun dato inviato in rete.

## Funzioni

- **Anteprima in tempo reale** e scheda **HTML** con il codice generato
- **Guida alla sintassi integrata** (scheda *Sintassi*), in italiano: 44 esempi con codice e risultato affiancati, ricerca, indice cliccabile e pulsanti *Inserisci* e *Copia*
- **Salvataggio automatico** del testo nel browser
- **Stampa** con gli stili dell'anteprima
- **Esportazione** in `.html` (pagina autonoma) e `.textile` (testo sorgente)
- Anteprima ripulita da script e gestori di eventi, così si può incollare anche testo non fidato
- Funziona offline e aprendo direttamente `index.html`, senza server

## Uso

Scarica il repository e apri `index.html` in un browser. In alternativa pubblicalo con GitHub Pages.

## Struttura

| File | Contenuto |
| --- | --- |
| `index.html` | Pagina, stili e icona incorporata |
| `app.js` | Logica dell'editor, schede, stampa, esportazione, guida |
| `sintassi.js` | Contenuto della guida alla sintassi |
| `textile.js` | Libreria [textile-js](https://github.com/borgar/textile-js) 2.1.1 (non modificata), da tenere nella stessa cartella di `index.html` |
| `Textile Home Office - file unico.html` | Stessa app con tutto incorporato in un solo file, utile per averla in locale senza dipendenze |

## Licenza

Codice dell'applicazione: [MIT](LICENSE).
Le licenze e i riconoscimenti dei componenti di terzi sono in [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md): `textile.js` è MIT, mentre la guida in `sintassi.js` è derivata da un testo CC BY-SA 3.0.
