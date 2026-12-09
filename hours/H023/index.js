const express = require("express");
const app = express();
const port = 3000;

data = [
  { id: 1, name: "Trinity" },
  { id: 2, name: "Cypher" },
  { id: 3, name: "Neo" },
  { id: 4, name: "Noibe" },
  { id: 5, name: "Morpheus" },
];

app.get("/users/:id", (req, res) => {
  if (req.params.id < 0) res.status(400).send("id must be greater than zero!");
  const user = data.find((x) => x.id == req.params.id);
  if (!user) res.status(404).send("Sorry not found!");
  res.json(user);
});

// app.use(express.static("public"));

app.use("/static", express.static("public"));

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
