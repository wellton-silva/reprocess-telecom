import fs from "fs";

const url = "https://api.escale.com.br/telecom/order/list";

const body = {
  kind: "landline",
  payload: {
    createdAtPeriod: "55d",
    limit: 8300
  }
};

async function salvarResultadoApi() {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": "Basic YTM4NWZhMThlNjllNGZiMjhkNmNiODcwMDYwYmIzYzU6cElOY0lHUGRYM1J0RlVVT2hFdExOR3QzcTRRWmVMTldnbUltZGx1Yw==",
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    console.log("Status:", response.status);
    console.log("Headers:", Object.fromEntries(response.headers));

    const text = await response.text(); // pega como texto primeiro
    console.log("Raw response (primeiros 500 chars):", text.slice(0, 500));

    if (!text) {
      throw new Error("Resposta vazia da API");
    }

    const data = JSON.parse(text);

    fs.writeFileSync("resultado-api.json", JSON.stringify(data, null, 2), "utf-8");
    console.log("✅ Resultado salvo em resultado-api.json");
  } catch (error) {
    console.error("❌ Erro:", error);
  }
}

salvarResultadoApi();