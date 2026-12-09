const request = await fetch("https://jsonplaceholder.typicode.com/users");
const response = await request.json();

const filter = response.filter((x) => x.id == 3);

const find = response.find((x) => x.email == "Nathan@yesenia.net");

const map = response.map((x) => x.email);

// H017 Task: write a function that prints the users name and email
async function printH017(r) {
  const x = r.map((x) => ({ name: x.name, email: x.email }));
  console.log(x);
}

await printH017(response);

try {
  const request = await fetch("https://wrongurl.typicode.com/users");
  const response = await request.json();
  await printH017(response);
} catch (e) {
  console.log(e);
}
