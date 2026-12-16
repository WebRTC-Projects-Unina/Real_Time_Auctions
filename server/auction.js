import { randomUUID } from "node:crypto";

// Ogni prodotto contiene immagine, titolo, categoria, prezzo iniziale e descrizione.
export const catalog = [
    ["ipad", "iPad Pro M5", "Apple", 50, "Display Ultra Retina XDR da 11 pollici, chip M5 e finitura nero siderale."],
    ["analisi", "Analisi matematica 1", "Libri universitari", 10, "Manuale di Analisi 1 con teoria ed esercizi su limiti, derivate, integrali e serie."],
    ["penna", "Penna magica", "Portafortuna", 5, "La stilografica per superare tutti gli esami. Inchiostro blu, dettagli dorati e un pizzico di fortuna per ogni appello."],
    ["thinkpad", "Lenovo ThinkPad T14", "Kali Linux", 120, "Portatile da 14 pollici con Kali Linux preinstallato, tastiera con TrackPoint e finitura nera."]
];

// Verifica che i dati di spedizione inviati dal vincitore siano validi prima di memorizzarli
function validateShipping(data) {
    if ("recipient" in data && !("firstName" in data)) {
        throw new Error("Modulo non aggiornato. Ricarica la pagina nella stessa scheda e riapri il modulo dalla home.");
    }
    const form = {};
    for (const key of ["firstName", "lastName", "phone", "address", "city", "zip"]) {
        const value = data[key];
        if (typeof value !== "string" || !value.trim() || value.length > 100) {
            throw new Error("Compila tutti i campi (massimo 100 caratteri).");
        }
        form[key] = value.trim();
    }
    form.phone = form.phone.replace(/\s/g, "");
    if (!form.phone.startsWith("+39")) {
        form.phone = "+39" + form.phone;
    }
    if (!/^\+39\d+$/.test(form.phone)) {
        throw new Error("Inserisci solo cifre dopo +39.");
    }
    if (!/^\d{1,5}$/.test(form.zip)) {
        throw new Error("Inserisci un CAP da 1 a 5 cifre.");
    }
    return form;
}

// Trasforma un prodotto del catalogo in un oggetto JS che rappresenta l'asta.
// Un lotto rimane in memoria anche dopo la chiusura, per esito e spedizione.
function createLot(item) {
    const image = item[0];
    const title = item[1];
    const category = item[2];
    const price = item[3];
    const description = item[4];

    return {
        id: randomUUID(),
        image: image,
        title: title,
        category: category,
        description: description,
        start: price,
        price: price,
        end: null,
        closed: false,
        members: new Map(),  // Sessione e nome di ciascun iscritto, anche se disconnesso
        leader: null,
        bids: [],   // Cronologia offerte
        total: 0,
        shipping: null  // Dati di spedizione
    };
}

export class Auctions {

    constructor(seconds = 120) {
        this.seconds = seconds;
        this.lots = [];
        // Scorre il catalogo e crea un'asta per ogni prodotto.
        for (const item of catalog) {
            const lot = createLot(item);
            this.lots.push(lot);
        }
    }

    // Restituisce un array contenente esclusivamente le aste che non sono ancora terminate
    get current() {
        const available = [];
        for (const lot of this.lots) {
            if (!lot.closed) {
                available.push(lot);
            }
        }
        return available;
    }

    // Controlla se ci sono aste che hanno raggiunto la scadenza
    expire(now) {  // Istante corrente
        let changed = false;
        for (const lot of this.lots) {
            if (!lot.closed && lot.end !== null && now >= lot.end) {
                lot.closed = true;
                changed = true;
            }
        }
        return changed;  // True se almeno un'asta è stata chiusa
    }

    // Verifica la scadenza prima di elaborare il comando.
    act(user, event, data, now = Date.now()) {
        this.expire(now);
        let lot = null;
        for (const item of this.lots) {
            if (data && item.id === data.id) {
                lot = item;
                break;
            }
        }
        if (!lot) {
            throw new Error("Asta non disponibile.");
        }

        if (event === "shipping") {
            saveShipping(lot, user, data);
        } else if (lot.closed) {
            throw new Error("Tempo scaduto.");
        } else if (event === "join") {
            this.join(lot, user, data.name, now);
        } else if (event === "bid") {
            placeBid(lot, user, data.amount, now);
        } else {
            throw new Error("Azione sconosciuta.");
        }
        return lot.id;
    }

    // Registra un partecipante una sola volta per asta.
    join(lot, user, name, now) {
        if (lot.members.has(user)) {
            return;
        }

        let entered = "";
        if (typeof name === "string") {
            entered = name.trim();
        }
        if (!/^[\p{L}\p{N}_-]{2,18}$/u.test(entered)) {
            throw new Error("Usa 2-18 lettere, numeri, trattini o underscore.");
        }
        for (const taken of lot.members.values()) {
            if (taken.toLowerCase() === entered.toLowerCase()) {
                throw new Error("Nome già in uso in questa asta.");
            }
        }
        lot.members.set(user, entered);
        // Soltanto il primo ingresso avvia il conto alla rovescia.
        if (lot.end === null) {
            lot.end = now + this.seconds * 1000;
        }
    }

    // Costruisce il messaggio state destinato a un singolo utente.
    snapshot(user, online, now = Date.now()) {
        this.expire(now);
        const results = [];
        // Gli esiti si aggiungono solo per chi ha partecipato.
        for (const lot of this.lots) {
            if (lot.closed && lot.members.has(user)) {
                results.push(lot);
            }
        }
        const visible = this.current.concat(results.reverse());
        const lots = [];
        for (const lot of visible) {
            const details = publicLot(lot, user, online);
            lots.push(details);
        }
        return { lots: lots, now: now, seconds: this.seconds };
    }
}

// Il controllo del prezzo e il rilancio avvengono insieme, senza await.
function placeBid(lot, user, amount, now) {
    const name = lot.members.get(user);
    if (!name) {
        throw new Error("Entra prima nell'asta.");
    }
    if (!Number.isSafeInteger(amount) || amount <= lot.price || amount > 1000000) {
        throw new Error("Offerta superata o non valida. Inserisci almeno " + (lot.price + 1) +
            " € in euro interi, massimo 1.000.000 €.");
    }

    lot.price = amount;
    lot.leader = user;
    lot.total++;
    lot.bids.unshift({ name: name, amount: amount, time: now });
    if (lot.bids.length > 20) {
        lot.bids.pop();
    }
}

function saveShipping(lot, user, data) {
    if (!lot.closed || user !== lot.leader) {
        throw new Error("Solo il vincitore può inviare il modulo.");
    }
    if (lot.shipping) {
        throw new Error("Dati già registrati.");
    }
    lot.shipping = validateShipping(data);
}

// Inviamo solo i campi pubblici e l'esito personale, mai sessioni o indirizzi.
function publicLot(lot, user, online) {
    let count = 0;
    for (const member of lot.members.keys()) {
        if (online.has(member)) {
            count++;
        }
    }

    const leading = lot.leader === user;
    return {
        id: lot.id,
        image: lot.image,
        title: lot.title,
        category: lot.category,
        description: lot.description,
        price: lot.price,
        start: lot.start,
        end: lot.end,
        closed: lot.closed,
        archived: lot.closed, // per i client precedenti
        bids: lot.bids,
        total: lot.total,
        count: count,
        me: lot.members.get(user) || null,
        leader: lot.members.get(lot.leader) || null,
        leading: leading,
        sent: leading && lot.shipping !== null
    };
}
