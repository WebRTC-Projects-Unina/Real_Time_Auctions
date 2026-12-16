import { Auctions, catalog } from "./auction.js";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { Server } from "socket.io";

// Ogni indirizzo pubblico corrisponde a un file e al suo tipo.
const files = new Map([
    ["/", ["../web-client/index.html", "text/html"]],
    ["/style.css", ["../web-client/style.css", "text/css"]],
    ["/App.jsx", ["../web-client/App.jsx", "text/javascript"]],
    ["/react.js", ["./node_modules/react/umd/react.development.js", "text/javascript"]],
    ["/react-dom.js", ["./node_modules/react-dom/umd/react-dom.development.js", "text/javascript"]],
    ["/babel.js", ["./node_modules/@babel/standalone/babel.min.js", "text/javascript"]]
]);

for (const item of catalog) {
    const image = item[0];
    files.set("/images/" + image + ".png", ["../web-client/images/" + image + ".png", "image/png"]);
}

async function serveFile(req, res) {
    const path = req.url.split("?")[0];
    const file = files.get(path);

    if (!file) {
        res.writeHead(404);
        res.end("File non trovato");
        return;
    }

    const name = file[0];
    const type = file[1];
    try {
        const content = await readFile(new URL(name, import.meta.url));
        let contentType = type;
        if (type !== "image/png") {
            contentType = type + "; charset=utf-8";
        }
        const headers = { "Content-Type": contentType };
        if (path === "/" || path === "/App.jsx") {
            headers["Cache-Control"] = "no-cache";
        }
        res.writeHead(200, headers);
        res.end(content);
    } catch (error) {
        console.error(error.message);
        res.writeHead(500);
        res.end("Impossibile leggere il file");
    }
}

export const httpServer = createServer(serveFile);

// Lo stesso server HTTP distribuisce React e gestisce tutti gli eventi.
const seconds = Number(process.env.AUCTION_SECONDS || 120);
if (!Number.isInteger(seconds) || seconds < 5 || seconds > 3600) {
    throw new Error("Durata ammessa: 5–3600 secondi.");
}
const auctions = new Auctions(seconds);
export const io = new Server(httpServer, { maxHttpBufferSize: 16384 });
const sessions = new Set();

// Ogni partecipante riceve il proprio stato, anche se ha aperto più socket.
function publish() {
    const clients = io.sockets.sockets;
    const online = new Set();
    for (const client of clients.values()) {
        online.add(client.data.user);
    }

    const now = Date.now();
    for (const client of clients.values()) {
        client.emit("state", auctions.snapshot(client.data.user, online, now));
    }
}

function onConnection(socket) {
    // La sessione resta valida anche quando cambia socket.id.
    let user;
    if (socket.handshake.auth) {
        user = socket.handshake.auth.session;
    }
    if (!sessions.has(user)) {
        user = randomUUID();
        sessions.add(user);
    }
    socket.data.user = user;
    socket.emit("session", user);
    console.log("Client connesso:", socket.id);
    publish();

    for (const event of ["join", "bid", "shipping"]) {
        socket.on(event, function handleCommand(data, reply) {
            if (typeof reply !== "function") {
                return;
            }
            let response;
            try {
                const id = auctions.act(user, event, data);
                response = { id: id };
            } catch (error) {
                response = { error: error.message };
            }
            // Anche un comando rifiutato potrebbe aver chiuso un'asta scaduta.
            publish();
            reply(response);
        });
    }

    socket.on("disconnect", function onDisconnect() {
        console.log("Client disconnesso:", socket.id);
        publish();
    });
}

io.on("connection", onConnection);

// La scadenza è controllata anche all'arrivo di ogni comando.
function checkDeadlines() {
    if (auctions.expire(Date.now())) {
        publish();
    }
}

const timer = setInterval(checkDeadlines, 200);
timer.unref();

// Un unico endpoint IPv4 per Firefox e per i dispositivi sulla LAN.
const port = 3100;
if (process.env.NODE_ENV !== "test") {
    httpServer.on("error", function onError(error) {
        if (error.code !== "EADDRINUSE") {
            throw error;
        }
        console.error("Porta 3100 occupata. Controlla se UniBid.it è già in esecuzione.");
        process.exitCode = 1;
    });
    httpServer.listen(port, "0.0.0.0", function onListening() {
        console.log("http://localhost:" + port);
    });
}
