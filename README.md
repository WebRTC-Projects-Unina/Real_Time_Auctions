# UniBid.it

UniBid.it è un'applicazione per aste in tempo reale sviluppata per il corso di Web & Real Time. Più utenti possono partecipare alla stessa asta da browser e da smartphone. Quando il server accetta un rilancio, tutti i partecipanti vedono il nuovo prezzo e il nome di chi è in testa senza dover aggiornare la pagina.

## Come funziona un'asta

L'utente sceglie un prodotto dal catalogo e inserisce un nome valido solo per quell'asta. Il primo ingresso avvia un conto alla rovescia di due minuti. Ogni partecipante può consultare il numero di iscritti online, il tempo residuo e gli ultimi 20 rilanci.

Il server accetta offerte in euro interi superiori al prezzo corrente. Se due utenti propongono lo stesso importo, ha precedenza l'offerta che il server elabora per prima.

Alla scadenza, il prodotto esce dal catalogo. I partecipanti vedono l'esito e il vincitore può compilare il modulo di spedizione. Se nessuno ha fatto un'offerta, l'asta si chiude senza vincitore.

## Architettura

[Server](server/) | Node.js, HTTP, Socket.IO | Distribuisce le risorse web, gestisce sessioni e scadenze, verifica le offerte e comunica gli aggiornamenti a ciascun client. 

[Client web](web-client/) | React, HTML, CSS | Mostra il catalogo e le singole aste nel browser. Permette di partecipare, rilanciare e consultare l'esito.

[Client mobile](native-client/) | React Native, Expo | Offre le stesse operazioni su smartphone e permette di impostare l'indirizzo del server sulla rete locale. 

Entrambi i client inviano i comandi al server tramite Socket.IO. Il server mantiene lo stato delle aste in memoria e invia a ogni utente una vista personalizzata. I dati di spedizione restano sul server.

### Server e client web

```sh
cd server
npm.cmd ci 
npm.cmd start
```

Aprire [http://localhost:3100](http://localhost:3100). Per simulare due partecipanti sullo stesso PC, usare una finestra normale e una privata.

### Client mobile

Lasciare il server in esecuzione e aprire un secondo terminale. Collegare PC e smartphone alla stessa rete Wi-Fi e usare Expo Go compatibile con Expo SDK 58.

```sh
cd native-client
npm.cmd ci 
npm.cmd start
```

Inquadrare il codice QR con lo smartphone e aprire il progetto in Expo Go.

## Limiti della simulazione

 Il riavvio del server cancella le sessioni, le offerte e i dati inseriti e ripristina il catalogo iniziale.
