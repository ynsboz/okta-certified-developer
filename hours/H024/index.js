import "dotenv/config";
import express from "express";
import bodyParser from "body-parser";
const app = express();
const port = process.env.PORT;

const data = [
  { id: 1, name: "Trinity" },
  { id: 2, name: "Cypher" },
  { id: 3, name: "Neo" },
  { id: 4, name: "Noibe" },
  { id: 5, name: "Morpheus" },
];

app.get("/hello", (req, res) => {
  res.send("Hello!");
});

app.get("/user/:id", (req, res) => {
  if (req.params.id <= 0) res.status(400).send("id must be greater than 0");
  const user = data.find((x) => x.id == req.params.id);
  if (!user) res.status(404).send("user not found");
  res.json(user);
});

// app.use(bodyParser.text({ type: "text/html" }));
app.use(express.text());

app.post("/echo", (req, res, next) => {
  console.log(req.body);
  res.json({ body: req.body });
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
