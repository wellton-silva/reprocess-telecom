# Reprocessador de Pedidos

Este script em Node.js foi projetado para reprocessar uma lista de pedidos, enviando-os para uma API de forma controlada e resiliente. Ele gerencia o progresso, lida com limites de taxa (rate limiting) e registra sucessos e falhas.

## Objetivo

O objetivo principal é automatizar o reprocessamento de pedidos a partir de um arquivo `pedidos.json`. O script lê cada pedido, extrai o `seassonId` e o envia para um endpoint de API, respeitando um limite de requisições por minuto para não sobrecarregar o servidor.

## Estrutura de Arquivos

O script utiliza os seguintes arquivos para gerenciar seu estado:

-   `pedidos.json`: Arquivo de entrada. Deve conter uma lista de objetos, onde cada objeto representa um pedido e possui a propriedade `seassonId`.
-   `result/progress.json`: Armazena uma lista com todos os `seassonId` que já foram processados (com sucesso ou falha). Isso permite que o script seja interrompido e retomado do ponto onde parou, sem reprocessar pedidos.
-   `result/success.json`: Registra as respostas da API para todos os pedidos processados com sucesso.
-   `result/failure.json`: Registra os detalhes de todos os pedidos que falharam durante o processamento.

## Configuração

Antes de executar, você precisa configurar as seguintes constantes no topo do arquivo `process-orders.js`:

1.  **`API_URL`**: A URL do endpoint da API para onde os pedidos serão enviados.
    ```javascript
    const API_URL = "https://api.escale.com.br/order-processing/v1/reprocess/sync";
    ```
2.  **`TOKEN`**: O token de autorização (`Basic`) necessário para autenticar na API. **Este campo é obrigatório e deve ser preenchido.**
    ```javascript
    const TOKEN = "SEU_TOKEN_AQUI"; // <-- PREENCHA SEU TOKEN
    ```
3.  **`REQUESTS_PER_MINUTE`**: O número de requisições que o script tentará fazer por minuto. O padrão é 6, o que equivale a uma requisição a cada 10 segundos.
    ```javascript
    const REQUESTS_PER_MINUTE = 6;
    ```

## Como Usar

Siga os passos abaixo para executar o script:

1.  **Instalar dependências**:
    Este script depende do `axios`. Abra o terminal na pasta do script e execute:
    ```bash
    npm install
    ```

2.  **Preparar a lista de pedidos**:
    Certifique-se de que o arquivo `pedidos.json` existe e contém a lista de pedidos a serem processados. O formato esperado é um array de objetos, cada um com a chave `seassonId`.
    Exemplo de `pedidos.json`:
    ```json
    [
      "id-123-abc",
      "id-456-def",
      "id-789-ghi"
    ]
    ```

3.  **Configurar o Token**:
    Abra o arquivo `process-orders.js` e insira seu token de autorização na constante `TOKEN`.

4.  **Executar o script**:
    Após a configuração, execute o script com o Node.js:
    ```bash
    npm start
    ```

O script começará a processar os pedidos, exibindo o progresso no console.

## Funcionamento Detalhado

-   **Resiliência**: O script salva o `seassonId` de cada pedido processado no arquivo `result/progress.json`. Se o script for interrompido e reiniciado, ele pulará os IDs já existentes nesse arquivo.
-   **Controle de Cadência (Rate Limiting)**: O script calcula o tempo decorrido em cada requisição e aguarda o tempo necessário para manter a média de `REQUESTS_PER_MINUTE`.
-   **Tratamento de Erros**:
    -   Em caso de erros de `timeout` ou respostas com status `429 (Too Many Requests)`, o script aguardará **30 segundos** antes de tentar a próxima requisição.
    -   Outras falhas são registradas em `result/failure.json` e o script continua para o próximo pedido após um intervalo regular.
-   **Logs**: O console exibirá o progresso, o status de cada requisição e o tempo gasto, permitindo acompanhar o processo em tempo real.
