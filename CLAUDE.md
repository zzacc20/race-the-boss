# Cat'ch the Boss — regole di gioco

Gioco online: https://zzacc20.github.io/catch-the-boss/ (GitHub Pages: si aggiorna da solo a ogni push su `main`).
Il gioco si chiamava "Officina Napoli" e poi "Race the Boss". "Officina Napoli" resta solo nelle chiavi di `localStorage`, per non perdere i salvataggi, e nella cartella sul PC. I vecchi indirizzi `/officina-napoli/` e `/race-the-boss/` non funzionano più.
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
- Un solo calendario, in officina, con il boss in posa comica (mutandoni di pizzo, canottiera a fiori, bigodini: vestito, niente di sexy): segna i giorni passati, oggi e la visita del boss, e cambia pagina ogni due settimane.
- Niente PC: ogni giocatore ha il suo tablet (`js/tablet.js`) e lo apre ovunque con un tasto: Q, trattino accanto al punto, oppure Y sul pad. Ricorda l'ultima pagina. Pagine: Lavori (auto da servire, ordini, livello, reputazione, pappa), Ricambi, Bottega (compra o prezzi), Cugino, Locale (dipendenti, abbellimenti, ampliamenti), Giornale. Le pagine per comprare sono una vetrina chiara, con figurine 3D dei prodotti (`js/thumbs.js`) e l'occasione del giorno a -30%. In Ricambi e Bottega si sceglie quanti ordinarne per volta: 1, 3 o 6. I due mercati:
  - mercato normale: prodotti per le auto dei clienti;
  - mercato nero: pezzi custom per l'auto da corsa.

### Progressione (`js/catalog.js`, `js/progress.js`)
- Tre cose fanno crescere l'officina: livelli, gare vinte e soldi puliti.
- Livelli: 8. Ogni auto consegnata vale 5 punti, ogni vendita 1. Soglie: 0, 30, 90, 180, 320, 520, 800, 1150. Ogni livello sblocca pezzi e prodotti.
- Gare vinte: sbloccano la qualità da corsa (tante vittorie quanto il livello del pezzo) e gli ampliamenti grandi. I premi crescono del 6% a vittoria e il rivale diventa più veloce, fino a 10 vittorie.
- Pezzi da montare: 16, cioè il motore più i 15 dell'elenco di Andrea. Sull'auto da corsa ognuno ha un effetto, tranne la turbina, che è solo per i clienti (il turbo lo vende il cugino). Per correre bastano motore, freni, ammortizzatori e scarico.
- Prodotti da scaffale: 22, cioè i 20 dell'elenco di Andrea più deodorante e portachiavi.
- Ampliamenti, dal tablet con soldi puliti (livello, vittorie, prezzo): quarto scaffale (2, 0, 600 €), quinto scaffale (3, 0, 1000 €), capannone con secondo ponte clienti (3, 1, 4000 €), terzo ripiano da 9 posti (4, 0, 3000 €), seconda sala con due scaffali, sul lotto accanto (5, 3, 8000 €), terzo ponte clienti (6, 4, 10000 €), altri due scaffali (7, 5, 9000 €), totem luminoso con il 25% di clienti in più (8, 7, 15000 €).
- Più ponti portano più auto, più scaffali più gente. Il flusso dipende anche da quanti giocano (×0,85, 1,15, 1,45, 1,7 da 1 a 4) e dal livello (da ×0,8 a ×1,3): `flow` in `js/customers.js`.
- Ampliando, i muri in mezzo spariscono: capannone e seconda sala sono un unico ambiente con il resto.
- Auto da corsa propria: ogni pezzo si sblocca vincendo (`wins` in `js/catalog.js`, `raceWins`). Pezzotto da 0 a 8 vittorie, originale una in più, da corsa due in più. Anche i pezzi del cugino hanno le loro vittorie. La prossima vittoria è annunciata nel menu dell'auto.

### Clienti (`CLIENTS` in `js/catalog.js`)
- Le auto normali chiedono soprattutto riparazioni (`fix`: freni, pneumatici, scarico… il motore quasi mai), in qualità pezzotto o originale.
- Dal cliente si capisce cosa vuole: studente e commerciante tirchio pezzotto, pensionata e tassista originale. Scende dall'auto e aspetta accanto.
- Circa il 18% sono piloti della domenica, con un'auto riconoscibile (alettone, strisce, numero): chiedono solo pezzi da corsa (`prep`), se ce n'è almeno uno sbloccato.
- Sul ponte si controlla l'auto: un anello sottile che pulsa indica il pezzo e il menu confronta le tre qualità (quanto paga, quanto dura, com'è). Qualità giusta: paga intera e reputazione +2. Migliore: stessa paga, +1. Peggiore: paga il 60% di quella qualità, reputazione -4.
- Montaggio (`js/mount.js`), per i clienti e per la propria auto: si prende il pezzo in mano, si va nel punto dell'auto dove sta davvero (cofano, ruota, sotto, dietro: cerchio a terra), l'inquadratura si avvicina e si preme una sequenza di 4, 5 o 6 tasti secondo il livello del pezzo. Un errore fa tornare indietro di un passo. Senza errori il cliente lascia il 10% di mancia.
- Battute in nuvoletta (`js/social.js`): bordo verde se tornerà, rosso se è scocciato. L'umore (`S.loyal`, da -10 a 10) sposta il flusso fino al 30% e ogni notte si attenua.
- Sberle e spinte a chi si ha davanti, con ripercussioni piccole: alla terza sberla il cliente se ne va. Il boss aggiunge 100 € al conto e vi respinge, un carabiniere dà +3% di sospetto.
- Mani lunghe: dal menu dell'auto si può smontare di nascosto un pezzo. Il rischio cresce con il valore (10% + valore/420, massimo 80%) e si dimezza se un compagno sta vicino al cliente. Scoperti: reputazione -5, sospetto +6%, cliente perso.

### Mercato e prezzi (`js/market.js`)
- I prezzi d'acquisto cambiano ogni giorno: piccole oscillazioni più eventi di più giorni, su 10 gruppi di merci (`GROUPS`).
- Giornale sul tablet: due notizie al giorno su rincari e ribassi in arrivo (20-45%), tre su quattro si avverano. I clienti a volte ne parlano.
- Soffiate del boss: due a ogni visita, da comprare al banco prima di pagare il pizzo (250 € + 100 € per livello). Sono sempre vere, più forti (fino al doppio o a metà prezzo), più lunghe e mai sul giornale.
- Prezzo di vendita: cinque fasce per prodotto (sconto, buono, giusto, caro, esoso), dal tablet o dallo scaffale, con il prezzo d'acquisto di base e di oggi accanto. Il prezzo segue il mercato e non va mai sotto il costo base. I clienti comprano, rinunciano o si lamentano; con merce rara accettano di più.
- Chi ha l'auto sul ponte paga anche il rincaro del pezzo.

### Reputazione, da 0 a 100
- Fino a 60 lavorando, fino a 40 con gli abbellimenti. Ogni punto vale +0,8% di incasso e +0,25% di clienti. Cliente perso -2, cliente stufo della fila -1.
- Abbellimenti dal tablet (`JOBS` e `DECOR`): imbiancare officina, negozio e magazzino (si compra la vernice e si tiene premuto davanti al muro), asfalto nuovo, oggetti da piazzare a mano (pianta, fioriera, panchina, lampione, fontana, statua di Fanta). Cartelloni (+10% di gente, massimo 2), cartello degli sconti (+15%, solo se un prodotto è in sconto) e pupazzi gonfiabili (+12%, massimo 2) non danno reputazione ma attirano clienti. Gli oggetti si possono spostare; non si piazzano su corsie, porte e punti di lavoro (`KEEP_CLEAR` in `js/world.js`).

### Consegne e cassa
- Il furgone lascia dei pacchi nella zona di scarico (fino a 8 pezzi l'uno). I pezzi si possono usare solo dopo aver portato il pacco agli scaffali del magazzino.
- Gli scaffali si riempiono a mano: in magazzino si prepara una cassa (fino a 6 prodotti) e la si porta allo scaffale. Il magazziniere lo fa da solo.
- Chi compra fa la fila in cassa: lo scontrino si batte da dietro il banco, o dal menu del banco. Dopo 75 secondi il cliente lascia la merce e se ne va.

### Dipendenti (`js/staff.js`)
- Dal livello 2, pagati ogni mattina in soldi puliti: cassiera (50 €, batte gli scontrini) e magazziniere (70 €, sistema i pacchi, riempie gli scaffali e, se si vuole, riordina la merce venduta). Se mancano i soldi se ne vanno. Lavorano solo a insegna accesa.

### Il cugino losco
- Gestisce il mercato nero.
- Non sta in officina: si chiama dal tablet, arriva in magazzino accanto alla botola e aspetta 90 secondi. Vende solo di persona.
- Con il sospetto sopra il 70% non viene, e se c'è già se ne va.
- Maglietta verde con un simbolo ispirato a un uomo in posa di Alberto da Giussano, con le sembianze di un Power Ranger in tuta attillatissima.
- Quattro pezzi in tre versioni, solo con soldi sporchi; le più forti si sbloccano vincendo gare (`BLACK_ITEMS` in `js/state.js`):
  - turbo (400, 900, 1600 €): +10%, +20%, +30% di velocità;
  - fumogeno (150, 320, 600 €): rallenta la polizia fino a 30, 40 o 50 metri, sempre di più;
  - olio (120, 260, 500 €): la polizia che ci passa sopra sbanda per 2, 3 o 5 secondi;
  - clacson (80, 220, 450 €): il rivale davanti va a metà velocità per 2, 3 o 4 secondi, entro 20, 30 o 40 metri.
- ATTENZIONE: nel prototipo il simbolo NON si riproduce. Alberto da Giussano è nel simbolo della Lega e Power Ranger è un marchio. Usare un'alternativa originale.

## Gare clandestine
- Si raggiungono girando liberamente in città.
- I premi sono soldi sporchi, da riciclare tramite il negozio.
- Trucchi sull'auto: olio, fumo, clacson enorme. Olio e fumo servono contro la polizia, il clacson contro il rivale.
- Clacson: ha il suo tasto e vale 2 colpi a gara. Un colpo a vuoto non si conta. In alto appare un avviso quando il rivale è a tiro.
- Rivale (`RIVAL` in `js/race.js`): da 18 a 21 m/s, più 1,4 m/s a vittoria, fino a 32-35. Perdendo non accelera: chi resta indietro migliora l'auto e riprova. Nella gara per il boss va all'85%, perché perderla può costare la partita.
- Taratura simulata: un pilota medio con l'auto al passo delle vittorie vince circa una gara su due nelle fasi difficili, circa 9 su 10 con il clacson. Da confermare giocando.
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
- Ogni tanto sbaglia, di più se ha fame: chi resta in officina gli dà la pappa. Nel prototipo scambia destra e sinistra nel 10% delle curve, nel 45% con la fame sopra il 50% (`WRONG` in `js/race.js`).
- Ispirazione: Wacky Races.
- Nota: Fanta è anche un marchio. Se il gioco verrà venduto, il nome va verificato. Nome di riserva scelto da Andrea: Tanfa.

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
- Durante il controllo il cugino se ne va e non risponde, e non si può riciclare. I carabinieri scendono solo quando la loro auto è parcheggiata.

## Il boss e il pizzo
- Il boss non accetta soldi sporchi: vanno prima riciclati.
- Se non si paga, scala di 15 passi: ne scatta uno per ogni giorno di ritardo. Pagare l'arretrato fa scendere di 5 passi.
- Passi: 1 telefonata per nome alla famiglia; 2 pesce sul bancone; 3 due "clienti" che fissano; 4 gomme a terra; 5 vetrina rotta; 6 scaffali ribaltati; 7 luce tagliata per un giorno; 8 consegna di ricambi sparita; 9 gamba rotta (stampelle 3 giorni, niente gare); 10 cassa svuotata; 11 pezzo migliore portato via; 12 seconda gamba rotta, a un altro giocatore; 13 incendio in officina (minigioco estintori); 14 auto in ostaggio, si riottiene vincendo una gara per il boss; 15 officina confiscata: partita persa.

### Come funziona nel prototipo (`js/boss.js`)
- Visite nei giorni 15, 29, 43… Il pizzo cresce con l'officina: 1500 €, più 400 € per ogni livello sopra il primo, 500 € per ogni ampliamento e 500 € per ogni visita già fatta, fino a 15000 €. Il boss aspetta 120 secondi al banco; non pagare o far scadere il tempo crea il debito.
- Dal giorno dopo scatta un passo ogni mattina. L'arretrato si paga al banco, tutto insieme e solo con soldi puliti: la scala scende di 5 e si ferma finché non si salta un'altra visita.
- Una visita con debito aperto chiede debito più nuovo pizzo. Si può saldare solo l'arretrato: la scala scende di 5 e il pizzo nuovo diventa il debito.
- Restano finché non si sistemano: pesce (si dà a Fanta, la puzza dura altri 2 minuti), gomme a terra (minigioco della pompa), vetrina (150 €), scaffali da rialzare. Durano un giorno: «clienti» che fissano, luce tagliata.
- Passo 8: spariscono i ricambi normali in magazzino e i pacchi non sistemati, o 150 € se non ce ne sono. Passo 9 e 12: 3 giorni di stampelle, si cammina piano e non si guida.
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
- Parcheggio (`STALLS`), tutti posti dritti: 6 davanti al negozio per chi compra, 5 a destra per chi aspetta un ponte, 1 riservato a boss e carabinieri. Le auto entrano dall'arco ed escono in alto a destra; quelle riparate escono dall'arco.
- Corsie a senso unico (`LANE` in `js/world.js`). In officina e sulla corsia interna manovra un'auto alla volta; le altre aspettano (`ZONES` in `js/traffic.js`). Ogni auto controlla l'ingombro vero delle altre lungo il percorso. Se si cambiano pianta o corsie, rifare la simulazione di una giornata piena e contare i contatti.
- Aiuole lungo il muretto in basso: sono il posto per gli oggetti da piazzare. La ciotola di Fanta è in negozio, accanto alla cassa.
- Se i ponti sono pieni il cliente aspetta nei posti a destra (170 secondi) e poi va da solo sul ponte libero (altri 170).
- Gli acquisti al mercato normale arrivano con un furgone dopo circa 20 secondi, in pacchi. Quelli del cugino sono immediati.
- I giocatori camminano in edifici, cortile, passaggio e zona scarico, mai in strada.
- Ponti: `LAYOUT.bays` (`main` = auto da corsa, `cust`, `cust2`, `cust3` = auto dei clienti).
- Scaffali: `LAYOUT.shelves`, da 3 a 9, con 6 posti ciascuno (9 con il terzo ripiano).
- `LAYOUT` è il locale di partenza. Gli ampliamenti comprati aggiungono ponti e scaffali da `EXTRA` e muri da `WORKS` (`js/world.js`): il capannone a ovest, la seconda sala a est, sul lotto libero accanto al negozio.

## Prima persona e Fanta
- In officina ogni giocatore vede con gli occhi del suo personaggio.
- Giocatore 1: mouse per guardare, WASD per muoversi (A/D passi laterali). Giocatore 2: frecce, con sinistra/destra che girano la visuale, perché il mouse è uno solo.
- Pad per tutti i giocatori (`js/pad.js`), in aggiunta a tastiera e mouse. I giocatori 3 e 4 hanno solo il pad: lo ricevono per primi, poi il 2 e infine l'1. Chi è senza comandi non viene scelto per guidare.
- Con un pad attivo i testi mostrano i tasti Xbox (A, B, X, Y, LB/RB, RT, LT), qualunque sia la marca. Tornano quelli della tastiera solo premendo un suo tasto, non muovendo il mouse.
- Menu e lettera si usano con mouse, tastiera e pad: ogni nuovo menu o minigioco deve funzionare con tutti e tre (`js/menu.js`, `js/mouse.js`, `js/pad.js`).
- Regole dei menu: una scelta sola per comprare (griglia con una colonna per qualità), spiegazione della voce scelta in fondo, tasti sempre visibili, ciò che si legge soltanto non si può scegliere. In alto restano solo giorno, soldi, sospetto e pizzo; il resto è nella pagina Lavori.
- Il tablet non funziona con la luce tagliata (niente Wi-Fi). Durante un controllo il cugino non risponde. Parlando con il cugino si apre la sua pagina.
- Si cammina a 4,6 m/s. Si corre (+45%) premendo la levetta sinistra, R o M, finché non ci si ferma.
- In gara la telecamera è dietro l'auto.
- Giocatori, clienti a piedi e Fanta hanno collisioni vere: non si attraversano tra loro né con mobili e muri.
- Fanta gira da solo per tutto il locale, cortile compreso, e va alla ciotola quando ha fame. In gara sta nell'auto.

## Bilancio di partenza (tabella di controllo)
- Soldi iniziali: 500 €.
- Auto da corsa, minimo per essere pronta: motore 60 + ammortizzatori 40 + scarico 20, tutti pezzotto = 120 €. I freni pezzotto ci sono già. Restano 380 €.
- Incasso per auto del cliente (base): pezzotto 120 €, originale 200 €, da corsa 380 €, +10% per ogni livello del pezzo sopra il primo. Cresce con la reputazione, fino a +80%.
- Margine tipico (motore): pezzotto 60 € di pezzo → 120 € incasso. Originale 140 € di pezzo → 200 € incasso.
- Sospetto: -0,5% a ogni vendita; +5% a ogni sequestro in gara; il riciclaggio dipende dalla copertura.
- Copertura del giorno: 150 € per auto consegnata + 40 € per vendita. Riciclare dentro la copertura costa 0,5% di sospetto ogni 100 €, oltre costa 5%.
- Minigioco degli scontrini: 3 colpi riusciti dimezzano quel sospetto, 2 lo lasciano uguale, 1 lo porta a 1,5 volte, 0 lo raddoppia.
- Prodotti del negozio: a prezzo giusto si vendono a costo di oggi × 1,4 + 5 €. Le altre fasce valgono ×0,8, 0,9, 1,2 e 1,45. I costi sono in `js/catalog.js`, per esempio olio 5, 12 o 25 € secondo la qualità.
- Ritmo simulato con un giocatore che lavora senza pause: un ampliamento ogni 2-3 giorni, livello 8 verso il giorno 19, circa 3400 € al giorno alla fine. Simulato prima di pacchi, fila in cassa, dipendenti e flusso per numero di giocatori: da rifare dopo le prime partite.
- Sussidio di emergenza: +100 € una volta al giorno, solo se hai meno di 30 €. Evita il blocco.
- Notte: gara 350 € sporchi (secondo) o 600 € (primo), +6% per ogni vittoria fino a 10, riciclati al 70%.

## Salvataggio
- Si salva solo all'inizio di ogni nuovo giorno (`endNight` in `js/race.js`), mai durante la giornata o la gara.
- Un solo salvataggio, in `localStorage`: vale per quel browser su quel PC.
- Ogni nuovo dato di `S` che deve durare tra i giorni va aggiunto in `js/save.js`. Se cambia il formato, alzare `VERSION`.

- Partite di prova (dati in `TESTS`, `js/save.js`), con salvataggi separati e K attivo: `?prova=boss` parte dal giorno 14 alle 17:00; `?prova=crescita` parte al livello 7 con 7 vittorie, 60000 € e un'auto adatta a quel rivale, per provare ampliamenti e gare. Se si aggiungono dati al salvataggio, controllare che partano ancora.

## Struttura del prototipo (v1)
- `icon.svg`, `icon.png`: icona (boss grasso in poltrona che accarezza il gatto sulle gambe, ispirato al calendario). Il PNG è l'SVG a 512 px: se cambia uno, rifare l'altro.
- `README.md`, `docs/`: documentazione in inglese. Se cambiano regole, cifre o file, aggiornarla.
- `index.html`: pagina, CSS, HUD, menu di avvio. Three.js 0.160 da CDN (unpkg), nessuna installazione.
- `js/main.js`: avvio, input, prima persona, split screen, HUD, telecamere, ciclo principale.
- `js/catalog.js`: pezzi, prodotti, qualità, livelli e ampliamenti (solo dati).
- `js/progress.js`: punti, livelli, gare vinte, acquisto e costruzione degli ampliamenti.
- `js/state.js`: stato (`S`), riferimenti 3D (`G`), costanti di bilancio, fisica auto, collisioni a piedi.
- `js/world.js`: pianta (`LAYOUT`, `STALLS`), ingombri e punti d'interazione, garage, tracciato e città.
- `js/menu.js`: componente dei menu (voci, griglie, pagine). `js/tablet.js`: tablet e mercati.
- `js/economy.js`: menu dei punti del locale (banco, scaffali, ponti, botola, cassaforte, insegna), soldi, montaggio.
- `js/customers.js`: richieste dei clienti, chi compra, fila in cassa, apertura e chiusura con l'insegna.
- `js/market.js`: prezzi, giornale, soffiate. `js/mount.js`: montaggio. `js/social.js`: battute, sberle, spinte. `js/thumbs.js`: figurine del tablet.
- `js/staff.js`: dipendenti. `js/cousin.js`: il cugino a chiamata. `js/decor.js`: facciate, asfalto e oggetti. `js/carry.js`: pacchi e oggetti portati a mano.
- `js/traffic.js`: movimento di persone e auto, giri nel cortile. `js/nav.js`: strade a piedi (A*). `js/delivery.js`: furgone e pacchi.
- `js/inspection.js`: controlli dei carabinieri. `js/minigame.js`: minigioco di tempismo (scontrini, caffè) e barra del montaggio.
- `js/pad.js`, `js/mouse.js`, `js/save.js`: gamepad, mouse, salvataggio.
- `js/boss.js`: visite, debito, 15 passi, incendio.
- `js/fanta.js`: IA di Fanta. `js/race.js`: notte, gara, polizia, lettera di dissequestro.
- `js/models.js`: modelli 3D procedurali. `js/audio.js`: suoni sintetizzati. Arrivo di un'auto, pezzo che serve, montaggio, pezzo montato e acquisto hanno ognuno il suo.
- Per provare: `python -m http.server 8080` nella cartella, poi http://localhost:8080. Solo in locale: tasto K salta alla notte e `window.__officina` dà accesso allo stato dalla console. Online non ci sono, tranne K nella partita di prova.

## Regole di sviluppo
- Interfaccia e testi in italiano.
- Nessun asset di terze parti con marchi o personaggi protetti: modelli 3D procedurali originali.
- Nessun backend: tutto gira nel browser, salvataggi in localStorage se necessario.
- Le cifre di costo nella pagina Notion sono stime da verificare prima di ogni acquisto.
