const fs = require("fs");

const pedidos = JSON.parse(fs.readFileSync("./pedidos-order-processing.json"));

const dataLimite = "2026-03-01T00:00:00.000z";

const statusDoErro = "400";

const resultado = pedidos["FAILED"]
  .filter(
    (pedido) =>
      pedido.responseStatus?.isValid === false &&
      `${pedido.responseStatus?.error?.[0]}`.includes("claro") &&
      `${pedido.responseStatus?.error?.[0]}`.includes(`[${statusDoErro}]`) &&
      new Date(pedido.createdAt) >= new Date(dataLimite)
  )
  .sort(
    (pedidoA, pedidoB) =>
      new Date(pedidoA.createdAt) - new Date(pedidoB.createdAt)
  )
  .map((pedido, i) => {
    if (i === 1) {
      console.log(pedido.createdAt);
    }
    return pedido.tracking.seassonId;
  });

fs.writeFileSync("./pedidos.json", JSON.stringify(resultado, undefined, 2));