require("dotenv").config();

console.log(`you're running ${process.env.ENVIRONMENT}`);

// option 1
// npm run start
// ❯ npm run start
//
// > h019@1.0.0 start
// > node index.js
//
// ◇ injected env (1) from .env
// you're running production

// option 2
// node --env-file=.env index.js
// ◇ injected env (0) from .env
// you're running production
