# Race the Boss — regole di gioco

Gioco online: https://zzacc20.github.io/race-the-boss/ (GitHub Pages: si aggiorna da solo a ogni push su `main`).
Il gioco si chiamava "Officina Napoli": il vecchio nome resta solo nelle chiavi di `localStorage`, per non perdere i salvataggi, e nella cartella sul PC. Il vecchio indirizzo `/officina-napoli/` non funziona più.
Il repository è pubblico: niente dati personali, link privati o password nei file e nei commit.

Fonte: pagina Notion privata "Videogioco officina a Napoli". Le scelte in quella pagina sono confermate. Questo file ne è la copia di lavoro: se cambia qualcosa, aggiornare entrambi.

## Le basi
- Ambientazione: Napoli.
- Giocatori: coop fino a 4, anche in split screen. Il prototipo ha lo split screen da 1 a 4: due metà in 2, griglia due per due in 3 e 4 (in 3 l'ultimo riquadro mostra l'officina dall'alto).
- Stile: cartone animato, simile a Roadside Research (grafica, negozio, ispezioni). Modelli 3D originali, nessun asset di marchi.
- Riferimento per l'officina: Car Mechanic Simulator.
- Centro del gioco: una sola auto, che tutti i giocatori migliorano insieme.
- Tecnologia prototipo: browser, Three.js. Passaggio successivo previsto: Unreal Engine 5.

## Ciclo di gioco
1. Giorno: si accende l'insegna ad arco per aprire e la si spegne per chiudere. In mezzo: riparare le auto dei clienti, vendere prodotti, riciclare i soldi delle gare.
2. Notte: un giocatore a caso fa la gara, gli altri sistemano negozio e officina. Nessuno guida di nuovo finché non hanno guidato tutti.
3. Ogni 2 settimane di gioco: il boss passa a riscuotere il pizzo.
- Una giornata di gioco dura 12 minuti (circa 3 ore tra una visita del boss e l'altra).

## Officina e negozio
- L'officina è aperta al pubblico e vende prodotti.
- Le auto si riparano e si modificano in ogni parte.
- Ogni pezzo e ogni prodotto da scaffale ha 3 qualità: pezzotto, originale, da corsa.
- L'auto principale è un solo modello molto dettagliato. Le auto dei clienti hanno pezzi in comune tra loro.
- Uno schermetto in officina conta le auto riparate.
- Alle pareti ci sono i calendari.
- Niente PC: ogni giocatore ha il suo tablet (`js/tablet.js`) e lo apre ovunque con un tasto: Q, trattino accanto al punto, oppure Y/△ sul pad. Ricorda l'ultima pagina. Pagine: Lavori (auto da servire, ordini, livello, pappa), Pezzi, Scaffali, Cugino, Ampliamenti. I due mercati:
  - mercato normale: prodotti per le auto dei clienti;
  - mercato nero: pezzi custom per l'auto da corsa.

### Progressione (`js/catalog.js`, `js/progress.js`)
- Tre cose fanno crescere l'officina: livelli, gare vinte e soldi puliti.
- Livelli: 8. Ogni auto consegnata vale 5 punti, ogni vendita 1. Soglie: 0, 30, 90, 180, 320, 520, 800, 1150. Ogni livello sblocca pezzi e prodotti.
- Gare vinte: sbloccano la qualità da corsa (tante vittorie quanto il livello del pezzo) e gli ampliamenti grandi. Il rivale diventa più veloce e i premi crescono del 6% a vittoria, fino a 10 vittorie.
- Pezzi da montare: 16, cioè il motore più i 15 dell'elenco di Andrea. Sull'auto da corsa ognuno ha un effetto, tranne la turbina, che è solo per i clienti (il turbo lo vende il cugino). Per correre bastano motore, freni, ammortizzatori e scarico.
- Prodotti da scaffale: 22, cioè i 20 dell'elenco di Andrea più deodorante e portachiavi.
- Ampliamenti, dal tablet con soldi puliti (livello, vittorie, prezzo): quarto scaffale (2, 0, 600 €), quinto scaffale (3, 0, 1000 €), capannone con secondo ponte clienti (3, 1, 4000 €), terzo ripiano da 9 posti (4, 0, 3000 €), seconda sala con due scaffali, che toglie 4 parcheggi (5, 3, 8000 €), terzo ponte clienti (6, 4, 10000 €), altri due scaffali (7, 5, 9000 €), totem luminoso con il 25% di clienti in più (8, 7, 15000 €).
- Più ponti portano più auto, più scaffali più gente. I clienti chiedono la qualità da corsa dal livello 4, se è sbloccata.

### Il cugino losco
- Gestisce il mercato nero.
- Maglietta verde con un simbolo ispirato a un uomo in posa di Alberto da Giussano, con le sembianze di un Power Ranger in tuta attillatissima.
- ATTENZIONE: nel prototipo il simbolo NON si riproduce. Alberto da Giussano è nel simbolo della Lega e Power Ranger è un marchio. Usare un'alternativa originale.

## Gare clandestine
- Si raggiungono girando liberamente in città.
- I premi sono soldi sporchi, da riciclare tramite il negozio.
- Trucchi sull'auto: olio, fumo, clacson enorme.
- La polizia interviene in circa il 20% delle gare.
- Se si scappa dalla polizia non si perde nulla.

### Se si viene presi
- L'auto viene sequestrata, con un costo di svincolo irrisorio (35 €).
- Si perde 1 pezzo modificato.
- Il sospetto sul negozio sale del 5%.
- Arriva una lettera di rilascio: "Verbale di dissequestro" con il resoconto di quanto perso.

## Fanta, il gatto copilota
- Gatto arancione parlante, seduto accanto a chi guida. È il gatto di Andrea.
- Dice solo "miao" e dà le indicazioni con i sottotitoli.
- La minimappa resta.
- Miao diversi per girare, frenare e avvisare della polizia.
- Ogni tanto sbaglia, di più se ha fame: chi resta in officina gli dà la pappa.
- Ispirazione: Wacky Races.
- Nota: Fanta è anche un marchio. Se il gioco verrà venduto, il nome va verificato.

## Carabinieri e riciclaggio
- Le ispezioni seguono il modello di Roadside Research: quando il sospetto sale troppo, arrivano i controlli.
- Minigiochi per riciclare i soldi e per sfuggire ai controlli.
- Prove nascoste a mano: telo sull'auto, botola per i pezzi, cassaforte per i contanti.
- I carabinieri chiedono della giornata vera (es. quante auto consegnate): lo schermetto in officina aiuta a rispondere.
- Più clienti veri si servono, più soldi si possono riciclare senza dare nell'occhio.

### Come funziona nel prototipo (`js/inspection.js`)
- Il controllo scatta di giorno con il sospetto al 40% o più, al massimo una volta al giorno. La notte aspetta che finisca.
- Avviso di 45 secondi, poi due carabinieri guardano auto, ricambi e cassa. Ciò che è in vista viene sequestrato: un pezzo montato se l'auto è scoperta, tutti i pezzi custom in magazzino, tutti i soldi sporchi in mano.
- Nascondigli: telo (dal ponte dell'auto da corsa; coperta non si monta nulla e di notte si toglie da solo), botola (6 pezzi), cassaforte (1000 €). Ciò che è nascosto non si può usare finché non lo si riprende.
- Poi due domande sulla giornata, 35 secondi l'una, si risponde al banco. Lo schermetto mostra le auto consegnate oggi.
- Caffè al banco (minigioco, una volta a controllo): se riesce interrompe il giro per 15 secondi, se no +2% di sospetto.
- Esito: sospetto -25%, +10% per ogni cosa che non va; multa di 60 € per ogni cosa che non va; verbale finale.
- Durante il controllo il cugino sparisce e non si può riciclare.

## Il boss e il pizzo
- Il boss non accetta soldi sporchi: vanno prima riciclati.
- Se non si paga, scala di 15 passi: ne scatta uno per ogni giorno di ritardo. Pagare l'arretrato fa scendere di 5 passi.
- Passi: 1 telefonata per nome alla famiglia; 2 pesce sul bancone; 3 due "clienti" che fissano; 4 gomme a terra; 5 vetrina rotta; 6 scaffali ribaltati; 7 luce tagliata per un giorno; 8 consegna di ricambi sparita; 9 gamba rotta (stampelle 3 giorni, niente gare); 10 cassa svuotata; 11 pezzo migliore portato via; 12 seconda gamba rotta, a un altro giocatore; 13 incendio in officina (minigioco estintori); 14 auto in ostaggio, si riottiene vincendo una gara per il boss; 15 officina confiscata: partita persa.

### Come funziona nel prototipo (`js/boss.js`)
- Visite nei giorni 15, 29, 43… Il pizzo parte da 3000 € e cresce di 1000 € a visita, fino a 8000 €. Il boss aspetta 120 secondi al banco; non pagare o far scadere il tempo crea il debito.
- Dal giorno dopo scatta un passo ogni mattina. L'arretrato si paga al banco, tutto insieme e solo con soldi puliti: la scala scende di 5 e si ferma finché non si salta un'altra visita.
- Una visita con debito aperto chiede debito più nuovo pizzo. Si può saldare solo l'arretrato: la scala scende di 5 e il pizzo nuovo diventa il debito.
- Restano finché non si sistemano: pesce (si dà a Fanta, la puzza dura altri 2 minuti), gomme a terra (minigioco della pompa), vetrina (150 €), scaffali da rialzare. Durano un giorno: «clienti» che fissano, luce tagliata.
- Passo 8: spariscono i ricambi normali in magazzino, o 150 € se non ce ne sono. Passo 9 e 12: 3 giorni di stampelle, si cammina piano e non si guida.
- Passo 13: incendio, 90 secondi, tenere premuto accanto ai fuochi. Se non si spegne bruciano ricambi, merce e 300 €; la botola si salva.
- Passo 14: l'auto sparisce; di notte si corre per il boss, senza premio e senza polizia, e arrivando primi la si riavrà. Passo 15: partita persa, il salvataggio si cancella.
- Il passo si applica prima del salvataggio, così ricaricare la pagina non lo evita.

## Prove e finale (fase successiva)
- 15 prove: 4 durante le visite del boss, 4 in officina e negozio, 4 di notte, 3 dal mercato nero.
- Finale: raccogliere ~15 prove; denunciare il boss con sospetto sul negozio sotto il 30%; sconfiggerlo in una gara dove guidano tutti, un giro a testa.
- Se si perde, il boss porta via 3 prove e si può riprovare. Dopo il finale: modalità libera, senza pizzo.

## Edificio e layout
- Pianta di Andrea (lavagna), con officina e negozio invertiti: officina a sinistra, negozio al centro, magazzino e zona scarico in alto, cortile a destra e in basso, strada che gira intorno.
- Officina e negozio sono separati da un passaggio all'aperto, con due porte una di fronte all'altra. Il passaggio porta al magazzino, dove c'è la botola.
- Arco al neon da strada americana: è l'ingresso principale. Il nome del negozio si sceglie nella schermata iniziale e si salva.
- Interruttore accanto all'arco: accende e apre, spegne e chiude. Da spenta l'orologio è fermo e non arriva nessuno, ma si può comprare e montare. Alle 20 non arrivano più clienti e si aspetta che qualcuno spenga. Non si chiude con boss, carabinieri o incendio in corso. Chiudendo, le auto non riparate se ne vanno.
- Parcheggio (`STALLS`): 5 posti a lisca per chi aspetta un ponte, 3 davanti al negozio e 4 in alto per chi compra, 1 riservato a boss e carabinieri. Le auto entrano dall'arco ed escono in alto a destra; quelle riparate escono dall'arco.
- Se i ponti sono pieni il cliente aspetta a lisca (170 secondi) e poi va da solo sul ponte libero (altri 170).
- Gli acquisti al mercato normale arrivano con un furgone dopo circa 20 secondi e si possono usare subito, ovunque. Quelli del cugino sono immediati.
- I giocatori camminano in edifici, cortile, passaggio e zona scarico, mai in strada.
- Ponti: `LAYOUT.bays` (`main` = auto da corsa, `cust`, `cust2`, `cust3` = auto dei clienti).
- Scaffali: `LAYOUT.shelves`, da 3 a 9, con 6 posti ciascuno (9 con il terzo ripiano).
- `LAYOUT` è il locale di partenza. Gli ampliamenti comprati aggiungono ponti e scaffali da `EXTRA` e muri da `WORKS` (`js/world.js`): il capannone a ovest, la seconda sala a est, sui parcheggi in alto.

## Prima persona e Fanta
- In officina ogni giocatore vede con gli occhi del suo personaggio.
- Giocatore 1: mouse per guardare, WASD per muoversi (A/D passi laterali). Giocatore 2: frecce, con sinistra/destra che girano la visuale, perché il mouse è uno solo.
- Pad per tutti i giocatori (`js/pad.js`), in aggiunta a tastiera e mouse. I giocatori 3 e 4 hanno solo il pad: lo ricevono per primi, poi il 2 e infine l'1. Chi è senza comandi non viene scelto per guidare.
- Menu e lettera si usano con mouse, tastiera e pad: ogni nuovo menu o minigioco deve funzionare con tutti e tre (`js/menu.js`, `js/mouse.js`, `js/pad.js`).
- Regole dei menu: una scelta sola per comprare (griglia con una colonna per qualità), spiegazione della voce scelta in fondo, tasti sempre visibili, ciò che si legge soltanto non si può scegliere. In alto restano solo giorno, soldi, sospetto e pizzo; il resto è nella pagina Lavori.
- Il tablet non funziona con la luce tagliata (niente Wi-Fi). Durante un controllo il cugino non risponde. Parlando con il cugino in officina si apre la sua pagina.
- In gara la telecamera è dietro l'auto.
- Giocatori, clienti a piedi e Fanta hanno collisioni vere: non si attraversano tra loro né con mobili e muri.
- Fanta gira da solo per tutto il locale, cortile compreso, e va alla ciotola quando ha fame. In gara sta nell'auto.

## Bilancio di partenza (tabella di controllo)
- Soldi iniziali: 500 €.
- Auto da corsa, minimo per essere pronta: motore 60 + ammortizzatori 40 + scarico 20, tutti pezzotto = 120 €. I freni pezzotto ci sono già. Restano 380 €.
- Incasso per auto del cliente (base): pezzotto 120 €, originale 200 €, da corsa 380 €, +10% per ogni livello del pezzo sopra il primo. Cresce con la reputazione: +2% per auto riparata, fino a +80%.
- Margine tipico (motore): pezzotto 60 € di pezzo → 120 € incasso. Originale 140 € di pezzo → 200 € incasso.
- Sospetto: -0,5% a ogni vendita; +5% a ogni sequestro in gara; il riciclaggio dipende dalla copertura.
- Copertura del giorno: 150 € per auto consegnata + 40 € per vendita. Riciclare dentro la copertura costa 0,5% di sospetto ogni 100 €, oltre costa 5%.
- Minigioco degli scontrini: 3 colpi riusciti dimezzano quel sospetto, 2 lo lasciano uguale, 1 lo porta a 1,5 volte, 0 lo raddoppia.
- Prodotti del negozio: si vendono a costo × 1,4 + 5 €. I costi sono in `js/catalog.js`, per esempio olio 5, 12 o 25 € secondo la qualità.
- Ritmo simulato con un giocatore che lavora senza pause: un ampliamento ogni 2-3 giorni, livello 8 verso il giorno 19, circa 3400 € al giorno alla fine. Da confermare giocando.
- Sussidio di emergenza: +100 € una volta al giorno, solo se hai meno di 30 €. Evita il blocco.
- Notte: gara 350 € sporchi (secondo) o 600 € (primo), +6% per ogni vittoria fino a 10, riciclati al 70%.

## Salvataggio
- Si salva solo all'inizio di ogni nuovo giorno (`endNight` in `js/race.js`), mai durante la giornata o la gara.
- Un solo salvataggio, in `localStorage`: vale per quel browser su quel PC.
- Ogni nuovo dato di `S` che deve durare tra i giorni va aggiunto in `js/save.js`. Se cambia il formato, alzare `VERSION`.

- Partite di prova (dati in `TESTS`, `js/save.js`), con salvataggi separati e K attivo: `?prova=boss` parte dal giorno 14 alle 17:00; `?prova=crescita` parte al livello 7 con 7 vittorie e 60000 €, per provare gli ampliamenti. Se si aggiungono dati al salvataggio, controllare che partano ancora.

## Struttura del prototipo (v1)
- `icon.svg`, `icon.png`: icona (cappello da boss con fascia a scacchi). Il PNG è l'SVG a 512 px: se cambia uno, rifare l'altro.
- `README.md`, `docs/`: documentazione in inglese. Se cambiano regole, cifre o file, aggiornarla.
- `index.html`: pagina, CSS, HUD, menu di avvio. Three.js 0.160 da CDN (unpkg), nessuna installazione.
- `js/main.js`: avvio, input, prima persona, split screen, HUD, telecamere, ciclo principale.
- `js/catalog.js`: pezzi, prodotti, qualità, livelli e ampliamenti (solo dati).
- `js/progress.js`: punti, livelli, gare vinte, acquisto e costruzione degli ampliamenti.
- `js/state.js`: stato (`S`), riferimenti 3D (`G`), costanti di bilancio, fisica auto, collisioni a piedi.
- `js/world.js`: pianta (`LAYOUT`, `STALLS`), ingombri e punti d'interazione, garage, tracciato e città.
- `js/menu.js`: componente dei menu (voci, griglie, pagine). `js/tablet.js`: tablet e mercati.
- `js/economy.js`: menu dei punti del locale (banco, scaffali, ponti, botola, cassaforte, insegna), soldi, montaggio.
- `js/customers.js`: auto da riparare, chi compra, apertura e chiusura con l'insegna.
- `js/traffic.js`: movimento di persone e auto, giri nel cortile. `js/nav.js`: strade a piedi (A*). `js/delivery.js`: furgone delle consegne.
- `js/inspection.js`: controlli dei carabinieri. `js/minigame.js`: minigioco di tempismo (scontrini, caffè).
- `js/pad.js`, `js/mouse.js`, `js/save.js`: gamepad, mouse, salvataggio.
- `js/boss.js`: visite, debito, 15 passi, incendio.
- `js/fanta.js`: IA di Fanta. `js/race.js`: notte, gara, polizia, lettera di dissequestro.
- `js/models.js`: modelli 3D procedurali. `js/audio.js`: miao e clacson sintetizzati.
- Per provare: `python -m http.server 8080` nella cartella, poi http://localhost:8080. Solo in locale: tasto K salta alla notte e `window.__officina` dà accesso allo stato dalla console. Online non ci sono, tranne K nella partita di prova.

## Regole di sviluppo
- Interfaccia e testi in italiano.
- Nessun asset di terze parti con marchi o personaggi protetti: modelli 3D procedurali originali.
- Nessun backend: tutto gira nel browser, salvataggi in localStorage se necessario.
- Le cifre di costo nella pagina Notion sono stime da verificare prima di ogni acquisto.
