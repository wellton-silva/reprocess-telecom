const fs = require("fs/promises");
const path = require("path");
const axios = require("axios");

// --- Configuration ---
const API_URL = "https://api.escale.com.br/order-processing/v1/reprocess/sync";
const TOKEN = "YTM4NWZhMThlNjllNGZiMjhkNmNiODcwMDYwYmIzYzU6cElOY0lHUGRYM1J0RlVVT2hFdExOR3QzcTRRWmVMTldnbUltZGx1Yw==";
const REQUESTS_PER_MINUTE = 6;
const RATE_LIMIT_DELAY_MS = 30 * 1000; // 60 seconds for rate limit errors
const REGULAR_INTERVAL_MS = (60 / REQUESTS_PER_MINUTE) * 1000; // e.g., 10000ms for 6 RPM

// --- File Paths ---
const ORDERS_FILE = path.join(__dirname, "pedidos.json");
const PROGRESS_FILE = path.join(__dirname, "result/progress.json");
const SUCCESS_FILE = path.join(__dirname, "result/success.json");
const FAILURE_FILE = path.join(__dirname, "result/failure.json");

// --- Utility Functions ---

/**
 * Reads a JSON file or creates it with a default value if it doesn't exist.
 * @param {string} filePath - The full path to the file.
 * @param {any} defaultValue - The value to use if the file is new.
 * @returns {Promise<any>} The parsed JSON content.
 */
async function readOrCreateJsonFile(filePath, defaultValue = []) {
  try {
    const data = await fs.readFile(filePath, "utf8");
    return JSON.parse(data);
  } catch (error) {
    if (error.code === "ENOENT") {
      await fs.writeFile(filePath, JSON.stringify(defaultValue, null, 2));
      return defaultValue;
    }
    throw error;
  }
}

/**
 * A simple promise-based delay.
 * @param {number} ms - The number of milliseconds to wait.
 */
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --- Core Logic Functions ---

/**
 * Loads all necessary data from JSON files and filters out processed orders.
 */
async function loadData() {
  const [allOrders, processedIdsList, successResults, failureResults] =
    await Promise.all([
      readOrCreateJsonFile(ORDERS_FILE, []),
      readOrCreateJsonFile(PROGRESS_FILE, []),
      readOrCreateJsonFile(SUCCESS_FILE, []),
      readOrCreateJsonFile(FAILURE_FILE, []),
    ]);

  const processedIds = new Set(processedIdsList);
  const ordersToProcess = allOrders.filter(
    (sessionId) => sessionId && !processedIds.has(sessionId)
  );

  return {
    allOrders,
    ordersToProcess,
    processedIds,
    successResults,
    failureResults,
  };
}

/**
 * Sends a single order to the API.
 * @param {string} sessionId - The session ID to process.
 * @returns {Promise<import("axios").AxiosResponse<any>>} The API response.
 */
function callApi(sessionId) {
  return axios.post(
    API_URL,
    {
      sessionId: sessionId,
      provider: "claro",
      sendToPartner: true,
    },
    {
      headers: {
        Authorization: `Basic ${TOKEN}`,
      },
      validateStatus: (status) => {
        return status <= 499;
      },
      timeout: 30000, // 15-second timeout
    }
  );
}

/**
 * Persists the current state of progress, successes, and failures to disk.
 * @param {Set<string>} processedIds - The set of processed session IDs.
 * @param {Array<object>} successResults - The list of successful results.
 * @param {Array<object>} failureResults - The list of failed results.
 */
function persistState(processedIds, successResults, failureResults) {
  return Promise.all([
    fs.writeFile(
      PROGRESS_FILE,
      JSON.stringify(Array.from(processedIds), null, 2)
    ),
    fs.writeFile(SUCCESS_FILE, JSON.stringify(successResults, null, 2)),
    fs.writeFile(FAILURE_FILE, JSON.stringify(failureResults, null, 2)),
  ]);
}

/**
 * Determines if the error is related to a timeout or rate limiting.
 * @param {import("axios").AxiosError} error - The error object.
 * @returns {boolean} True if it's a timeout or rate limit error, false otherwise.
 */
function isTimeoutError(error) {
  const errorStr = JSON.stringify(
    error.response?.data?.errors || {}
  ).toLowerCase();

  return errorStr.includes("timeout") || errorStr.includes("429");
}

/**
 * Calculates the necessary delay before the next request.
 * @param {import("axios").AxiosError|null} error - The error object, if any.
 * @param {number} elapsedTime - The time taken for the last request.
 * @returns {number} The delay in milliseconds.
 */
function calculateNextDelay(error, elapsedTime) {
  if (error) {
    if (isTimeoutError(error)) {
      console.warn(
        `Rate limit or timeout detected. Waiting ${
          RATE_LIMIT_DELAY_MS / 1000
        }s...`
      );
      return RATE_LIMIT_DELAY_MS;
    }
  }
  return Math.max(0, REGULAR_INTERVAL_MS - elapsedTime);
}

// --- Main Execution ---

/**
 * The main function to orchestrate the order processing.
 */
async function main() {
  console.log("Starting order processing...");

  const {
    allOrders,
    ordersToProcess,
    processedIds,
    successResults,
    failureResults,
  } = await loadData();

  if (ordersToProcess.length === 0) {
    console.log("All orders have already been processed. Exiting.");
    return;
  }

  console.log(`Total orders: ${allOrders.length}`);
  console.log(`Already processed: ${processedIds.size}`);
  console.log(`Remaining to process: ${ordersToProcess.length}`);
  console.log("---");

  let processedCount = 0;
  for (let i = 0; i < ordersToProcess.length; i++) {
    const sessionId = ordersToProcess[i];
    const startTime = Date.now();
    let errorOccurred = null;
    let status = "Error";

    try {
      const response = await callApi(sessionId);
      status = response.data.statusCode;
      const hasClaroError = (response.data?.errors || []).some(
        (err) => !!err?.toLowerCase().includes("claro")
      );

      if (response.data.isSuccess) {
        successResults.push(response.data);
      } else if (!hasClaroError) {
        status = 206;
        successResults.push({
          sessionId: response.data?.sessionId,
          isSuccess: true,
          errors: response.data?.errors || ["Unknown error from API"],
          statusCode: status,
        });
      } else {
        errorOccurred = {
          response,
        };

        if (isTimeoutError(errorOccurred)) {
          i--; // Retry the same sessionId after delay
        } else {
          failureResults.push({
            sessionId: sessionId,
            errors: response.data?.errors || ["Unknown error from API"],
            statusCode: response.data?.statusCode,
          });
        }
      }
    } catch (error) {
      errorOccurred = error;
      if (isTimeoutError(errorOccurred)) {
        i--; // Retry the same sessionId after delay
      } else {
        status = error.response?.status || "N/A";

        failureResults.push({
          sessionId: sessionId,
          errors: [error.message],
          details: error.response?.data || {},
          statusCode: status,
        });
      }
    } finally {
      const elapsedTime = Date.now() - startTime;
      processedCount++;
      console.log(
        `[${processedCount}/${ordersToProcess.length}] Processed sessionId: ${sessionId} | ` +
          `Status: ${status} | Time: ${elapsedTime}ms`
      );

      processedIds.add(sessionId);
      await persistState(processedIds, successResults, failureResults);

      const nextDelay = calculateNextDelay(errorOccurred, elapsedTime);
      if (nextDelay > 0) {
        await delay(nextDelay);
      }
    }
  }

  console.log("---");
  console.log("Processing complete.");
  console.log(
    `Successfully processed: ${
      successResults.length - (await readOrCreateJsonFile(SUCCESS_FILE)).length
    }`
  );
  console.log(
    `Failed to process: ${
      failureResults.length - (await readOrCreateJsonFile(FAILURE_FILE)).length
    }`
  );
}

main().catch((error) => {
  console.error("An unexpected critical error occurred:", error);
  process.exit(1);
});