import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const staticOptions = {
  dotfiles: "ignore",
  index: false,
};

app.use("/css", express.static(path.join(__dirname, "css"), staticOptions));
app.use("/js", express.static(path.join(__dirname, "js"), staticOptions));
app.use("/frames", express.static(path.join(__dirname, "frames"), { ...staticOptions, maxAge: "1d" }));
app.use("/media", express.static(path.join(__dirname, "media"), { ...staticOptions, maxAge: "1d" }));

app.get(["/", "/index.html"], (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`Portfolio server running at http://${HOST}:${PORT}`);
});
