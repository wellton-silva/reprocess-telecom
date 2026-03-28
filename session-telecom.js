const fs = require("fs");

const response = JSON.parse(fs.readFileSync("./pedidos-telecom.json"));

const pedidos = response.content;

const dataLimite = new Date("2026-03-01T00:00:00.000Z");

const statusDoErro = "500";

const filtrar = (itens) =>
  itens.filter((item) => {
    return new Date(item.createdAt) >= dataLimite;
  });

const status = Object.keys(response.content.FAILED);

console.log(Object.keys(response.content.FAILED));

console.log(
  `Status Code: 200 - Count: ${filtrar(response.content.SUCCESS[200]).length}`
);

for (const stat of status) {
  console.log(
    `Status Code: ${stat} - Count: ${
      filtrar(response.content.FAILED[stat]).length
    }`
  );
}

// Filtra pelo status
// console.log(
//   JSON.stringify(
//     filtrar(response.content.FAILED[409]).map((item) => item.tracking.sessionId),
//     null,
//     2
//   )
// );

// Filtra os 409 com lastOrderDate maior que 31 dias
const resultado = 
  JSON.stringify(
    filtrar(response.content.FAILED[statusDoErro])
      .filter((item) => {
        if (!item.customData?.lastOrderDate) return true;

        const blockedUntil = new Date(item.customData?.lastOrderDate);
        blockedUntil.setDate(blockedUntil.getDate() + 31);

        return blockedUntil < new Date();
      })
      .map((item) => item.tracking.sessionId),
    null,
    2
  )

fs.writeFileSync("./pedidos.json", resultado);